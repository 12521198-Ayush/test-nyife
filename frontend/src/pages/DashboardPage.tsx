import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  Send,
  MessageCircle,
  CheckCheck,
  Eye,
  Megaphone,
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  FileText,
  Upload,
  Zap,
  ArrowRight,
  MessageSquare,
  Users,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, Spinner } from '@/components/ui';
import api from '@/lib/api';
import { cn, formatCurrency, formatRelative } from '@/lib/utils';
import type { DashboardMetrics, ApiResponse } from '@/types';
import { useAuthStore } from '@/stores/authStore';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface CampaignBar {
  name: string;
  sent: number;
  delivered: number;
  read: number;
}

interface ActivityItem {
  id: string;
  icon: 'message' | 'campaign' | 'contact' | 'automation' | 'alert';
  description: string;
  timestamp: string;
}

interface DashboardResponse extends DashboardMetrics {
  walletBalance: number;
  campaignPerformance: CampaignBar[];
  recentActivities: ActivityItem[];
  changes: {
    messagesSent: number;
    messagesReceived: number;
    deliveryRate: number;
    readRate: number;
    activeCampaigns: number;
    walletBalance: number;
  };
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

const activityIcons: Record<ActivityItem['icon'], React.ReactNode> = {
  message: <MessageSquare className="h-4 w-4 text-blue-600" />,
  campaign: <Megaphone className="h-4 w-4 text-amber-600" />,
  contact: <Users className="h-4 w-4 text-emerald-600" />,
  automation: <Zap className="h-4 w-4 text-purple-600" />,
  alert: <AlertCircle className="h-4 w-4 text-red-600" />,
};

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function KpiSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <Card key={i} className="animate-pulse">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-gray-200" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-16 rounded bg-gray-200" />
                <div className="h-5 w-20 rounded bg-gray-200" />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function ChartSkeleton() {
  return (
    <Card className="animate-pulse">
      <CardHeader>
        <div className="h-5 w-40 rounded bg-gray-200" />
      </CardHeader>
      <CardContent>
        <div className="h-64 rounded-lg bg-gray-100" />
      </CardContent>
    </Card>
  );
}

interface MessageTooltipProps {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}

function MessageChartTooltip({ active, payload, label }: MessageTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-lg">
      <p className="mb-1.5 text-xs font-medium text-gray-500">{label}</p>
      {payload.map((entry) => (
        <div key={entry.name} className="flex items-center gap-2 text-sm">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-gray-600">{entry.name}:</span>
          <span className="font-semibold text-gray-900">{entry.value.toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
}

function CampaignChartTooltip({ active, payload, label }: MessageTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-lg">
      <p className="mb-1.5 text-xs font-medium text-gray-500">{label}</p>
      {payload.map((entry) => (
        <div key={entry.name} className="flex items-center gap-2 text-sm">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-gray-600">{entry.name}:</span>
          <span className="font-semibold text-gray-900">{entry.value.toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */

export default function DashboardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const firstName = user?.firstName || user?.displayName?.split(' ')[0] || 'there';

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-metrics'],
    queryFn: async () => {
      const res = await api.get<ApiResponse<DashboardResponse>>('/dashboard/metrics');
      return res.data.data;
    },
    refetchInterval: 60_000,
  });

  /* ---------- KPI card definitions ---------- */

  const kpis = data
    ? [
        {
          label: 'Messages Sent Today',
          value: data.today.messagesSent.toLocaleString(),
          change: data.changes.messagesSent,
          icon: Send,
          bg: 'bg-blue-50',
          iconBg: 'bg-gradient-to-br from-blue-500 to-blue-600',
          iconColor: 'text-white',
        },
        {
          label: 'Messages Received',
          value: data.today.messagesReceived.toLocaleString(),
          change: data.changes.messagesReceived,
          icon: MessageCircle,
          bg: 'bg-emerald-50',
          iconBg: 'bg-gradient-to-br from-emerald-500 to-emerald-600',
          iconColor: 'text-white',
        },
        {
          label: 'Delivery Rate',
          value: `${data.topMetrics.deliveryRate.toFixed(1)}%`,
          change: data.changes.deliveryRate,
          icon: CheckCheck,
          bg: 'bg-green-50',
          iconBg: 'bg-gradient-to-br from-green-500 to-green-600',
          iconColor: 'text-white',
        },
        {
          label: 'Read Rate',
          value: `${data.topMetrics.readRate.toFixed(1)}%`,
          change: data.changes.readRate,
          icon: Eye,
          bg: 'bg-purple-50',
          iconBg: 'bg-gradient-to-br from-purple-500 to-purple-600',
          iconColor: 'text-white',
        },
        {
          label: 'Active Campaigns',
          value: data.today.activeCampaigns.toLocaleString(),
          change: data.changes.activeCampaigns,
          icon: Megaphone,
          bg: 'bg-amber-50',
          iconBg: 'bg-gradient-to-br from-amber-500 to-amber-600',
          iconColor: 'text-white',
        },
        {
          label: 'Wallet Balance',
          value: formatCurrency(data.walletBalance),
          change: data.changes.walletBalance,
          icon: Wallet,
          bg: 'bg-indigo-50',
          iconBg: 'bg-gradient-to-br from-indigo-500 to-indigo-600',
          iconColor: 'text-white',
        },
      ]
    : [];

  /* ---------- Quick actions ---------- */

  const quickActions = [
    {
      title: 'New Campaign',
      description: 'Launch a broadcast campaign to your audience',
      icon: Megaphone,
      color: 'text-blue-600 bg-blue-50',
      onClick: () => navigate('/campaigns/new'),
    },
    {
      title: 'Send Template',
      description: 'Send an approved template message',
      icon: FileText,
      color: 'text-emerald-600 bg-emerald-50',
      onClick: () => navigate('/templates'),
    },
    {
      title: 'Import Contacts',
      description: 'Bulk-import contacts from a CSV file',
      icon: Upload,
      color: 'text-amber-600 bg-amber-50',
      onClick: () => navigate('/contacts/import'),
    },
    {
      title: 'Create Automation',
      description: 'Set up keyword replies and workflows',
      icon: Zap,
      color: 'text-purple-600 bg-purple-50',
      onClick: () => navigate('/automations/new'),
    },
  ];

  /* ---------- Chart data ---------- */

  const messageChartData = (data?.trends.messages7d ?? []).map((d) => ({
    ...d,
    date: format(new Date(d.date), 'MMM d'),
  }));

  const campaignChartData: CampaignBar[] = data?.campaignPerformance ?? [];

  /* ---------- Render ---------- */

  return (
    <div className="space-y-6">
      {/* ===== Page Header ===== */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">
            {getGreeting()}, {firstName}!{' '}
            <span className="ml-1 inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {format(new Date(), 'EEEE, MMMM d, yyyy')}
            </span>
          </p>
        </div>
        <button
          onClick={() => navigate('/campaigns/new')}
          className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          <Plus className="h-4 w-4" />
          New Campaign
        </button>
      </div>

      {/* ===== KPI Cards ===== */}
      {isLoading ? (
        <KpiSkeleton />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            const isPositive = kpi.change >= 0;
            return (
              <Card
                key={kpi.label}
                className={cn(
                  'group relative overflow-hidden border-0 shadow-sm transition-shadow hover:shadow-md',
                  kpi.bg,
                )}
              >
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div
                      className={cn(
                        'flex h-10 w-10 items-center justify-center rounded-xl shadow-sm',
                        kpi.iconBg,
                      )}
                    >
                      <Icon className={cn('h-5 w-5', kpi.iconColor)} />
                    </div>
                    <span
                      className={cn(
                        'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium',
                        isPositive
                          ? 'bg-green-100 text-green-700'
                          : 'bg-red-100 text-red-700',
                      )}
                    >
                      {isPositive ? (
                        <TrendingUp className="h-3 w-3" />
                      ) : (
                        <TrendingDown className="h-3 w-3" />
                      )}
                      {Math.abs(kpi.change).toFixed(1)}%
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-bold text-gray-900">{kpi.value}</p>
                  <p className="mt-0.5 text-xs font-medium text-gray-500">{kpi.label}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* ===== Charts Row ===== */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Message Volume */}
          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-semibold text-gray-900">
                Message Volume — Last 7 Days
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={messageChartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="sentGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="receivedGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <Tooltip content={<MessageChartTooltip />} />
                  <Legend
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="sent"
                    name="Sent"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fill="url(#sentGradient)"
                  />
                  <Area
                    type="monotone"
                    dataKey="received"
                    name="Received"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#receivedGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Campaign Performance */}
          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base font-semibold text-gray-900">
                Campaign Performance
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={campaignChartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <Tooltip content={<CampaignChartTooltip />} />
                  <Legend
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
                  />
                  <Bar dataKey="sent" name="Sent" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="delivered" name="Delivered" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="read" name="Read" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ===== Bottom Row ===== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Quick Actions */}
        <Card className="border-0 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-gray-900">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.title}
                    onClick={action.onClick}
                    className="group flex items-start gap-3 rounded-xl border border-gray-100 bg-white p-4 text-left transition hover:border-gray-200 hover:shadow-sm"
                  >
                    <div
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                        action.color,
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 text-sm font-semibold text-gray-900">
                        {action.title}
                        <ArrowRight className="h-3.5 w-3.5 text-gray-400 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-gray-500">
                        {action.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card className="border-0 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-gray-900">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Spinner className="h-6 w-6" />
              </div>
            ) : !data?.recentActivities?.length ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <CheckCircle2 className="h-8 w-8 text-gray-300" />
                <p className="mt-2 text-sm text-gray-500">No recent activity</p>
              </div>
            ) : (
              <ul className="space-y-1">
                {data.recentActivities.slice(0, 8).map((activity) => (
                  <li
                    key={activity.id}
                    className="flex items-start gap-3 rounded-lg px-2 py-2.5 transition hover:bg-gray-50"
                  >
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100">
                      {activityIcons[activity.icon] ?? activityIcons.message}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-gray-700">{activity.description}</p>
                      <p className="mt-0.5 text-xs text-gray-400">
                        {formatRelative(activity.timestamp)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
