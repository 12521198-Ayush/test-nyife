'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('metrics_counters', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      metric_name: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      hour: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      count: {
        type: Sequelize.BIGINT,
        allowNull: false,
        defaultValue: 0,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('metrics_counters', ['organization_id']);
    await queryInterface.addIndex('metrics_counters', ['metric_name']);
    await queryInterface.addIndex('metrics_counters', ['date']);
    await queryInterface.addIndex('metrics_counters', ['organization_id', 'metric_name', 'date', 'hour'], {
      unique: true,
      name: 'metrics_counters_unique_combo',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('metrics_counters');
  },
};
