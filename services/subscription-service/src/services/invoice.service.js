'use strict';

const { v4: uuidv4 } = require('uuid');
const { createLogger } = require('../../../../shared');

const logger = createLogger('subscription-service:invoice-service');

class InvoiceService {
  constructor(models) {
    this.Invoice = models.Invoice;
  }

  /**
   * Generate a unique invoice number in format: INV-YYYYMMDD-XXXXX
   */
  async generateInvoiceNumber() {
    const date = new Date();
    const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `INV-${dateStr}`;

    // Count invoices created today to generate sequential number
    const { Op } = require('sequelize');
    const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const endOfDay = new Date(startOfDay.getTime() + 86400000);

    const count = await this.Invoice.count({
      where: {
        createdAt: {
          [Op.gte]: startOfDay,
          [Op.lt]: endOfDay,
        },
      },
    });

    const seq = String(count + 1).padStart(5, '0');
    return `${prefix}-${seq}`;
  }

  /**
   * Create an invoice record for a subscription.
   */
  async createInvoice({
    subscriptionId,
    userId,
    planName,
    amount,
    taxAmount,
    totalAmount,
    currency,
    couponCode,
    discountAmount,
    taxRate,
    taxMode,
    status,
    paidAt,
  }) {
    const invoiceNumber = await this.generateInvoiceNumber();

    const invoice = await this.Invoice.create({
      id: uuidv4(),
      subscriptionId,
      userId,
      invoiceNumber,
      planName,
      amount,
      taxAmount,
      totalAmount,
      currency,
      couponCode: couponCode || null,
      discountAmount: discountAmount || 0,
      taxRate,
      taxMode,
      status: status || 'pending',
      paidAt: paidAt || null,
    });

    logger.info('Invoice created', { invoiceNumber, subscriptionId, userId });
    return invoice;
  }

  /**
   * Mark an invoice as paid.
   */
  async markPaid(subscriptionId) {
    const invoice = await this.Invoice.findOne({
      where: { subscriptionId, status: 'pending' },
    });

    if (invoice) {
      invoice.status = 'paid';
      invoice.paidAt = new Date();
      await invoice.save();
      logger.info('Invoice marked as paid', { invoiceNumber: invoice.invoiceNumber });
    }

    return invoice;
  }
}

module.exports = InvoiceService;
