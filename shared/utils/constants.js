// Error codes
const ErrorCodes = {
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  TOKEN_INVALID: 'TOKEN_INVALID',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  DUPLICATE_ENTRY: 'DUPLICATE_ENTRY',
  RESOURCE_NOT_FOUND: 'RESOURCE_NOT_FOUND',
  PLAN_LIMIT_REACHED: 'PLAN_LIMIT_REACHED',
  INSUFFICIENT_BALANCE: 'INSUFFICIENT_BALANCE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
};

// Message directions
const Direction = { INBOUND: 'inbound', OUTBOUND: 'outbound' };

// Message types
const MessageType = {
  TEXT: 'text', IMAGE: 'image', VIDEO: 'video', AUDIO: 'audio',
  DOCUMENT: 'document', TEMPLATE: 'template', INTERACTIVE: 'interactive',
  REACTION: 'reaction', LOCATION: 'location', CONTACTS: 'contacts',
  STICKER: 'sticker', FLOW: 'flow',
};

// Message statuses
const MessageStatus = {
  PENDING: 'pending', SENT: 'sent', DELIVERED: 'delivered',
  READ: 'read', FAILED: 'failed', RECEIVED: 'received',
};

// Campaign statuses
const CampaignStatus = {
  DRAFT: 'draft', SCHEDULED: 'scheduled', QUEUED: 'queued',
  PROCESSING: 'processing', PAUSED: 'paused', COMPLETED: 'completed',
  CANCELLED: 'cancelled', FAILED: 'failed',
};

// Template statuses
const TemplateStatus = {
  DRAFT: 'draft', PENDING: 'pending', APPROVED: 'approved',
  REJECTED: 'rejected', PAUSED: 'paused', DISABLED: 'disabled',
};

// Template categories
const TemplateCategory = {
  MARKETING: 'MARKETING', UTILITY: 'UTILITY', AUTHENTICATION: 'AUTHENTICATION',
};

// Ticket statuses
const TicketStatus = {
  OPEN: 'open', IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved', CLOSED: 'closed',
};

// Subscription statuses
const SubscriptionStatus = {
  PENDING: 'pending', ACTIVE: 'active', EXPIRED: 'expired',
  CANCELLED: 'cancelled', PAST_DUE: 'past_due',
};

// Payment statuses
const PaymentStatus = {
  PENDING: 'pending', COMPLETED: 'completed',
  FAILED: 'failed', REFUNDED: 'refunded',
};

// Transaction types
const TransactionType = { CREDIT: 'credit', DEBIT: 'debit' };

module.exports = {
  ErrorCodes, Direction, MessageType, MessageStatus, CampaignStatus,
  TemplateStatus, TemplateCategory, TicketStatus, SubscriptionStatus,
  PaymentStatus, TransactionType,
};
