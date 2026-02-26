'use strict';

const { v4: uuidv4 } = require('uuid');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.bulkInsert('plans', [
      {
        id: uuidv4(),
        name: 'Free',
        billing_cycle: 'monthly',
        price: 0,
        currency: 'INR',
        description: 'Get started with WhatsApp marketing for free. Perfect for small businesses testing the waters.',
        is_active: true,
        max_contacts: 100,
        max_templates: 10,
        max_campaigns_per_month: 1,
        max_messages_per_month: 100,
        max_team_members: 1,
        max_organizations: 1,
        max_whatsapp_numbers: 1,
        has_priority_support: false,
        marketing_message_price: 100, // ₹1.00 in paise
        utility_message_price: 50,    // ₹0.50
        auth_message_price: 50,       // ₹0.50
        sort_order: 0,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        name: 'Pro Monthly',
        billing_cycle: 'monthly',
        price: 299900, // ₹2999 in paise
        currency: 'INR',
        description: 'Scale your WhatsApp marketing with advanced features and higher limits.',
        is_active: true,
        max_contacts: 10000,
        max_templates: 100,
        max_campaigns_per_month: 50,
        max_messages_per_month: 10000,
        max_team_members: 5,
        max_organizations: 2,
        max_whatsapp_numbers: 2,
        has_priority_support: false,
        marketing_message_price: 75,  // ₹0.75
        utility_message_price: 35,    // ₹0.35
        auth_message_price: 35,       // ₹0.35
        sort_order: 1,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        name: 'Enterprise Yearly',
        billing_cycle: 'yearly',
        price: 2999900, // ₹29999 in paise
        currency: 'INR',
        description: 'Unlimited power for enterprises. Priority support, maximum limits, and best per-message pricing.',
        is_active: true,
        max_contacts: 999999,
        max_templates: 999999,
        max_campaigns_per_month: 999999,
        max_messages_per_month: 999999,
        max_team_members: 10,
        max_organizations: 5,
        max_whatsapp_numbers: 5,
        has_priority_support: true,
        marketing_message_price: 50,  // ₹0.50
        utility_message_price: 25,    // ₹0.25
        auth_message_price: 25,       // ₹0.25
        sort_order: 2,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('plans', null, {});
  },
};
