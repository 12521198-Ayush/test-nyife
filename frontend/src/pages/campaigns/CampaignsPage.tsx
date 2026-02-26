import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { type ColumnDef } from '@tanstack/react-table';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Plus, Megaphone, Eye, Copy, Pause, XCircle, Trash2,
  ChevronLeft, ChevronRight,
} from 'lucide-react';
import {
  Button, Card, CardContent, DataTable, SearchInput,
  StatusBadge, EmptyState, Tabs, ConfirmDialog,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { formatDate, formatCurrency } from '@/lib/utils';
import type { Campaign, PaginatedResponse } from '@/types';

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'draft', label: 'Draft' },
  { id: 'scheduled', label: 'Scheduled' },
];

const ACTIVE_STATUSES = ['queued', 'processing', 'paused'];

export default function CampaignsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Campaign | null>(null);
  const limit = 20;

  const statusParam = tab === 'all' ? undefined : tab === 'active' ? 'processing' : tab;

  const { data: campaignsRes, isLoading } = useQuery({
    queryKey: ['campaigns', tab, search, page],
    queryFn: () =>
      api
        .get<PaginatedResponse<Campaign>>('/campaigns', {
          params: { status: statusParam, search: search || undefined, page, limit },
        })
        .then((r) => r.data),
  });

  const campaigns = useMemo(() => campaignsRes?.data ?? [], [campaignsRes?.data]);
  const total = campaignsRes?.meta?.total ?? 0;
  const totalPages = campaignsRes?.meta?.totalPages ?? 1;

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/campaigns/${id}/duplicate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      toast.success('Campaign duplicated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const pauseMutation = useMutation({
    mutationFn: (id: string) => api.post(`/campaigns/${id}/pause`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      toast.success('Campaign paused');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.post(`/campaigns/${id}/cancel`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      toast.success('Campaign cancelled');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/campaigns/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      toast.success('Campaign deleted');
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  function progressPercent(c: Campaign, field: number) {
    return c.totalRecipients > 0 ? Math.round((field / c.totalRecipients) * 100) : 0;
  }

  const columns = useMemo<ColumnDef<Campaign, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <span className="font-semibold text-gray-900">{row.original.name}</span>
        ),
      },
      {
        accessorKey: 'templateName',
        header: 'Template',
        cell: ({ row }) => (
          <span className="text-gray-600">{row.original.templateName}</span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'totalRecipients',
        header: 'Recipients',
        cell: ({ row }) => (
          <span className="text-gray-700">{row.original.totalRecipients.toLocaleString()}</span>
        ),
      },
      {
        id: 'progress',
        header: 'Progress',
        cell: ({ row }) => {
          const c = row.original;
          const sent = progressPercent(c, c.sentCount);
          const delivered = progressPercent(c, c.deliveredCount);
          const read = progressPercent(c, c.readCount);
          const failed = progressPercent(c, c.failedCount);
          return (
            <div className="w-32">
              <div className="flex h-2 rounded-full overflow-hidden bg-gray-100">
                {read > 0 && <div className="bg-emerald-500" style={{ width: `${read}%` }} />}
                {delivered > 0 && <div className="bg-blue-500" style={{ width: `${delivered - read}%` }} />}
                {sent > 0 && <div className="bg-sky-300" style={{ width: `${sent - delivered}%` }} />}
                {failed > 0 && <div className="bg-red-500" style={{ width: `${failed}%` }} />}
              </div>
              <p className="text-[10px] text-gray-500 mt-0.5">
                {c.sentCount}s · {c.deliveredCount}d · {c.readCount}r · {c.failedCount}f
              </p>
            </div>
          );
        },
      },
      {
        id: 'date',
        header: 'Date',
        cell: ({ row }) => {
          const c = row.original;
          const date = c.scheduledAt || c.startedAt || c.createdAt;
          return <span className="text-gray-500 text-xs">{formatDate(date)}</span>;
        },
      },
      {
        id: 'cost',
        header: 'Cost',
        cell: ({ row }) => (
          <span className="text-gray-700">{formatCurrency(row.original.costAmount)}</span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const c = row.original;
          const isLive = ACTIVE_STATUSES.includes(c.status);
          return (
            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              <Button
                variant="ghost"
                size="icon-sm"
                title="View"
                onClick={() => navigate(`/campaigns/${c.id}`)}
              >
                <Eye className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                title="Duplicate"
                onClick={() => duplicateMutation.mutate(c.id)}
              >
                <Copy className="h-4 w-4" />
              </Button>
              {isLive && c.status !== 'paused' && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  title="Pause"
                  onClick={() => pauseMutation.mutate(c.id)}
                >
                  <Pause className="h-4 w-4" />
                </Button>
              )}
              {isLive && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  title="Cancel"
                  onClick={() => cancelMutation.mutate(c.id)}
                >
                  <XCircle className="h-4 w-4 text-red-500" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon-sm"
                title="Delete"
                onClick={() => setDeleteTarget(c)}
              >
                <Trash2 className="h-4 w-4 text-red-500" />
              </Button>
            </div>
          );
        },
      },
    ],
    [navigate, duplicateMutation, pauseMutation, cancelMutation],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Campaigns</h1>
          <p className="text-sm text-gray-500 mt-1">{total} total campaigns</p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => navigate('/campaigns/new')}>
          New Campaign
        </Button>
      </div>

      {/* Tabs */}
      <Tabs tabs={STATUS_TABS} activeTab={tab} onChange={(t) => { setTab(t); setPage(1); }} />

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <SearchInput
            value={search}
            onChange={(v) => { setSearch(v); setPage(1); }}
            placeholder="Search campaigns..."
          />
        </CardContent>
      </Card>

      {/* Table */}
      {!isLoading && campaigns.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No campaigns yet"
          description="Create your first campaign to start reaching your contacts."
          actionLabel="New Campaign"
          onAction={() => navigate('/campaigns/new')}
        />
      ) : (
        <Card>
          <DataTable
            data={campaigns}
            columns={columns}
            loading={isLoading}
            onRowClick={(c) => navigate(`/campaigns/${c.id}`)}
            pageSize={limit}
            emptyMessage="No campaigns match your filters"
          />
        </Card>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              leftIcon={<ChevronLeft className="h-4 w-4" />}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              rightIcon={<ChevronRight className="h-4 w-4" />}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Campaign"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
