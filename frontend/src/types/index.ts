// === Auth ===
export interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  avatarUrl?: string;
  status: 'active' | 'suspended' | 'pending_verification';
  isEmailVerified: boolean;
  isSuperAdmin: boolean;
  createdAt: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  settings: Record<string, unknown>;
  createdAt: string;
}

export interface OrganizationMember {
  id: string;
  userId: string;
  organizationId: string;
  roleId: string;
  isOwner: boolean;
  user?: User;
  role?: Role;
}

export interface Role {
  id: string;
  name: string;
  permissions: Record<string, string[]>;
  isSystem: boolean;
}

// === Contacts ===
export interface Contact {
  id: string;
  organizationId: string;
  firstName: string;
  lastName?: string;
  phoneNumber: string;
  email?: string;
  customFields?: Record<string, unknown>;
  assignedUserId?: string;
  tags?: Tag[];
  createdAt: string;
  updatedAt: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
}

export interface Group {
  id: string;
  name: string;
  description?: string;
  memberCount?: number;
  createdAt: string;
}

// === WhatsApp ===
export interface WhatsAppAccount {
  id: string;
  wabaId: string;
  phoneNumberId: string;
  phoneNumber: string;
  displayName: string;
  qualityRating?: string;
  status: 'active' | 'disconnected' | 'banned';
  createdAt: string;
}

export interface BusinessProfile {
  about?: string;
  address?: string;
  description?: string;
  email?: string;
  profilePictureUrl?: string;
  vertical?: string;
  websites?: string[];
}

// === Templates ===
export interface Template {
  id: string;
  organizationId: string;
  whatsappAccountId: string;
  name: string;
  language: string;
  category: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
  status: 'draft' | 'pending' | 'approved' | 'rejected' | 'paused' | 'disabled';
  components: TemplateComponent[];
  metaTemplateId?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TemplateComponent {
  type: 'HEADER' | 'BODY' | 'FOOTER' | 'BUTTONS';
  format?: 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  text?: string;
  buttons?: TemplateButton[];
  example?: Record<string, unknown>;
}

export interface TemplateButton {
  type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER' | 'OTP' | 'FLOW';
  text: string;
  url?: string;
  phoneNumber?: string;
}

// === Messages & Chat ===
export interface Conversation {
  id: string;
  organizationId: string;
  contactId: string;
  contactPhone: string;
  contactName: string;
  whatsappAccountId: string;
  lastMessageContent?: string;
  lastMessageAt?: string;
  lastMessageDirection?: 'inbound' | 'outbound';
  unreadCount: number;
  status: 'open' | 'resolved' | 'closed';
  assignedUserId?: string;
  tags?: ConversationTag[];
  createdAt: string;
}

export interface ConversationTag {
  id: string;
  tagName: string;
  tagColor: string;
}

export interface Message {
  id: string;
  conversationId?: string;
  organizationId: string;
  contactId: string;
  whatsappAccountId: string;
  waMessageId?: string;
  direction: 'inbound' | 'outbound';
  type: 'text' | 'image' | 'video' | 'audio' | 'document' | 'template' | 'interactive' | 'location' | 'contacts' | 'reaction' | 'sticker';
  content?: string;
  mediaUrl?: string;
  mediaMimeType?: string;
  mediaCaption?: string;
  templateName?: string;
  templateParams?: Record<string, unknown>;
  interactiveType?: string;
  interactiveData?: Record<string, unknown>;
  status: 'queued' | 'sent' | 'delivered' | 'read' | 'failed';
  errorMessage?: string;
  sentAt?: string;
  deliveredAt?: string;
  readAt?: string;
  createdAt: string;
}

export interface InternalNote {
  id: string;
  conversationId: string;
  userId: string;
  content: string;
  createdAt: string;
}

export interface QuickReply {
  id: string;
  shortcut: string;
  content: string;
  category?: string;
}

// === Campaigns ===
export interface Campaign {
  id: string;
  organizationId: string;
  name: string;
  whatsappAccountId: string;
  templateId: string;
  templateName: string;
  templateLanguage: string;
  variableMapping?: Record<string, string>;
  recipientSource: 'all' | 'contacts' | 'groups' | 'tags';
  recipientFilter?: Record<string, unknown>;
  status: 'draft' | 'scheduled' | 'queued' | 'processing' | 'paused' | 'completed' | 'cancelled' | 'failed';
  scheduledAt?: string;
  startedAt?: string;
  completedAt?: string;
  throttleRate: number;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
  costAmount: number;
  createdAt: string;
}

export interface CampaignRecipient {
  id: string;
  campaignId: string;
  contactId: string;
  phone: string;
  contactName?: string;
  status: 'queued' | 'sent' | 'delivered' | 'read' | 'failed';
  errorMessage?: string;
  sentAt?: string;
}

// === Automation ===
export interface AutomationRule {
  id: string;
  organizationId: string;
  name: string;
  type: 'keyword_reply' | 'welcome_message' | 'away_message' | 'fallback';
  triggerConfig: Record<string, unknown>;
  responseConfig: Record<string, unknown>;
  isActive: boolean;
  priority: number;
  hitCount: number;
  createdAt: string;
}

export interface Workflow {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  triggerType: string;
  triggerConfig: Record<string, unknown>;
  isActive: boolean;
  nodes: WorkflowNode[];
  totalExecutions: number;
  createdAt: string;
}

export interface WorkflowNode {
  id: string;
  type: 'trigger' | 'condition' | 'action' | 'delay' | 'branch';
  config: Record<string, unknown>;
  position: { x: number; y: number };
  connections: Array<{ targetNodeId: string; condition?: string }>;
}

// === Billing ===
export interface Plan {
  id: string;
  name: string;
  billingCycle: 'monthly' | 'yearly' | 'lifetime';
  price: number;
  currency: string;
  maxContacts: number;
  maxTemplates: number;
  maxCampaignsPerMonth: number;
  maxMessagesPerMonth: number;
  maxTeamMembers: number;
  maxWhatsappNumbers: number;
  isActive: boolean;
}

export interface Subscription {
  id: string;
  userId: string;
  planId: string;
  plan?: Plan;
  status: 'active' | 'expired' | 'cancelled' | 'pending';
  startDate: string;
  endDate: string;
  amount: number;
}

export interface Wallet {
  id: string;
  userId: string;
  balance: number;
}

export interface Transaction {
  id: string;
  type: 'credit' | 'debit';
  amount: number;
  balanceAfter: number;
  remarks: string;
  referenceType?: string;
  referenceId?: string;
  createdAt: string;
}

// === Notifications ===
export interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'system';
  category: string;
  title: string;
  content: string;
  metadata?: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}

// === Support ===
export interface Ticket {
  id: string;
  ticketNumber: string;
  subject: string;
  category: 'billing' | 'technical' | 'account' | 'feature_request' | 'bug_report' | 'other';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'waiting_on_customer' | 'waiting_on_support' | 'resolved' | 'closed';
  lastReplyAt?: string;
  lastReplyBy?: 'user' | 'admin';
  rating?: number;
  createdAt: string;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  senderId: string;
  senderType: 'user' | 'admin';
  content: string;
  attachments?: Array<{ name: string; url: string; type: string }>;
  createdAt: string;
}

// === Analytics ===
export interface DashboardMetrics {
  today: {
    messagesSent: number;
    messagesReceived: number;
    activeCampaigns: number;
    newContacts: number;
    walletSpent: number;
  };
  trends: {
    messages7d: Array<{ date: string; sent: number; received: number }>;
    contacts7d: Array<{ date: string; count: number }>;
  };
  topMetrics: {
    deliveryRate: number;
    readRate: number;
    avgResponseTime: number;
  };
}

// === API Response ===
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    totalPages?: number;
    timestamp: string;
  };
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    timestamp: string;
  };
}
