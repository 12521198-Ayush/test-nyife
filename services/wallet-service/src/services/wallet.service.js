'use strict';

const { v4: uuidv4 } = require('uuid');
const {
  createLogger,
  InsufficientBalanceError,
  NotFoundError,
  TransactionType,
} = require('../../../../shared');
const { publishEvent } = require('../kafka/producers');
const topics = require('../../../../shared/kafka/topics');

const logger = createLogger('wallet-service:wallet-service');

const LOW_BALANCE_THRESHOLD = parseInt(process.env.LOW_BALANCE_THRESHOLD || '5000', 10);

class WalletService {
  constructor(models, io) {
    this.Wallet = models.Wallet;
    this.Transaction = models.Transaction;
    this.sequelize = models.sequelize;
    this.io = io; // Socket.IO instance for real-time updates
  }

  /**
   * Get or create a wallet for a user.
   */
  async getOrCreateWallet(userId) {
    let wallet = await this.Wallet.findOne({ where: { userId } });

    if (!wallet) {
      wallet = await this.Wallet.create({
        id: uuidv4(),
        userId,
        balance: 0,
        currency: 'INR',
        version: 0,
      });
      logger.info('Wallet created', { userId, walletId: wallet.id });
    }

    return wallet;
  }

  /**
   * Credit funds to a user's wallet with optimistic locking.
   */
  async credit(userId, amount, remarks, referenceType = null, referenceId = null) {
    amount = Number(amount);
    if (amount <= 0) {
      throw new Error('Credit amount must be positive');
    }

    const result = await this.sequelize.transaction(async (t) => {
      // SELECT ... FOR UPDATE to get exclusive row-level lock
      const wallet = await this.Wallet.findOne({
        where: { userId },
        lock: t.LOCK.UPDATE,
        transaction: t,
      });

      if (!wallet) {
        // Create wallet within transaction
        const newWallet = await this.Wallet.create({
          id: uuidv4(),
          userId,
          balance: amount,
          currency: 'INR',
          version: 1,
        }, { transaction: t });

        const txn = await this.Transaction.create({
          id: uuidv4(),
          walletId: newWallet.id,
          userId,
          type: TransactionType.CREDIT,
          amount,
          balanceAfter: amount,
          remarks,
          referenceType,
          referenceId,
        }, { transaction: t });

        return { wallet: newWallet, transaction: txn };
      }

      // Update balance and version atomically
      const newBalance = Number(wallet.balance) + amount;
      const newVersion = wallet.version + 1;

      await wallet.update({
        balance: newBalance,
        version: newVersion,
      }, { transaction: t });

      const txn = await this.Transaction.create({
        id: uuidv4(),
        walletId: wallet.id,
        userId,
        type: TransactionType.CREDIT,
        amount,
        balanceAfter: newBalance,
        remarks,
        referenceType,
        referenceId,
      }, { transaction: t });

      return { wallet, transaction: txn };
    });

    // Publish Kafka event
    await publishEvent(topics.WALLET_TRANSACTION_CREATED, userId, {
      walletId: result.wallet.id,
      userId,
      type: TransactionType.CREDIT,
      amount,
      balanceAfter: Number(result.wallet.balance),
      referenceType,
      referenceId,
    });

    // Emit balance update via Socket.IO
    this.emitBalanceUpdate(userId, Number(result.wallet.balance));

    logger.info('Wallet credited', {
      userId,
      amount,
      balanceAfter: Number(result.wallet.balance),
      referenceType,
    });

    return result;
  }

  /**
   * Debit funds from a user's wallet with row-level locking and balance check.
   */
  async debit(userId, amount, remarks, referenceType = null, referenceId = null) {
    amount = Number(amount);
    if (amount <= 0) {
      throw new Error('Debit amount must be positive');
    }

    const result = await this.sequelize.transaction(async (t) => {
      // SELECT ... FOR UPDATE — row-level exclusive lock
      const wallet = await this.Wallet.findOne({
        where: { userId },
        lock: t.LOCK.UPDATE,
        transaction: t,
      });

      if (!wallet) {
        throw new NotFoundError('Wallet not found. Please add funds first.');
      }

      const currentBalance = Number(wallet.balance);

      // Balance check
      if (currentBalance < amount) {
        throw new InsufficientBalanceError(
          `Insufficient balance. Current: ₹${(currentBalance / 100).toFixed(2)}, Required: ₹${(amount / 100).toFixed(2)}`,
        );
      }

      // Update balance and version atomically
      const newBalance = currentBalance - amount;
      const newVersion = wallet.version + 1;

      await wallet.update({
        balance: newBalance,
        version: newVersion,
      }, { transaction: t });

      const txn = await this.Transaction.create({
        id: uuidv4(),
        walletId: wallet.id,
        userId,
        type: TransactionType.DEBIT,
        amount,
        balanceAfter: newBalance,
        remarks,
        referenceType,
        referenceId,
      }, { transaction: t });

      return { wallet, transaction: txn, newBalance };
    });

    const newBalance = result.newBalance;

    // Publish Kafka event
    await publishEvent(topics.WALLET_TRANSACTION_CREATED, userId, {
      walletId: result.wallet.id,
      userId,
      type: TransactionType.DEBIT,
      amount,
      balanceAfter: newBalance,
      referenceType,
      referenceId,
    });

    // Check low balance after debit
    if (newBalance <= LOW_BALANCE_THRESHOLD && newBalance >= 0) {
      await publishEvent(topics.WALLET_BALANCE_LOW, userId, {
        walletId: result.wallet.id,
        userId,
        balance: newBalance,
        threshold: LOW_BALANCE_THRESHOLD,
      });
      logger.warn('Low wallet balance alert', { userId, balance: newBalance });
    }

    // Emit balance update via Socket.IO
    this.emitBalanceUpdate(userId, newBalance);

    logger.info('Wallet debited', {
      userId,
      amount,
      balanceAfter: newBalance,
      referenceType,
    });

    return result;
  }

  /**
   * Get paginated transactions for a user.
   */
  async getTransactions(userId, page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    const wallet = await this.Wallet.findOne({ where: { userId } });

    if (!wallet) {
      return { transactions: [], total: 0 };
    }

    const { count, rows } = await this.Transaction.findAndCountAll({
      where: { walletId: wallet.id },
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    return { transactions: rows, total: count };
  }

  /**
   * Emit real-time balance update to the user via Socket.IO.
   */
  emitBalanceUpdate(userId, balance) {
    if (this.io) {
      this.io.to(`user:${userId}`).emit('wallet:balance', { balance });
    }
  }
}

module.exports = WalletService;
