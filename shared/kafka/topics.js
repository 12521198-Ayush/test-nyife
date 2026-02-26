// Kafka topic constants — single source of truth
module.exports = {
  // Auth
  USER_REGISTERED: 'user.registered',

  // User
  USER_PROFILE_UPDATED: 'user.profile.updated',

  // Organization
  ORG_MEMBER_INVITED: 'organization.member.invited',
  ORG_MEMBER_REMOVED: 'organization.member.removed',

  // Subscription
  SUBSCRIPTION_PURCHASED: 'subscription.purchased',
  SUBSCRIPTION_EXPIRED: 'subscription.expired',
  SUBSCRIPTION_LIMIT_REACHED: 'subscription.limit_reached',

  // Wallet
  WALLET_TRANSACTION_CREATED: 'wallet.transaction.created',
  WALLET_BALANCE_LOW: 'wallet.balance.low',

  // Payment
  PAYMENT_COMPLETED: 'payment.completed',
  PAYMENT_FAILED: 'payment.failed',
  PAYMENT_REFUNDED: 'payment.refunded',

  // WhatsApp
  WHATSAPP_WEBHOOK_INBOUND: 'whatsapp.webhook.inbound',
  WHATSAPP_WEBHOOK_STATUS: 'whatsapp.webhook.status',
  WHATSAPP_WEBHOOK_TEMPLATE_STATUS: 'whatsapp.webhook.template_status',
  WHATSAPP_ACCOUNT_CONNECTED: 'whatsapp.account.connected',
  WHATSAPP_ACCOUNT_DISCONNECTED: 'whatsapp.account.disconnected',

  // Template
  TEMPLATE_CREATED: 'template.created',
  TEMPLATE_SUBMITTED: 'template.submitted',
  TEMPLATE_APPROVED: 'template.approved',
  TEMPLATE_REJECTED: 'template.rejected',

  // Message
  MESSAGE_SENT: 'message.sent',
  MESSAGE_DELIVERED: 'message.delivered',
  MESSAGE_READ: 'message.read',
  MESSAGE_FAILED: 'message.failed',

  // Campaign
  CAMPAIGN_MESSAGES_SEND: 'campaign.messages.send',
  CAMPAIGN_MESSAGE_STATUS: 'campaign.message.status',

  // Notification
  NOTIFICATION_DISPATCH: 'notification.dispatch',
  EMAIL_DISPATCH: 'email.dispatch',

  // Contact
  CONTACT_CREATED: 'contact.created',
  CONTACT_UPDATED: 'contact.updated',
  CONTACT_DELETED: 'contact.deleted',
  CONTACTS_IMPORTED: 'contacts.imported',

  // Support
  TICKET_CREATED: 'ticket.created',
  TICKET_REPLIED: 'ticket.replied',
  TICKET_RESOLVED: 'ticket.resolved',

  // Admin
  ADMIN_ACTION_LOGGED: 'admin.action.logged',
};
