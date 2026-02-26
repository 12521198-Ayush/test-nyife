import { useMemo, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { type ColumnDef } from '@tanstack/react-table';
import toast from 'react-hot-toast';
import {
  PieChart, Pie, Cell, Tooltip as ReTooltip, ResponsiveContainer,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Legend,
} from 'recharts';
import {
  ArrowLeft, Pause, XCircle, Trash2, Play, ChevronRight,
} from 'lucide-react';
import {
  Button, Card, CardContent, CardHeader, CardTitle,
  DataTable, SearchInput, StatusBadge, Select, PageLoader, ConfirmDialog,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { cn, formatFullDate, formatCurrency } from '@/lib/utils';
import type { Campaign, CampaignRecipient, ApiResponse, PaginatedResponse } from '@/types';

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const STATUS_COLORS: Record<string, string> = {
  sent: '#38bdf8',      // sky-400
  delivered: '#3b82f6', // blue-500
  read: '#10b981',      // emerald-500
  failed: '#ef4444',    // red-500
  queued: '#d1d5db',    // gray-300
};

const LIVE_STATUSES = ['queued', 'processing', 'paused'];

const RECIPIENT_STATUS_OPTIONS = [
  { label: 'All Statuses', value: '' },
  { label: 'Queued', value: 'queued' },
  { label: 'Sent', value: 'sent' },
  { label: 'Delivered', value: 'delivered' },
  { label: 'Read', value: 'read' },
  { label: 'Failed', value: 'failed' },
];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function CampaignDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [recipientSearch, setRecipientSearch] = useState('');
  const [recipientStatus, setRecipientStatus] = useState('');
  const [recipientPage, setRecipientPage] = useState(1);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const recipientLimit = 20;

  /* --- Campaign query --- */
  const { data: campaignRes, isLoading } = useQuery({
    queryKey: ['campaign', id],
    queryFn: () => api.get<ApiResponse<Campaign>>(`/campaigns/${id}`).then((r) => r.data),
    enabled: !!id,
    refetchInterval: (query) => {
      const status = query.state.data?.data?.status;
      return status && LIVE_STATUSES.includes(status) ? 5000 : false;
    },
  });

  /* --- Recipients query --- */
  const { data: recipientsRes, isLoading: recipientsLoading } = useQuery({
    queryKey: ['campaign-recipients', id, recipientSearch, recipientStatus, recipientPage],
    queryFn: () =>
      api
        .get<PaginatedResponse<CampaignRecipient>>(`/campaigns/${id}/recipients`, {
          params: {
            search: recipientSearch || undefined,
            status: recipientStatus || undefined,
            page: recipientPage,
            limit: recipientLimit,
          },
        })
        .then((r) => r.data),
    enabled: !!id,
    refetchInterval: () => {
      const status = campaignRes?.data?.status;
      return status && LIVE_STATUSES.includes(status) ? 5000 : false;
    },
  });

  const campaign = campaignRes?.data;
  const recipients = useMemo(() => recipientsRes?.data ?? [], [recipientsRes?.data]);
  const recipientTotal = recipientsRes?.meta?.total ?? 0;
  const recipientTotalPages = recipientsRes?.meta?.totalPages ?? 1;

  /* --- Mutations --- */
  const pauseMutation = useMutation({
    mutationFn: () => api.post(`/campaigns/${id}/pause`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaign', id] });
      toast.success('Campaign paused');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const resumeMutation = useMutation({
    mutationFn: () => api.post(`/campaigns/${id}/resume`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaign', id] });
      toast.success('Campaign resumed');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const cancelMutation = useMutation({
    mutationFn: () => api.post(`/campaigns/${id}/cancel`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaign', id] });
      toast.success('Campaign cancelled');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/campaigns/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      toast.success('Campaign deleted');
      navigate('/campaigns');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  /* --- Derived data --- */
  const isLive = campaign ? LIVE_STATUSES.includes(campaign.status) : false;

  const kpis = useMemo(() => {
    if (!campaign) return [];
    const t = campaign.totalRecipients || 1;
    return [
      { label: 'Total', count: campaign.totalRecipients, pct: 100, color: 'bg-gray-500' },
      { label: 'Sent', count: campaign.sentCount, pct: Math.round((campaign.sentCount / t) * 100), color: 'bg-sky-400' },
      { label: 'Delivered', count: campaign.deliveredCount, pct: Math.round((campaign.deliveredCount / t) * 100), color: 'bg-blue-500' },
      { label: 'Read', count: campaign.readCount, pct: Math.round((campaign.readCount / t) * 100), color: 'bg-emerald-500' },
      { label: 'Failed', count: campaign.failedCount, pct: Math.round((campaign.failedCount / t) * 100), color: 'bg-red-500' },
    ];
  }, [campaign]);

  const donutData = useMemo(() => {
    if (!campaign) return [];
    return [
      { name: 'Sent', value: Math.max(campaign.sentCount - campaign.deliveredCount, 0), color: STATUS_COLORS.sent },
      { name: 'Delivered', value: Math.max(campaign.deliveredCount - campaign.readCount, 0), color: STATUS_COLORS.delivered },
      { name: 'Read', value: campaign.readCount, color: STATUS_COLORS.read },
      { name: 'Failed', value: campaign.failedCount, color: STATUS_COLORS.failed },
    ].filter((d) => d.value > 0);
  }, [campaign]);

  /* Build a simple timeline from recipient sentAt timestamps grouped by hour */
  const timelineData = useMemo(() => {
    if (!recipients.length) return [];
    const buckets: Record<string, { sent: number; delivered: number; failed: number }> = {};
    for (const r of recipients) {
      if (!r.sentAt) continue;
      const hour = r.sentAt.slice(0, 13); // YYYY-MM-DDTHH
      if (!buckets[hour]) buckets[hour] = { sent: 0, delivered: 0, failed: 0 };
      if (r.status === 'failed') buckets[hour].failed++;
      else if (r.status === 'delivered' || r.status === 'read') buckets[hour].delivered++;
      else buckets[hour].sent++;
    }
    return Object.entries(buckets)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([time, d]) => ({
        time: time.slice(5).replace('T', ' ') + ':00',
        ...d,
      }));
  }, [recipients]);

  /* --- Recipient columns --- */
  const recipientColumns = useMemo<ColumnDef<CampaignRecipient, unknown>[]>(
    () => [
      {
        accessorKey: 'contactName',
        header: 'Contact',
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-gray-900">{row.original.contactName || '—'}</p>
            <p className="text-xs text-gray-500">{row.original.phone}</p>
          </div>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'sentAt',
        header: 'Sent At',
        cell: ({ row }) => (
          <span className="text-xs text-gray-500">
            {row.original.sentAt ? formatFullDate(row.original.sentAt) : '—'}
          </span>
        ),
      },
      {
        id: 'error',
        header: 'Error',
        cell: ({ row }) =>
          row.original.errorMessage ? (
            <span className="text-xs text-red-600">{row.original.errorMessage}</span>
          ) : (
            <span className="text-xs text-gray-400">—</span>
          ),
      },
    ],
    [],
  );

  /* --- Loading state --- */
  if (isLoading || !campaign) return <PageLoader />;

  const overallProgress = campaign.totalRecipients > 0
    ? Math.round(((campaign.sentCount + campaign.failedCount) / campaign.totalRecipients) * 100)
    : 0;

  /* ================================================================ */
  /*  RENDER                                                           */
  /* ================================================================ */

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1 text-sm text-gray-500">
        <Link to="/campaigns" className="hover:text-primary-600 transition-colors">
          Campaigns
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span className="font-medium text-gray-900">{campaign.name}</span>
      </nav>

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon-sm" onClick={() => navigate('/campaigns')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{campaign.name}</h1>
            <div className="flex items-center gap-3 mt-1">
              <StatusBadge status={campaign.status} />
              {campaign.scheduledAt && (
                <span className="text-xs text-gray-500">
                  Scheduled: {formatFullDate(campaign.scheduledAt)}
                </span>
              )}
              {campaign.startedAt && (
                <span className="text-xs text-gray-500">
                  Started: {formatFullDate(campaign.startedAt)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isLive && campaign.status === 'paused' && (
            <Button
              variant="success"
              size="sm"
              onClick={() => resumeMutation.mutate()}
              loading={resumeMutation.isPending}
              leftIcon={<Play className="h-4 w-4" />}
            >
              Resume
            </Button>
          )}
          {isLive && campaign.status !== 'paused' && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => pauseMutation.mutate()}
              loading={pauseMutation.isPending}
              leftIcon={<Pause className="h-4 w-4" />}
            >
              Pause
            </Button>
          )}
          {isLive && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => cancelMutation.mutate()}
              loading={cancelMutation.isPending}
              leftIcon={<XCircle className="h-4 w-4" />}
            >
              Cancel
            </Button>
          )}
          <Button
            variant="danger"
            size="sm"
            onClick={() => setDeleteOpen(true)}
            leftIcon={<Trash2 className="h-4 w-4" />}
          >
            Delete
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-gray-500 uppercase">{k.label}</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{k.count.toLocaleString()}</p>
              <div className="mt-2 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                <div className={cn('h-full rounded-full', k.color)} style={{ width: `${k.pct}%` }} />
              </div>
              <p className="text-xs text-gray-500 mt-1">{k.pct}%</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Overall progress bar */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-medium text-gray-700">Overall Progress</p>
            <p className="text-sm font-semibold text-gray-900">{overallProgress}%</p>
          </div>
          <div className="h-3 rounded-full bg-gray-100 overflow-hidden flex">
            {campaign.readCount > 0 && (
              <div
                className="bg-emerald-500 transition-all"
                style={{ width: `${(campaign.readCount / campaign.totalRecipients) * 100}%` }}
              />
            )}
            {campaign.deliveredCount - campaign.readCount > 0 && (
              <div
                className="bg-blue-500 transition-all"
                style={{ width: `${((campaign.deliveredCount - campaign.readCount) / campaign.totalRecipients) * 100}%` }}
              />
            )}
            {campaign.sentCount - campaign.deliveredCount > 0 && (
              <div
                className="bg-sky-300 transition-all"
                style={{ width: `${((campaign.sentCount - campaign.deliveredCount) / campaign.totalRecipients) * 100}%` }}
              />
            )}
            {campaign.failedCount > 0 && (
              <div
                className="bg-red-500 transition-all"
                style={{ width: `${(campaign.failedCount / campaign.totalRecipients) * 100}%` }}
              />
            )}
          </div>
          <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />Read</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-500" />Delivered</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-sky-300" />Sent</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-500" />Failed</span>
          </div>
        </CardContent>
      </Card>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Donut chart */}
        <Card>
          <CardHeader>
            <CardTitle>Message Distribution</CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            {donutData.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={donutData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={3}
                    dataKey="value"
                    nameKey="name"
                  >
                    {donutData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} strokeWidth={0} />
                    ))}
                  </Pie>
                  <ReTooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-gray-400 text-center py-12">No data yet</p>
            )}
          </CardContent>
        </Card>

        {/* Timeline chart */}
        <Card>
          <CardHeader>
            <CardTitle>Delivery Timeline</CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            {timelineData.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={timelineData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis dataKey="time" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <ReTooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }}
                  />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="sent"
                    stroke={STATUS_COLORS.sent}
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="delivered"
                    stroke={STATUS_COLORS.delivered}
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="failed"
                    stroke={STATUS_COLORS.failed}
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-gray-400 text-center py-12">No timeline data yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Cost info */}
      {campaign.costAmount > 0 && (
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700">Campaign Cost</span>
            <span className="text-lg font-bold text-gray-900">{formatCurrency(campaign.costAmount)}</span>
          </CardContent>
        </Card>
      )}

      {/* Recipients table */}
      <Card>
        <CardHeader>
          <CardTitle>Recipients ({recipientTotal})</CardTitle>
        </CardHeader>
        <CardContent className="p-4 space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex-1 min-w-[200px]">
              <SearchInput
                value={recipientSearch}
                onChange={(v) => { setRecipientSearch(v); setRecipientPage(1); }}
                placeholder="Search by name or phone..."
              />
            </div>
            <div className="w-44">
              <Select
                options={RECIPIENT_STATUS_OPTIONS}
                value={recipientStatus}
                onChange={(e) => { setRecipientStatus(e.target.value); setRecipientPage(1); }}
              />
            </div>
          </div>

          <DataTable
            data={recipients}
            columns={recipientColumns}
            loading={recipientsLoading}
            pageSize={recipientLimit}
            emptyMessage="No recipients match your filters"
          />

          {recipientTotalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-sm text-gray-500">
                Page {recipientPage} of {recipientTotalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={recipientPage <= 1}
                  onClick={() => setRecipientPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={recipientPage >= recipientTotalPages}
                  onClick={() => setRecipientPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Delete confirm */}
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        title="Delete Campaign"
        message={`Are you sure you want to delete "${campaign.name}"? All recipient data will be lost. This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
