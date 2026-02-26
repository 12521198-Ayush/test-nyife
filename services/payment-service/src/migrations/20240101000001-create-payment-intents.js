'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('payment_intents', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      organizationId: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      userId: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      provider: {
        type: Sequelize.ENUM('razorpay', 'stripe'),
        allowNull: false,
      },
      purpose: {
        type: Sequelize.ENUM('subscription', 'wallet_recharge'),
        allowNull: false,
      },
      amount: {
        type: Sequelize.BIGINT,
        allowNull: false,
      },
      currency: {
        type: Sequelize.STRING(10),
        allowNull: false,
        defaultValue: 'INR',
      },
      status: {
        type: Sequelize.ENUM('created', 'processing', 'completed', 'failed', 'refunded'),
        allowNull: false,
        defaultValue: 'created',
      },
      providerOrderId: {
        type: Sequelize.STRING(255),
        allowNull: true,
        unique: true,
      },
      metadata: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      expiresAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('payment_intents', ['organizationId']);
    await queryInterface.addIndex('payment_intents', ['userId']);
    await queryInterface.addIndex('payment_intents', ['provider']);
    await queryInterface.addIndex('payment_intents', ['status']);
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('payment_intents');
  },
};
