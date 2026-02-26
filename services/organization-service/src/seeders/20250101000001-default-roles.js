'use strict';

const { v4: uuidv4 } = require('uuid');

// ─── Resource definitions ──────────────────────────────────────────────────
const RESOURCES = [
  { name: 'contacts', description: 'Contact management', actions: ['create', 'read', 'update', 'delete', 'import', 'export'] },
  { name: 'groups', description: 'Contact group management', actions: ['create', 'read', 'update', 'delete'] },
  { name: 'templates', description: 'WhatsApp message templates', actions: ['create', 'read', 'update', 'delete', 'submit'] },
  { name: 'campaigns', description: 'Marketing campaigns', actions: ['create', 'read', 'update', 'delete', 'send', 'pause', 'cancel'] },
  { name: 'chat', description: 'Live chat / inbox', actions: ['read', 'send', 'assign', 'close'] },
  { name: 'automation', description: 'Automation workflows', actions: ['create', 'read', 'update', 'delete', 'toggle'] },
  { name: 'analytics', description: 'Reporting and analytics', actions: ['read', 'export'] },
  { name: 'wallet', description: 'Wallet and billing', actions: ['read', 'topup', 'manage'] },
  { name: 'settings', description: 'Organization settings', actions: ['read', 'update'] },
  { name: 'developer_tools', description: 'API keys and webhooks', actions: ['read', 'create', 'update', 'delete'] },
  { name: 'support', description: 'Support tickets', actions: ['create', 'read', 'update', 'close'] },
];

// ─── Build full permissions object (resource → all actions) ────────────────
function buildAllPermissions() {
  const perms = {};
  RESOURCES.forEach((r) => {
    perms[r.name] = [...r.actions];
  });
  return perms;
}

// ─── System role definitions ───────────────────────────────────────────────
const OWNER_ID = '00000000-0000-4000-a000-000000000001';
const ADMIN_ID = '00000000-0000-4000-a000-000000000002';
const AGENT_ID = '00000000-0000-4000-a000-000000000003';
const VIEWER_ID = '00000000-0000-4000-a000-000000000004';

const SYSTEM_ROLES = [
  {
    id: OWNER_ID,
    organization_id: null,
    name: 'owner',
    description: 'Full access to all resources. Assigned to the organization creator.',
    is_system: true,
    permissions: JSON.stringify(buildAllPermissions()),
  },
  {
    id: ADMIN_ID,
    organization_id: null,
    name: 'admin',
    description: 'Administrative access. Can manage members, settings, and most resources.',
    is_system: true,
    permissions: JSON.stringify({
      contacts: ['create', 'read', 'update', 'delete', 'import', 'export'],
      groups: ['create', 'read', 'update', 'delete'],
      templates: ['create', 'read', 'update', 'delete', 'submit'],
      campaigns: ['create', 'read', 'update', 'delete', 'send', 'pause', 'cancel'],
      chat: ['read', 'send', 'assign', 'close'],
      automation: ['create', 'read', 'update', 'delete', 'toggle'],
      analytics: ['read', 'export'],
      wallet: ['read'],
      settings: ['read', 'update'],
      developer_tools: ['read', 'create', 'update', 'delete'],
      support: ['create', 'read', 'update', 'close'],
    }),
  },
  {
    id: AGENT_ID,
    organization_id: null,
    name: 'agent',
    description: 'Limited access for support agents — chat, contacts, and templates.',
    is_system: true,
    permissions: JSON.stringify({
      contacts: ['read', 'update'],
      groups: ['read'],
      templates: ['read'],
      campaigns: ['read'],
      chat: ['read', 'send', 'assign', 'close'],
      analytics: ['read'],
      support: ['create', 'read', 'update'],
    }),
  },
  {
    id: VIEWER_ID,
    organization_id: null,
    name: 'viewer',
    description: 'Read-only access across all resources.',
    is_system: true,
    permissions: JSON.stringify({
      contacts: ['read'],
      groups: ['read'],
      templates: ['read'],
      campaigns: ['read'],
      chat: ['read'],
      automation: ['read'],
      analytics: ['read'],
      wallet: ['read'],
      settings: ['read'],
      developer_tools: ['read'],
      support: ['read'],
    }),
  },
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();

    // Seed resources
    const resourceRows = RESOURCES.map((r) => ({
      id: uuidv4(),
      name: r.name,
      description: r.description,
      actions: JSON.stringify(r.actions),
      created_at: now,
      updated_at: now,
    }));
    await queryInterface.bulkInsert('resources', resourceRows);

    // Seed system roles
    const roleRows = SYSTEM_ROLES.map((r) => ({
      ...r,
      created_at: now,
      updated_at: now,
    }));
    await queryInterface.bulkInsert('roles', roleRows);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('roles', { is_system: true });
    await queryInterface.bulkDelete('resources', null, {});
  },
};
