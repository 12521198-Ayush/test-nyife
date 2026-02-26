'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('templates', {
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
      whatsapp_account_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      meta_template_id: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },
      name: {
        type: Sequelize.STRING(512),
        allowNull: false,
      },
      language: {
        type: Sequelize.STRING(10),
        allowNull: false,
        defaultValue: 'en_US',
      },
      category: {
        type: Sequelize.ENUM('MARKETING', 'UTILITY', 'AUTHENTICATION'),
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM('draft', 'pending', 'approved', 'rejected', 'paused', 'disabled'),
        allowNull: false,
        defaultValue: 'draft',
      },
      components: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      header_type: {
        type: Sequelize.STRING(20),
        allowNull: true,
      },
      header_content: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      body_text: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      footer_text: {
        type: Sequelize.STRING(60),
        allowNull: true,
      },
      buttons: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      sample_values: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      rejection_reason: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      quality_score: {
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

    await queryInterface.addIndex('templates', ['organization_id'], {
      name: 'templates_organization_id',
    });
    await queryInterface.addIndex('templates', ['whatsapp_account_id'], {
      name: 'templates_whatsapp_account_id',
    });
    await queryInterface.addIndex('templates', ['name', 'language'], {
      name: 'templates_name_language',
    });
    await queryInterface.addIndex('templates', ['status'], {
      name: 'templates_status',
    });
    await queryInterface.addIndex('templates', ['meta_template_id'], {
      name: 'templates_meta_template_id',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('templates');
  },
};
