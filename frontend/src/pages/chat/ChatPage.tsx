import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { format, isToday, isYesterday, isSameDay } from 'date-fns';
import {
  MessageSquare, Send, Paperclip, Image, FileText, LayoutTemplate,
  MoreVertical, ChevronDown, Phone, User, Mail, Tag, Users,
  CheckCheck, Check, Clock, AlertCircle, X, PanelRightClose,
  PanelRightOpen, Smile, Zap, StickyNote, ExternalLink,
  FileIcon, Play, Download, Search,
} from 'lucide-react';
import {
  Button, Avatar, Badge, SearchInput, Spinner, EmptyState, Dropdown,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { cn, formatDate, formatRelative, truncate, formatPhone } from '@/lib/utils';
import { getSocket, connectSocket } from '@/lib/socket';
import { useAuthStore } from '@/stores/authStore';
import type {
  Conversation, Message, Contact, InternalNote, QuickReply,
  ApiResponse, PaginatedResponse,
} from '@/types';

type ConversationFilter = 'all' | 'unread' | 'open' | 'resolved';

const MESSAGES_PER_PAGE = 40;

/* ─── helpers ─────────────────────────────────────────────────────── */

function dateSeparatorLabel(date: Date): string {
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'MMMM d, yyyy');
}

function messageTime(date: string): string {
  return format(new Date(date), 'h:mm a');
}

function statusIcon(status: Message['status']) {
  switch (status) {
    case 'queued':
      return <Clock className="h-3 w-3 text-gray-400" />;
    case 'sent':
      return <Check className="h-3 w-3 text-gray-400" />;
    case 'delivered':
      return <CheckCheck className="h-3 w-3 text-gray-400" />;
    case 'read':
      return <CheckCheck className="h-3 w-3 text-blue-500" />;
    case 'failed':
      return <AlertCircle className="h-3 w-3 text-red-500" />;
    default:
      return null;
  }
}

/* ─── Typing Indicator ────────────────────────────────────────────── */

function TypingIndicator() {
  return (
    <div className="flex items-end gap-2 px-4 pb-2">
      <div className="bg-gray-100 rounded-2xl rounded-bl-sm px-4 py-2.5 flex items-center gap-1">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="inline-block h-1.5 w-1.5 rounded-full bg-gray-400 animate-bounce"
            style={{ animationDelay: `${i * 150}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

/* ─── Media Renderers ─────────────────────────────────────────────── */

function MessageMedia({ message }: { message: Message }) {
  if (!message.mediaUrl) return null;

  switch (message.type) {
    case 'image':
      return (
        <div className="mb-1 overflow-hidden rounded-lg">
          <img
            src={message.mediaUrl}
            alt={message.mediaCaption || 'Image'}
            className="max-w-[280px] max-h-[300px] object-cover cursor-pointer hover:opacity-90 transition-opacity"
            loading="lazy"
          />
          {message.mediaCaption && (
            <p className="mt-1 text-sm">{message.mediaCaption}</p>
          )}
        </div>
      );
    case 'video':
      return (
        <div className="mb-1 overflow-hidden rounded-lg relative group">
          <video
            src={message.mediaUrl}
            className="max-w-[280px] max-h-[300px] rounded-lg"
            controls
          />
          {message.mediaCaption && (
            <p className="mt-1 text-sm">{message.mediaCaption}</p>
          )}
        </div>
      );
    case 'audio':
      return (
        <div className="mb-1">
          <audio src={message.mediaUrl} controls className="max-w-[250px]" />
        </div>
      );
    case 'document':
      return (
        <a
          href={message.mediaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mb-1 flex items-center gap-2 rounded-lg border border-gray-200 bg-white/60 p-3 hover:bg-white/80 transition-colors"
        >
          <FileIcon className="h-8 w-8 text-blue-500 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">
              {message.mediaCaption || 'Document'}
            </p>
            <p className="text-xs text-gray-500">{message.mediaMimeType || 'file'}</p>
          </div>
          <Download className="h-4 w-4 text-gray-400" />
        </a>
      );
    case 'sticker':
      return (
        <div className="mb-1">
          <img
            src={message.mediaUrl}
            alt="Sticker"
            className="h-[128px] w-[128px] object-contain"
            loading="lazy"
          />
        </div>
      );
    default:
      return null;
  }
}

/* ─── Single Message Bubble ───────────────────────────────────────── */

function MessageBubble({ message }: { message: Message }) {
  const isOutbound = message.direction === 'outbound';

  return (
    <div className={cn('flex px-4', isOutbound ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'relative max-w-[70%] rounded-2xl px-3.5 py-2 shadow-sm',
          isOutbound
            ? 'bg-emerald-100 text-gray-900 rounded-br-sm'
            : 'bg-white text-gray-900 rounded-bl-sm border border-gray-100',
        )}
      >
        <MessageMedia message={message} />

        {message.content && (
          <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
            {message.content}
          </p>
        )}

        {message.templateName && !message.content && (
          <div className="flex items-center gap-1.5 text-sm text-gray-500 italic">
            <LayoutTemplate className="h-3.5 w-3.5" />
            Template: {message.templateName}
          </div>
        )}

        <div className={cn('flex items-center gap-1 mt-1', isOutbound ? 'justify-end' : 'justify-start')}>
          <span className="text-[10px] text-gray-500">{messageTime(message.createdAt)}</span>
          {isOutbound && statusIcon(message.status)}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════════ */

export default function ChatPage() {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  /* local state */
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ConversationFilter>('all');
  const [messageText, setMessageText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showDetails, setShowDetails] = useState(true);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showQuickReplies, setShowQuickReplies] = useState(false);
  const [noteText, setNoteText] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageAreaRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const attachMenuRef = useRef<HTMLDivElement>(null);
  const quickReplyRef = useRef<HTMLDivElement>(null);

  /* ── close menus on outside click ──────────────────────────────── */
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (attachMenuRef.current && !attachMenuRef.current.contains(e.target as Node)) {
        setShowAttachMenu(false);
      }
      if (quickReplyRef.current && !quickReplyRef.current.contains(e.target as Node)) {
        setShowQuickReplies(false);
      }
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, []);

  /* ── Conversations query ───────────────────────────────────────── */
  const conversationsQuery = useQuery({
    queryKey: ['conversations', filter, search],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (filter === 'unread') params.unread = 'true';
      else if (filter !== 'all') params.status = filter;
      if (search) params.search = search;
      const { data } = await api.get<PaginatedResponse<Conversation>>('/conversations', { params });
      return data.data;
    },
    refetchInterval: 30_000,
  });

  const conversations = conversationsQuery.data ?? [];
  const activeConversation = conversations.find((c) => c.id === conversationId);

  /* ── Messages infinite query ───────────────────────────────────── */
  const messagesQuery = useInfiniteQuery({
    queryKey: ['messages', conversationId],
    queryFn: async ({ pageParam = 1 }) => {
      const { data } = await api.get<PaginatedResponse<Message>>(
        `/conversations/${conversationId}/messages`,
        { params: { page: pageParam, limit: MESSAGES_PER_PAGE } },
      );
      return data;
    },
    getNextPageParam: (lastPage) => {
      if (lastPage.meta.page < lastPage.meta.totalPages) return lastPage.meta.page + 1;
      return undefined;
    },
    initialPageParam: 1,
    enabled: !!conversationId,
  });

  const allMessages = useMemo(() => {
    if (!messagesQuery.data) return [];
    return messagesQuery.data.pages.flatMap((p) => p.data).reverse();
  }, [messagesQuery.data]);

  /* ── Contact query ─────────────────────────────────────────────── */
  const contactQuery = useQuery({
    queryKey: ['contact', activeConversation?.contactId],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<Contact>>(
        `/contacts/${activeConversation!.contactId}`,
      );
      return data.data;
    },
    enabled: !!activeConversation?.contactId,
  });

  /* ── Notes query ───────────────────────────────────────────────── */
  const notesQuery = useQuery({
    queryKey: ['notes', conversationId],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<InternalNote[]>>(
        `/conversations/${conversationId}/notes`,
      );
      return data.data;
    },
    enabled: !!conversationId,
  });

  /* ── Quick replies query ───────────────────────────────────────── */
  const quickRepliesQuery = useQuery({
    queryKey: ['quickReplies'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<QuickReply[]>>('/quick-replies');
      return data.data;
    },
  });

  /* ── Team members query (for agent assignment) ─────────────────── */
  const teamQuery = useQuery({
    queryKey: ['team-members'],
    queryFn: async () => {
      const { data } = await api.get<ApiResponse<{ id: string; displayName: string }[]>>('/organizations/members');
      return data.data;
    },
  });

  /* ── Send message mutation ─────────────────────────────────────── */
  const sendMutation = useMutation({
    mutationFn: async (content: string) => {
      const { data } = await api.post<ApiResponse<Message>>(
        `/conversations/${conversationId}/messages`,
        { type: 'text', content },
      );
      return data.data;
    },
    onMutate: async (content) => {
      await queryClient.cancelQueries({ queryKey: ['messages', conversationId] });
      const optimistic: Message = {
        id: `temp-${Date.now()}`,
        conversationId: conversationId!,
        organizationId: '',
        contactId: activeConversation?.contactId ?? '',
        whatsappAccountId: '',
        direction: 'outbound',
        type: 'text',
        content,
        status: 'queued',
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData(['messages', conversationId], (old: typeof messagesQuery.data) => {
        if (!old) return old;
        const updated = { ...old };
        const lastPageIdx = updated.pages.length - 1;
        updated.pages = [...updated.pages];
        updated.pages[lastPageIdx] = {
          ...updated.pages[lastPageIdx],
          data: [...updated.pages[lastPageIdx].data, optimistic],
        };
        return updated;
      });
      return { optimistic };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  /* ── Resolve / Reopen mutation ─────────────────────────────────── */
  const statusMutation = useMutation({
    mutationFn: async (status: 'open' | 'resolved') => {
      await api.patch(`/conversations/${conversationId}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      toast.success('Conversation updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  /* ── Assign agent mutation ─────────────────────────────────────── */
  const assignMutation = useMutation({
    mutationFn: async (userId: string) => {
      await api.patch(`/conversations/${conversationId}/assign`, { userId: userId || null });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      toast.success('Agent assigned');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  /* ── Add note mutation ─────────────────────────────────────────── */
  const addNoteMutation = useMutation({
    mutationFn: async (content: string) => {
      await api.post(`/conversations/${conversationId}/notes`, { content });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes', conversationId] });
      setNoteText('');
      toast.success('Note added');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  /* ── Socket.IO ─────────────────────────────────────────────────── */
  useEffect(() => {
    connectSocket();
    const socket = getSocket();

    if (conversationId) {
      socket.emit('join', { conversationId });
    }

    const handleNewMessage = (msg: Message) => {
      if (msg.conversationId === conversationId) {
        queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      }
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    };

    const handleStatus = (payload: { messageId: string; status: Message['status'] }) => {
      queryClient.setQueryData(['messages', conversationId], (old: typeof messagesQuery.data) => {
        if (!old) return old;
        const updated = { ...old };
        updated.pages = updated.pages.map((page) => ({
          ...page,
          data: page.data.map((m) =>
            m.id === payload.messageId ? { ...m, status: payload.status } : m,
          ),
        }));
        return updated;
      });
    };

    const handleTyping = (payload: { conversationId: string; typing: boolean }) => {
      if (payload.conversationId === conversationId) setIsTyping(payload.typing);
    };

    socket.on('new_message', handleNewMessage);
    socket.on('message_status', handleStatus);
    socket.on('typing', handleTyping);

    return () => {
      if (conversationId) socket.emit('leave', { conversationId });
      socket.off('new_message', handleNewMessage);
      socket.off('message_status', handleStatus);
      socket.off('typing', handleTyping);
    };
  }, [conversationId, queryClient]);

  /* ── Auto-scroll on new messages ───────────────────────────────── */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [allMessages.length]);

  /* ── Infinite scroll: load older on scroll top ─────────────────── */
  const handleMessagesScroll = useCallback(() => {
    const el = messageAreaRef.current;
    if (!el) return;
    if (el.scrollTop < 60 && messagesQuery.hasNextPage && !messagesQuery.isFetchingNextPage) {
      const prevHeight = el.scrollHeight;
      messagesQuery.fetchNextPage().then(() => {
        requestAnimationFrame(() => {
          el.scrollTop = el.scrollHeight - prevHeight;
        });
      });
    }
  }, [messagesQuery]);

  /* ── Send handler ──────────────────────────────────────────────── */
  const handleSend = useCallback(() => {
    const text = messageText.trim();
    if (!text || !conversationId) return;
    sendMutation.mutate(text);
    setMessageText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    const socket = getSocket();
    socket.emit('send_message', { conversationId, type: 'text', content: text });
  }, [messageText, conversationId, sendMutation]);

  /* ── Textarea auto-expand + key handling ───────────────────────── */
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setMessageText(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  };

  /* ── Quick reply select ────────────────────────────────────────── */
  const handleQuickReply = (reply: QuickReply) => {
    setMessageText(reply.content);
    setShowQuickReplies(false);
    textareaRef.current?.focus();
  };

  /* ── Select conversation ───────────────────────────────────────── */
  const selectConversation = (id: string) => navigate(`/chat/${id}`);

  /* ── Filter tabs ───────────────────────────────────────────────── */
  const filterTabs: { label: string; value: ConversationFilter }[] = [
    { label: 'All', value: 'all' },
    { label: 'Unread', value: 'unread' },
    { label: 'Open', value: 'open' },
    { label: 'Resolved', value: 'resolved' },
  ];

  /* ── Agent dropdown items ──────────────────────────────────────── */
  const agentItems = [
    { label: 'Unassigned', value: '' },
    ...(teamQuery.data?.map((m) => ({ label: m.displayName || 'Team member', value: m.id })) ?? []),
  ];

  /* ── More menu items ───────────────────────────────────────────── */
  const moreMenuItems = [
    { label: 'Mark as unread', value: 'mark_unread' },
    { label: 'Mute notifications', value: 'mute' },
    { label: 'Export chat', value: 'export' },
    { divider: true, label: '', value: 'div1' },
    { label: 'Close conversation', value: 'close', danger: true },
  ];

  const handleMoreAction = (value: string) => {
    switch (value) {
      case 'close':
        statusMutation.mutate('resolved');
        break;
      default:
        toast.success(`Action: ${value}`);
    }
  };

  const contact = contactQuery.data;

  /* ═══════════════════════════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════════════════════════ */

  return (
    <div className="flex h-[calc(100vh-64px)] overflow-hidden bg-gray-50">
      {/* ═══ Panel 1 — Conversation List ═══════════════════════════ */}
      <aside className="w-80 flex-shrink-0 border-r border-gray-200 bg-white flex flex-col">
        {/* header */}
        <div className="p-3 border-b border-gray-100 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Chats</h2>
            <Badge variant="secondary">{conversations.length}</Badge>
          </div>
          <SearchInput value={search} onChange={setSearch} placeholder="Search conversations…" />
          <div className="flex gap-1">
            {filterTabs.map((tab) => (
              <button
                key={tab.value}
                onClick={() => setFilter(tab.value)}
                className={cn(
                  'flex-1 text-xs font-medium py-1.5 rounded-md transition-colors',
                  filter === tab.value
                    ? 'bg-primary-100 text-primary-700'
                    : 'text-gray-500 hover:bg-gray-100',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* conversation list */}
        <div className="flex-1 overflow-y-auto">
          {conversationsQuery.isLoading ? (
            <div className="flex justify-center py-12"><Spinner /></div>
          ) : conversations.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No conversations"
              description={search ? 'No results for your search' : 'Conversations will appear here when customers message you'}
              className="py-12"
            />
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === conversationId;
              return (
                <button
                  key={conv.id}
                  onClick={() => selectConversation(conv.id)}
                  className={cn(
                    'w-full flex items-start gap-3 px-3 py-3 text-left transition-colors border-b border-gray-50',
                    isActive ? 'bg-primary-50' : 'hover:bg-gray-50',
                  )}
                >
                  <div className="relative flex-shrink-0">
                    <Avatar name={conv.contactName || conv.contactPhone} size="md" />
                    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className={cn('text-sm truncate', conv.unreadCount > 0 ? 'font-semibold text-gray-900' : 'font-medium text-gray-700')}>
                        {conv.contactName || formatPhone(conv.contactPhone)}
                      </span>
                      <span className="text-[11px] text-gray-400 flex-shrink-0 ml-2">
                        {conv.lastMessageAt ? formatDate(conv.lastMessageAt) : ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <p className={cn('text-xs truncate', conv.unreadCount > 0 ? 'text-gray-700' : 'text-gray-500')}>
                        {conv.lastMessageDirection === 'outbound' && (
                          <span className="text-gray-400 mr-1">You:</span>
                        )}
                        {conv.lastMessageContent ? truncate(conv.lastMessageContent, 42) : 'No messages yet'}
                      </p>
                      {conv.unreadCount > 0 && (
                        <span className="ml-2 flex-shrink-0 inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 rounded-full bg-emerald-500 text-[10px] font-bold text-white">
                          {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
                        </span>
                      )}
                    </div>
                    {conv.tags && conv.tags.length > 0 && (
                      <div className="flex gap-1 mt-1 flex-wrap">
                        {conv.tags.slice(0, 2).map((t) => (
                          <span key={t.id} className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ backgroundColor: t.tagColor + '20', color: t.tagColor }}>
                            {t.tagName}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* ═══ Panel 2 — Message Thread ══════════════════════════════ */}
      <main className="flex-1 flex flex-col min-w-0">
        {!conversationId || !activeConversation ? (
          <div className="flex-1 flex items-center justify-center bg-gray-50">
            <EmptyState
              icon={MessageSquare}
              title="Select a conversation"
              description="Choose a conversation from the list to start messaging"
            />
          </div>
        ) : (
          <>
            {/* ── Chat top bar ─────────────────────────────────── */}
            <header className="flex items-center justify-between gap-4 px-4 py-2.5 border-b border-gray-200 bg-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative flex-shrink-0">
                  <Avatar name={activeConversation.contactName || activeConversation.contactPhone} size="md" />
                  <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-white" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-gray-900 truncate">
                    {activeConversation.contactName || formatPhone(activeConversation.contactPhone)}
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500">{formatPhone(activeConversation.contactPhone)}</span>
                    <Badge variant={activeConversation.status === 'open' ? 'success' : 'secondary'} className="text-[10px] py-0 px-1.5">
                      {activeConversation.status}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <Dropdown
                  trigger={
                    <Button variant="ghost" size="sm" className="text-xs gap-1">
                      <User className="h-3.5 w-3.5" />
                      Assign
                      <ChevronDown className="h-3 w-3" />
                    </Button>
                  }
                  items={agentItems}
                  onSelect={(val) => assignMutation.mutate(val)}
                  align="right"
                />

                {activeConversation.status === 'open' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => statusMutation.mutate('resolved')}
                    loading={statusMutation.isPending}
                    className="text-xs"
                  >
                    Resolve
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => statusMutation.mutate('open')}
                    loading={statusMutation.isPending}
                    className="text-xs"
                  >
                    Reopen
                  </Button>
                )}

                <Dropdown
                  trigger={
                    <Button variant="ghost" size="icon-sm">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  }
                  items={moreMenuItems}
                  onSelect={handleMoreAction}
                  align="right"
                />

                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setShowDetails((v) => !v)}
                  title={showDetails ? 'Hide details' : 'Show details'}
                >
                  {showDetails ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
                </Button>
              </div>
            </header>

            {/* ── Messages area ────────────────────────────────── */}
            <div
              ref={messageAreaRef}
              onScroll={handleMessagesScroll}
              className="flex-1 overflow-y-auto bg-[#efeae2] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCI+PGNpcmNsZSBjeD0iMzAiIGN5PSIzMCIgcj0iMSIgZmlsbD0iI2RhZDNjYyIgZmlsbC1vcGFjaXR5PSIwLjMiLz48L3N2Zz4=')] py-4 space-y-1"
            >
              {/* load more spinner */}
              {messagesQuery.isFetchingNextPage && (
                <div className="flex justify-center py-3"><Spinner size="sm" /></div>
              )}

              {messagesQuery.isLoading ? (
                <div className="flex justify-center py-12"><Spinner /></div>
              ) : allMessages.length === 0 ? (
                <div className="flex justify-center py-12">
                  <p className="text-sm text-gray-500 bg-white/70 rounded-lg px-4 py-2 shadow-sm">
                    No messages yet. Send a message to start the conversation.
                  </p>
                </div>
              ) : (
                allMessages.map((msg, idx) => {
                  const prev = allMessages[idx - 1];
                  const showDateSep = !prev || !isSameDay(new Date(msg.createdAt), new Date(prev.createdAt));

                  return (
                    <div key={msg.id}>
                      {showDateSep && (
                        <div className="flex justify-center my-3">
                          <span className="text-[11px] font-medium text-gray-600 bg-white/80 rounded-full px-3 py-1 shadow-sm">
                            {dateSeparatorLabel(new Date(msg.createdAt))}
                          </span>
                        </div>
                      )}
                      <MessageBubble message={msg} />
                    </div>
                  );
                })
              )}

              {isTyping && <TypingIndicator />}
              <div ref={messagesEndRef} />
            </div>

            {/* ── Message input area ───────────────────────────── */}
            <footer className="border-t border-gray-200 bg-white px-3 py-2">
              <div className="flex items-end gap-2">
                {/* Attachment button */}
                <div className="relative" ref={attachMenuRef}>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setShowAttachMenu((v) => !v)}
                    className="text-gray-500"
                  >
                    <Paperclip className="h-5 w-5" />
                  </Button>
                  {showAttachMenu && (
                    <div className="absolute bottom-full left-0 mb-2 w-48 rounded-lg border border-gray-200 bg-white py-1 shadow-lg z-50">
                      {[
                        { icon: Image, label: 'Image', value: 'image' },
                        { icon: FileText, label: 'Document', value: 'document' },
                        { icon: LayoutTemplate, label: 'Template', value: 'template' },
                      ].map((item) => (
                        <button
                          key={item.value}
                          onClick={() => {
                            setShowAttachMenu(false);
                            toast.success(`Attach ${item.label} — coming soon`);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors"
                        >
                          <item.icon className="h-4 w-4 text-gray-400" />
                          {item.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Text input */}
                <div className="flex-1 relative">
                  <textarea
                    ref={textareaRef}
                    value={messageText}
                    onChange={handleTextChange}
                    onKeyDown={handleKeyDown}
                    placeholder="Type a message…"
                    rows={1}
                    className="w-full resize-none rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 max-h-[160px] leading-relaxed"
                  />
                </div>

                {/* Emoji placeholder */}
                <Button variant="ghost" size="icon-sm" className="text-gray-500" title="Emoji">
                  <Smile className="h-5 w-5" />
                </Button>

                {/* Quick replies */}
                <div className="relative" ref={quickReplyRef}>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setShowQuickReplies((v) => !v)}
                    className="text-gray-500"
                    title="Quick replies"
                  >
                    <Zap className="h-5 w-5" />
                  </Button>
                  {showQuickReplies && (
                    <div className="absolute bottom-full right-0 mb-2 w-64 max-h-60 overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg z-50">
                      {!quickRepliesQuery.data || quickRepliesQuery.data.length === 0 ? (
                        <p className="px-3 py-4 text-xs text-gray-500 text-center">No quick replies configured</p>
                      ) : (
                        quickRepliesQuery.data.map((qr) => (
                          <button
                            key={qr.id}
                            onClick={() => handleQuickReply(qr)}
                            className="w-full text-left px-3 py-2 hover:bg-gray-50 transition-colors"
                          >
                            <p className="text-xs font-medium text-gray-700">/{qr.shortcut}</p>
                            <p className="text-xs text-gray-500 truncate">{qr.content}</p>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* Send */}
                <Button
                  size="icon-sm"
                  onClick={handleSend}
                  disabled={!messageText.trim()}
                  title="Send message"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </footer>
          </>
        )}
      </main>

      {/* ═══ Panel 3 — Contact Details ═════════════════════════════ */}
      {conversationId && activeConversation && showDetails && (
        <aside className="w-72 flex-shrink-0 border-l border-gray-200 bg-white flex flex-col overflow-y-auto">
          {/* Contact header */}
          <div className="flex flex-col items-center py-6 px-4 border-b border-gray-100">
            <Avatar
              name={activeConversation.contactName || activeConversation.contactPhone}
              size="xl"
            />
            <h3 className="mt-3 text-base font-semibold text-gray-900 text-center">
              {activeConversation.contactName || 'Unknown'}
            </h3>
            <p className="text-sm text-gray-500">{formatPhone(activeConversation.contactPhone)}</p>

            <Link to={`/contacts/${activeConversation.contactId}`}>
              <Button variant="outline" size="sm" className="mt-3 gap-1.5 text-xs">
                <ExternalLink className="h-3.5 w-3.5" />
                View Contact
              </Button>
            </Link>
          </div>

          {/* Contact info */}
          <div className="px-4 py-4 border-b border-gray-100 space-y-3">
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Contact Info</h4>

            {contact?.email && (
              <div className="flex items-center gap-2.5 text-sm">
                <Mail className="h-4 w-4 text-gray-400 shrink-0" />
                <span className="text-gray-700 truncate">{contact.email}</span>
              </div>
            )}

            <div className="flex items-center gap-2.5 text-sm">
              <Phone className="h-4 w-4 text-gray-400 shrink-0" />
              <span className="text-gray-700">{formatPhone(activeConversation.contactPhone)}</span>
            </div>

            {contact?.tags && contact.tags.length > 0 && (
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <Tag className="h-3.5 w-3.5 text-gray-400" />
                  <span className="text-xs font-medium text-gray-500">Tags</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {contact.tags.map((tag) => (
                    <span
                      key={tag.id}
                      className="text-[11px] px-2 py-0.5 rounded-full font-medium"
                      style={{ backgroundColor: tag.color + '20', color: tag.color }}
                    >
                      {tag.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Conversation actions */}
          <div className="px-4 py-4 border-b border-gray-100 space-y-3">
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</h4>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Assigned to</span>
                <span className="text-gray-900 font-medium text-xs">
                  {activeConversation.assignedUserId
                    ? teamQuery.data?.find((m) => m.id === activeConversation.assignedUserId)?.displayName || 'Agent'
                    : 'Unassigned'}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Status</span>
                <Badge
                  variant={activeConversation.status === 'open' ? 'success' : activeConversation.status === 'resolved' ? 'info' : 'secondary'}
                  className="text-[10px]"
                >
                  {activeConversation.status}
                </Badge>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Created</span>
                <span className="text-xs text-gray-500">{formatDate(activeConversation.createdAt)}</span>
              </div>
            </div>
          </div>

          {/* Internal Notes */}
          <div className="px-4 py-4 flex-1 flex flex-col">
            <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              <span className="flex items-center gap-1.5">
                <StickyNote className="h-3.5 w-3.5" />
                Internal Notes
              </span>
            </h4>

            <div className="flex-1 space-y-2 overflow-y-auto mb-3 max-h-48">
              {notesQuery.isLoading ? (
                <div className="flex justify-center py-4"><Spinner size="sm" /></div>
              ) : !notesQuery.data || notesQuery.data.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-4">No notes yet</p>
              ) : (
                notesQuery.data.map((note) => (
                  <div key={note.id} className="rounded-lg bg-amber-50 border border-amber-100 px-3 py-2">
                    <p className="text-xs text-gray-700">{note.content}</p>
                    <p className="text-[10px] text-gray-400 mt-1">{formatRelative(note.createdAt)}</p>
                  </div>
                ))
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && noteText.trim()) {
                    addNoteMutation.mutate(noteText.trim());
                  }
                }}
                placeholder="Add a note…"
                className="flex-1 h-8 rounded-md border border-gray-300 px-2.5 text-xs placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-primary-500"
              />
              <Button
                size="xs"
                onClick={() => noteText.trim() && addNoteMutation.mutate(noteText.trim())}
                disabled={!noteText.trim()}
                loading={addNoteMutation.isPending}
              >
                Add
              </Button>
            </div>
          </div>
        </aside> 
      )}
    </div>
  );
}
