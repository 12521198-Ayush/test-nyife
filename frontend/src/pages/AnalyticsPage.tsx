import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import {
  Send, Inbox, CheckCheck, Eye, Clock, TrendingUp, Users,
  DollarSign, ArrowUpRight, ArrowDownRight,
} from 'lucide-react';
import {
  Card, CardContent, CardHeader, CardTitle, Select, Spinner,
} from '@/components/ui';
import api from '@/lib/api';
import { cn, formatCurrency } from '@/lib/utils';
import type { ApiResponse } from '@/types';

// --- Types ---
interface MessageAnalytics {
  timeline: Array<{ date: string; sent: number; received: number }>;
  totalSent: number;
  totalReceived: number;
  deliveryRate: number;
  readRate: number;
  avgResponseTime: number;
}

interface CampaignAnalytics {
  byStatus: Array<{ status: string; count: number }>;
  topCampaigns: Array<{
    id: string;
    name: string;
    sent: number;
    delivered: number;
    read: number;
    failed: number;
  }>;
}

interface ContactAnalytics {
  growth: Array<{ date: string; total: number; new: number }>;
  totalContacts: number;
  newThisPeriod: number;
  activeContacts: number;
}

interface BillingAnalytics {
  spending: Array<{ date: string; amount: number }>;
  totalSpent: number;
  avgDailyCost: number;
}

const RANGE_OPTIONS = [
  { label: 'Last 7 days', value: '7d' },
  { label: 'Last 30 days', value: '30d' },
  { label: 'Last 90 days', value: '90d' },
];

function KpiCard({ icon: Icon, label, value, subValue, trend, iconColor }: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  subValue?: string;
  trend?: 'up' | 'down' | null;
  iconColor: string;
}) {
  return (
    <Card>
      <CardContent className="p-4 flex items-start gap-3">
        <div className={cn('rounded-lg p-2', iconColor)}>
          <Icon className="h-5 w-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-gray-500 font-medium">{label}</p>
          <div className="flex items-baseline gap-2 mt-0.5">
            <p className="text-xl font-bold text-gray-900">{value}</p>
            {trend && (
              <span className={cn('flex items-center text-xs font-medium', trend === 'up' ? 'text-emerald-600' : 'text-red-500')}>
                {trend === 'up' ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              </span>
            )}
          </div>
          {subValue && <p className="text-[11px] text-gray-400 mt-0.5">{subValue}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

export default function AnalyticsPage() {
  const [range, setRange] = useState('7d');

  // --- Queries ---
  const { data: msgRes, isLoading: msgLoading } = useQuery({
    queryKey: ['analytics-messages', range],
    queryFn: () => api.get<ApiResponse<MessageAnalytics>>('/analytics/messages', { params: { range } }).then((r) => r.data),
  });
  const msg = msgRes?.data;

  const { data: campRes, isLoading: campLoading } = useQuery({
    queryKey: ['analytics-campaigns', range],
    queryFn: () => api.get<ApiResponse<CampaignAnalytics>>('/analytics/campaigns', { params: { range } }).then((r) => r.data),
  });
  const camp = campRes?.data;

  const { data: contactRes, isLoading: contactLoading } = useQuery({
    queryKey: ['analytics-contacts', range],
    queryFn: () => api.get<ApiResponse<ContactAnalytics>>('/analytics/contacts', { params: { range } }).then((r) => r.data),
  });
  const contacts = contactRes?.data;

  const { data: billingRes, isLoading: billingLoading } = useQuery({
    queryKey: ['analytics-billing', range],
    queryFn: () => api.get<ApiResponse<BillingAnalytics>>('/analytics/billing', { params: { range } }).then((r) => r.data),
  });
  const billing = billingRes?.data;

  const isLoading = msgLoading || campLoading || contactLoading || billingLoading;

  const CAMPAIGN_COLORS: Record<string, string> = {
    completed: '#10b981',
    active: '#3b82f6',
    failed: '#ef4444',
    draft: '#9ca3af',
    scheduled: '#f59e0b',
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analytics</h1>
          <p className="text-sm text-gray-500 mt-1">Insights into your messaging performance</p>
        </div>
        <Select
          options={RANGE_OPTIONS}
          value={range}
          onChange={(e) => setRange(e.target.value)}
          className="w-44"
        />
      </div>

      {isLoading && (
        <div className="flex justify-center py-12"><Spinner className="h-8 w-8" /></div>
      )}

      {/* ═══ MESSAGE ANALYTICS ═══ */}
      {msg && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">Message Analytics</h2>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <KpiCard icon={Send} label="Total Sent" value={msg.totalSent.toLocaleString()} iconColor="bg-blue-500" />
            <KpiCard icon={Inbox} label="Total Received" value={msg.totalReceived.toLocaleString()} iconColor="bg-emerald-500" />
            <KpiCard icon={CheckCheck} label="Delivery Rate" value={`${msg.deliveryRate}%`} iconColor="bg-purple-500" trend={msg.deliveryRate >= 95 ? 'up' : 'down'} />
            <KpiCard icon={Eye} label="Read Rate" value={`${msg.readRate}%`} iconColor="bg-amber-500" trend={msg.readRate >= 60 ? 'up' : 'down'} />
            <KpiCard icon={Clock} label="Avg Response" value={`${msg.avgResponseTime}m`} iconColor="bg-cyan-500" />
          </div>

          <Card>
            <CardHeader><CardTitle>Messages Over Time</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={msg.timeline}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#9ca3af" />
                  <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb' }} />
                  <Legend />
                  <Area type="monotone" dataKey="sent" name="Sent" stroke="#3b82f6" fill="#3b82f680" strokeWidth={2} />
                  <Area type="monotone" dataKey="received" name="Received" stroke="#10b981" fill="#10b98180" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ═══ CAMPAIGN ANALYTICS ═══ */}
      {camp && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">Campaign Analytics</h2>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle>Campaigns by Status</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={camp.byStatus}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="status" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                    <YAxis tick={{ fontSize: 12 }} stroke="#9ca3af" />
                    <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb' }} />
                    <Bar dataKey="count" name="Campaigns" radius={[4, 4, 0, 0]}>
                      {camp.byStatus.map((entry, i) => (
                        <rect key={i} fill={CAMPAIGN_COLORS[entry.status] ?? '#6b7280'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Top 5 Campaigns</CardTitle></CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200">
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Campaign</th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Sent</th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Delivered</th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Read</th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Failed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {camp.topCampaigns.map((c) => (
                        <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
                          <td className="px-4 py-2.5 font-medium text-gray-900 truncate max-w-[180px]">{c.name}</td>
                          <td className="px-4 py-2.5 text-right text-gray-600">{c.sent.toLocaleString()}</td>
                          <td className="px-4 py-2.5 text-right text-emerald-600">{c.delivered.toLocaleString()}</td>
                          <td className="px-4 py-2.5 text-right text-blue-600">{c.read.toLocaleString()}</td>
                          <td className="px-4 py-2.5 text-right text-red-500">{c.failed.toLocaleString()}</td>
                        </tr>
                      ))}
                      {camp.topCampaigns.length === 0 && (
                        <tr><td colSpan={5} className="text-center py-8 text-gray-400">No campaign data</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>
      )}

      {/* ═══ CONTACT ANALYTICS ═══ */}
      {contacts && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">Contact Analytics</h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <KpiCard icon={Users} label="Total Contacts" value={contacts.totalContacts.toLocaleString()} iconColor="bg-indigo-500" />
            <KpiCard icon={TrendingUp} label="New This Period" value={contacts.newThisPeriod.toLocaleString()} iconColor="bg-emerald-500" trend="up" />
            <KpiCard icon={Users} label="Active Contacts" value={contacts.activeContacts.toLocaleString()} iconColor="bg-blue-500" />
          </div>

          <Card>
            <CardHeader><CardTitle>Contact Growth</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={contacts.growth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#9ca3af" />
                  <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb' }} />
                  <Legend />
                  <Line type="monotone" dataKey="total" name="Total" stroke="#6366f1" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="new" name="New" stroke="#10b981" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </section>
      )}

      {/* ═══ COST ANALYTICS ═══ */}
      {billing && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">Cost Analytics</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <KpiCard icon={DollarSign} label="Total Spent" value={formatCurrency(billing.totalSpent)} iconColor="bg-rose-500" />
            <KpiCard icon={DollarSign} label="Avg Daily Cost" value={formatCurrency(billing.avgDailyCost)} iconColor="bg-amber-500" />
          </div>

          <Card>
            <CardHeader><CardTitle>Spending Over Time</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={billing.spending}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#9ca3af" tickFormatter={(v) => `₹${v / 100}`} />
                  <Tooltip
                    contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb' }}
                    formatter={(value) => [formatCurrency(value as number), 'Spent']}
                  />
                  <Bar dataKey="amount" name="Spent" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}
