'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('payments', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      paymentIntentId: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'payment_intents',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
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
      providerPaymentId: {
        type: Sequelize.STRING(255),
        allowNull: false,
        unique: true,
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
        type: Sequelize.ENUM('captured', 'failed', 'refunded'),
        allowNull: false,
      },
      method: {
        type: Sequelize.STRING(50),
        allowNull: true,
      },
      providerData: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      paidAt: {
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

    await queryInterface.addIndex('payments', ['paymentIntentId']);
    await queryInterface.addIndex('payments', ['organizationId']);
    await queryInterface.addIndex('payments', ['userId']);
  },

  down: async (queryInterface) => {
    await queryInterface.dropTable('payments');
  },
};
