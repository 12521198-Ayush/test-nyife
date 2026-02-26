import { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Paperclip, Send, Star, X, Download,
} from 'lucide-react';
import {
  Button, Card, CardContent, Badge, StatusBadge,
  Textarea, Avatar, Spinner, ConfirmDialog,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { cn, formatFullDate, formatRelative } from '@/lib/utils';
import type { Ticket, TicketMessage, ApiResponse } from '@/types';

const PRIORITY_VARIANT: Record<string, 'secondary' | 'info' | 'warning' | 'danger'> = {
  low: 'secondary',
  normal: 'info',
  high: 'warning',
  urgent: 'danger',
};

const replySchema = z.object({
  content: z.string().min(1, 'Reply cannot be empty'),
});
type ReplyFormData = z.infer<typeof replySchema>;

export default function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [closeOpen, setCloseOpen] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [hoverRating, setHoverRating] = useState(0);
  const [selectedRating, setSelectedRating] = useState(0);
  const [attachment, setAttachment] = useState<File | null>(null);

  // --- Queries ---
  const { data: ticketRes, isLoading: ticketLoading } = useQuery({
    queryKey: ['ticket', id],
    queryFn: () => api.get<ApiResponse<Ticket>>(`/support/tickets/${id}`).then((r) => r.data),
    enabled: !!id,
  });
  const ticket = ticketRes?.data;

  const { data: messagesRes, isLoading: messagesLoading } = useQuery({
    queryKey: ['ticket-messages', id],
    queryFn: () => api.get<ApiResponse<TicketMessage[]>>(`/support/tickets/${id}/messages`).then((r) => r.data),
    enabled: !!id,
  });
  const messages = messagesRes?.data ?? [];

  // Scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length]);

  // --- Reply ---
  const form = useForm<ReplyFormData>({
    resolver: zodResolver(replySchema),
    defaultValues: { content: '' },
  });

  const replyMutation = useMutation({
    mutationFn: (data: ReplyFormData) => {
      const fd = new FormData();
      fd.append('content', data.content);
      if (attachment) fd.append('attachment', attachment);
      return api.post(`/support/tickets/${id}/replies`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-messages', id] });
      queryClient.invalidateQueries({ queryKey: ['ticket', id] });
      form.reset();
      setAttachment(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // --- Close ticket ---
  const closeMutation = useMutation({
    mutationFn: () => api.put(`/support/tickets/${id}`, { status: 'closed' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket', id] });
      toast.success('Ticket closed');
      setCloseOpen(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // --- Rate ---
  const rateMutation = useMutation({
    mutationFn: (rating: number) => api.put(`/support/tickets/${id}`, { rating }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket', id] });
      toast.success('Thank you for your feedback!');
      setRatingOpen(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (ticketLoading || messagesLoading) {
    return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>;
  }

  if (!ticket) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">Ticket not found</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate('/support')}>Back to Support</Button>
      </div>
    );
  }

  const isResolved = ticket.status === 'resolved';
  const isClosed = ticket.status === 'closed';
  const canReply = !isClosed;

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm">
        <button onClick={() => navigate('/support')} className="flex items-center gap-1 text-gray-500 hover:text-gray-700 transition-colors">
          <ArrowLeft className="h-4 w-4" />
          Support
        </button>
        <span className="text-gray-300">/</span>
        <span className="text-gray-900 font-medium">Ticket #{ticket.ticketNumber}</span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900">{ticket.subject}</h1>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <StatusBadge status={ticket.status} />
            <Badge variant={PRIORITY_VARIANT[ticket.priority] ?? 'secondary'} dot>
              {ticket.priority.charAt(0).toUpperCase() + ticket.priority.slice(1)}
            </Badge>
            <Badge variant="secondary">
              {ticket.category.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
            </Badge>
            <span className="text-xs text-gray-400">Created {formatFullDate(ticket.createdAt)}</span>
          </div>
        </div>
        <div className="flex gap-2">
          {isResolved && !ticket.rating && (
            <Button variant="outline" size="sm" leftIcon={<Star className="h-4 w-4" />} onClick={() => setRatingOpen(true)}>
              Rate Support
            </Button>
          )}
          {canReply && (
            <Button
              variant="outline"
              size="sm"
              className="text-red-600 hover:text-red-700 hover:border-red-300"
              onClick={() => setCloseOpen(true)}
            >
              Close Ticket
            </Button>
          )}
        </div>
      </div>

      {/* Thread */}
      <Card>
        <CardContent className="p-0">
          <div ref={scrollRef} className="max-h-[60vh] overflow-y-auto p-6 space-y-6">
            {messages.length === 0 ? (
              <p className="text-center text-gray-400 py-8">No messages yet</p>
            ) : (
              messages.map((msg) => {
                const isUser = msg.senderType === 'user';
                return (
                  <div
                    key={msg.id}
                    className={cn('flex gap-3', isUser ? 'flex-row-reverse' : 'flex-row')}
                  >
                    <Avatar
                      name={isUser ? 'You' : 'Support'}
                      size="sm"
                      className="flex-shrink-0"
                    />
                    <div className={cn('max-w-[70%] space-y-1', isUser ? 'items-end' : 'items-start')}>
                      <div className="flex items-center gap-2">
                        <span className={cn('text-xs font-medium', isUser ? 'text-primary-600' : 'text-gray-600')}>
                          {isUser ? 'You' : 'Support'}
                        </span>
                        <span className="text-[11px] text-gray-400">{formatRelative(msg.createdAt)}</span>
                      </div>
                      <div
                        className={cn(
                          'rounded-xl px-4 py-2.5 text-sm',
                          isUser
                            ? 'bg-primary-600 text-white rounded-tr-sm'
                            : 'bg-gray-100 text-gray-800 rounded-tl-sm'
                        )}
                      >
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      </div>
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {msg.attachments.map((att, i) => (
                            <a
                              key={i}
                              href={att.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-primary-600 hover:underline bg-primary-50 px-2 py-1 rounded"
                            >
                              <Download className="h-3 w-3" />
                              {att.name}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Reply Input */}
          {canReply && (
            <div className="border-t border-gray-100 p-4">
              <form onSubmit={form.handleSubmit((d) => replyMutation.mutate(d))} className="space-y-3">
                <Textarea
                  placeholder="Type your reply..."
                  rows={3}
                  {...form.register('content')}
                  error={form.formState.errors.content?.message}
                />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 cursor-pointer">
                      <Paperclip className="h-4 w-4" />
                      {attachment ? (
                        <span className="flex items-center gap-1">
                          {attachment.name}
                          <button type="button" onClick={() => setAttachment(null)}>
                            <X className="h-3 w-3 text-gray-400 hover:text-gray-600" />
                          </button>
                        </span>
                      ) : (
                        <span>Attach file</span>
                      )}
                      <input type="file" className="hidden" onChange={(e) => setAttachment(e.target.files?.[0] ?? null)} />
                    </label>
                  </div>
                  <Button type="submit" loading={replyMutation.isPending} leftIcon={<Send className="h-4 w-4" />}>
                    Send Reply
                  </Button>
                </div>
              </form>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Close Confirmation */}
      <ConfirmDialog
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        onConfirm={() => closeMutation.mutate()}
        title="Close Ticket"
        message="Are you sure you want to close this ticket? You can still view it but won't be able to send replies."
        confirmLabel="Close Ticket"
        loading={closeMutation.isPending}
        variant="danger"
      />

      {/* Rating Modal */}
      {ratingOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setRatingOpen(false)} />
          <Card className="relative z-50 w-full max-w-sm shadow-xl">
            <CardContent className="p-6 text-center">
              <Star className="h-8 w-8 text-amber-400 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Rate Support</h3>
              <p className="text-sm text-gray-500 mb-4">How was your experience with our support team?</p>
              <div className="flex justify-center gap-1 mb-6">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setSelectedRating(star)}
                    className="p-1 transition-transform hover:scale-110"
                  >
                    <Star
                      className={cn(
                        'h-8 w-8 transition-colors',
                        (hoverRating || selectedRating) >= star
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-gray-200'
                      )}
                    />
                  </button>
                ))}
              </div>
              <div className="flex gap-3 justify-center">
                <Button variant="outline" onClick={() => setRatingOpen(false)}>Cancel</Button>
                <Button
                  disabled={selectedRating === 0}
                  loading={rateMutation.isPending}
                  onClick={() => rateMutation.mutate(selectedRating)}
                >
                  Submit Rating
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
