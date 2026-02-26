'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('campaigns', {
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
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      whatsapp_account_id: {
        type: Sequelize.UUID,
        allowNull: true,
      },
      template_id: {
        type: Sequelize.UUID,
        allowNull: true,
      },
      template_name: {
        type: Sequelize.STRING(512),
        allowNull: true,
      },
      template_language: {
        type: Sequelize.STRING(10),
        allowNull: true,
      },
      variable_mapping: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      recipient_source: {
        type: Sequelize.ENUM('all', 'contacts', 'groups', 'tags'),
        allowNull: false,
        defaultValue: 'contacts',
      },
      recipient_filter: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      status: {
        type: Sequelize.ENUM('draft', 'scheduled', 'queued', 'processing', 'paused', 'completed', 'cancelled', 'failed'),
        allowNull: false,
        defaultValue: 'draft',
      },
      scheduled_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      started_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      completed_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      throttle_rate: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 10,
      },
      total_recipients: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      sent_count: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      delivered_count: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      read_count: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      failed_count: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      cost_amount: {
        type: Sequelize.BIGINT,
        allowNull: false,
        defaultValue: 0,
      },
      header_media_url: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      header_media_type: {
        type: Sequelize.STRING(50),
        allowNull: true,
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
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    await queryInterface.addIndex('campaigns', ['organization_id'], {
      name: 'campaigns_organization_id',
    });
    await queryInterface.addIndex('campaigns', ['user_id'], {
      name: 'campaigns_user_id',
    });
    await queryInterface.addIndex('campaigns', ['status'], {
      name: 'campaigns_status',
    });
    await queryInterface.addIndex('campaigns', ['scheduled_at'], {
      name: 'campaigns_scheduled_at',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('campaigns');
  },
};
