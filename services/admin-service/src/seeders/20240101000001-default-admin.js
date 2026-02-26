'use strict';

const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');

module.exports = {
  async up(queryInterface) {
    const email = process.env.DEFAULT_ADMIN_EMAIL || 'admin@nyife.com';
    const password = process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@123456';
    const hashedPassword = await bcrypt.hash(password, 12);

    await queryInterface.bulkInsert('admins', [
      {
        id: uuidv4(),
        email,
        password: hashedPassword,
        first_name: 'Super',
        last_name: 'Admin',
        role: 'super_admin',
        permissions: JSON.stringify([
          'users.manage',
          'plans.manage',
          'settings.manage',
          'tickets.manage',
          'analytics.view',
          'impersonate',
        ]),
        is_active: true,
        login_count: 0,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
  },

  async down(queryInterface) {
    const email = process.env.DEFAULT_ADMIN_EMAIL || 'admin@nyife.com';
    await queryInterface.bulkDelete('admins', { email });
  },
};
