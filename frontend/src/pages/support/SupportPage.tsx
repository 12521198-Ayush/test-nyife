import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { type ColumnDef } from '@tanstack/react-table';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Plus, LifeBuoy, Star, Paperclip,
} from 'lucide-react';
import {
  Button, Input, Card, CardContent, DataTable, Modal, ModalFooter,
  SearchInput, Badge, StatusBadge, EmptyState, Tabs, Select, Textarea,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { formatDate, formatRelative, cn } from '@/lib/utils';
import type { Ticket, PaginatedResponse } from '@/types';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'resolved', label: 'Resolved' },
  { id: 'closed', label: 'Closed' },
];

const CATEGORY_OPTIONS = [
  { label: 'Billing', value: 'billing' },
  { label: 'Technical', value: 'technical' },
  { label: 'Account', value: 'account' },
  { label: 'Feature Request', value: 'feature_request' },
  { label: 'Bug Report', value: 'bug_report' },
  { label: 'Other', value: 'other' },
];

const PRIORITY_OPTIONS = [
  { label: 'Low', value: 'low' },
  { label: 'Normal', value: 'normal' },
  { label: 'High', value: 'high' },
  { label: 'Urgent', value: 'urgent' },
];

const PRIORITY_COLORS: Record<string, 'secondary' | 'info' | 'warning' | 'danger'> = {
  low: 'secondary',
  normal: 'info',
  high: 'warning',
  urgent: 'danger',
};

const CATEGORY_VARIANT: Record<string, 'default' | 'secondary' | 'info' | 'warning' | 'success' | 'danger'> = {
  billing: 'warning',
  technical: 'info',
  account: 'default',
  feature_request: 'success',
  bug_report: 'danger',
  other: 'secondary',
};

const ticketSchema = z.object({
  subject: z.string().min(1, 'Subject is required').max(200),
  category: z.string().min(1, 'Category is required'),
  priority: z.string().min(1, 'Priority is required'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
});
type TicketFormData = z.infer<typeof ticketSchema>;

export default function SupportPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [attachment, setAttachment] = useState<File | null>(null);

  // --- Query ---
  const { data: ticketsRes, isLoading } = useQuery({
    queryKey: ['tickets', status, page],
    queryFn: () =>
      api.get<PaginatedResponse<Ticket>>('/support/tickets', {
        params: { status: status === 'all' ? undefined : status, page, limit: 20 },
      }).then((r) => r.data),
  });
  const tickets = ticketsRes?.data ?? [];

  // --- Create ---
  const form = useForm<TicketFormData>({
    resolver: zodResolver(ticketSchema),
    defaultValues: { subject: '', category: '', priority: 'normal', description: '' },
  });

  const createMutation = useMutation({
    mutationFn: (data: TicketFormData) => {
      const fd = new FormData();
      fd.append('subject', data.subject);
      fd.append('category', data.category);
      fd.append('priority', data.priority);
      fd.append('description', data.description);
      if (attachment) fd.append('attachment', attachment);
      return api.post('/support/tickets', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      toast.success('Ticket created');
      setCreateOpen(false);
      form.reset();
      setAttachment(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const renderStars = (rating?: number) => {
    if (!rating) return null;
    return (
      <div className="flex gap-0.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            className={cn('h-3.5 w-3.5', i < rating ? 'text-amber-400 fill-amber-400' : 'text-gray-200')}
          />
        ))}
      </div>
    );
  };

  // --- Columns ---
  const columns = useMemo<ColumnDef<Ticket, unknown>[]>(() => [
    {
      accessorKey: 'ticketNumber',
      header: '#',
      cell: ({ row }) => (
        <span className="font-mono text-xs text-gray-600">#{row.original.ticketNumber}</span>
      ),
    },
    {
      accessorKey: 'subject',
      header: 'Subject',
      cell: ({ row }) => (
        <span className="font-medium text-gray-900 line-clamp-1">{row.original.subject}</span>
      ),
    },
    {
      id: 'category',
      header: 'Category',
      cell: ({ row }) => {
        const cat = row.original.category;
        return (
          <Badge variant={CATEGORY_VARIANT[cat] ?? 'secondary'}>
            {cat.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
          </Badge>
        );
      },
    },
    {
      id: 'priority',
      header: 'Priority',
      cell: ({ row }) => {
        const p = row.original.priority;
        return (
          <Badge variant={PRIORITY_COLORS[p] ?? 'secondary'} dot>
            {p.charAt(0).toUpperCase() + p.slice(1)}
          </Badge>
        );
      },
    },
    {
      id: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: 'lastReply',
      header: 'Last Reply',
      cell: ({ row }) => (
        <span className="text-gray-500 text-xs">
          {row.original.lastReplyAt ? formatRelative(row.original.lastReplyAt) : '—'}
        </span>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Created',
      cell: ({ row }) => <span className="text-gray-500 text-xs">{formatDate(row.original.createdAt)}</span>,
    },
    {
      id: 'rating',
      header: 'Rating',
      cell: ({ row }) => renderStars(row.original.rating) ?? <span className="text-gray-300 text-xs">—</span>,
      enableSorting: false,
    },
  ], []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Support</h1>
          <p className="text-sm text-gray-500 mt-1">Get help from our support team</p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
          New Ticket
        </Button>
      </div>

      {/* Tabs */}
      <Tabs tabs={TABS} activeTab={status} onChange={(s) => { setStatus(s); setPage(1); }} />

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="p-4 border-b border-gray-100">
            <SearchInput value={search} onChange={setSearch} placeholder="Search tickets..." className="max-w-xs" />
          </div>
          {tickets.length === 0 && !isLoading ? (
            <EmptyState
              icon={LifeBuoy}
              title="No tickets"
              description="You haven't submitted any support tickets yet."
              actionLabel="New Ticket"
              onAction={() => setCreateOpen(true)}
            />
          ) : (
            <DataTable
              data={tickets}
              columns={columns}
              searchValue={search}
              loading={isLoading}
              onRowClick={(row) => navigate(`/support/${row.id}`)}
            />
          )}
        </CardContent>
      </Card>

      {/* Create Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Support Ticket" size="lg">
        <form onSubmit={form.handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
          <Input
            label="Subject"
            placeholder="Brief description of your issue"
            {...form.register('subject')}
            error={form.formState.errors.subject?.message}
          />
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Category"
              options={CATEGORY_OPTIONS}
              placeholder="Select category"
              {...form.register('category')}
              error={form.formState.errors.category?.message}
            />
            <Select
              label="Priority"
              options={PRIORITY_OPTIONS}
              {...form.register('priority')}
              error={form.formState.errors.priority?.message}
            />
          </div>
          <Textarea
            label="Description"
            placeholder="Describe your issue in detail..."
            rows={5}
            {...form.register('description')}
            error={form.formState.errors.description?.message}
          />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-gray-700">Attachment (optional)</label>
            <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-600 hover:text-gray-900">
              <Paperclip className="h-4 w-4" />
              <span>{attachment ? attachment.name : 'Choose a file'}</span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => setAttachment(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
          <ModalFooter className="px-0">
            <Button variant="outline" type="button" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Create Ticket</Button>
          </ModalFooter>
        </form>
      </Modal>
    </div>
  );
}
