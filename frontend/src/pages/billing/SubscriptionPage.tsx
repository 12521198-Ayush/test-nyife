import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Crown, Check, X, ArrowRight, AlertTriangle,
  Users, MessageSquare, Megaphone, Smartphone, FileText, Calendar,
} from 'lucide-react';
import {
  Button, Card, CardContent, CardHeader, CardTitle, CardFooter,
  Badge, StatusBadge, Modal, ModalFooter, EmptyState, Spinner,
  ConfirmDialog,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { cn, formatCurrency, formatFullDate } from '@/lib/utils';
import type { Plan, Subscription, ApiResponse } from '@/types';

// --- Usage data type ---
interface UsageData {
  contactsUsed: number;
  messagesUsed: number;
  teamMembersUsed: number;
}

export default function SubscriptionPage() {
  const queryClient = useQueryClient();

  const [upgradeTarget, setUpgradeTarget] = useState<Plan | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);

  // --- Queries ---
  const { data: subRes, isLoading: subLoading } = useQuery({
    queryKey: ['subscription'],
    queryFn: () => api.get<ApiResponse<Subscription & { usage?: UsageData }>>('/billing/subscription').then((r) => r.data),
  });
  const subscription = subRes?.data;
  const usage = (subRes?.data as any)?.usage as UsageData | undefined;

  const { data: plansRes, isLoading: plansLoading } = useQuery({
    queryKey: ['plans'],
    queryFn: () => api.get<ApiResponse<Plan[]>>('/billing/plans').then((r) => r.data),
  });
  const plans = plansRes?.data ?? [];

  // --- Mutations ---
  const subscribeMutation = useMutation({
    mutationFn: (planId: string) => api.post('/billing/subscribe', { planId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      toast.success('Subscription updated successfully!');
      setUpgradeTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const cancelMutation = useMutation({
    mutationFn: () => api.post('/billing/subscription/cancel'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
      toast.success('Subscription cancelled');
      setCancelOpen(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // --- Helpers ---
  const currentPlan = subscription?.plan;
  const daysRemaining = subscription?.endDate
    ? Math.max(0, Math.ceil((new Date(subscription.endDate).getTime() - Date.now()) / 86_400_000))
    : 0;

  const isCurrentPlan = (planId: string) => subscription?.planId === planId && subscription.status === 'active';
  const isUpgrade = (plan: Plan) => currentPlan && plan.price > currentPlan.price;

  const popularPlanIdx = useMemo(() => {
    if (plans.length <= 1) return -1;
    return plans.length >= 3 ? 1 : plans.length - 1;
  }, [plans]);

  if (subLoading || plansLoading) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Subscription</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your plan and billing</p>
      </div>

      {/* Current Plan Card */}
      {subscription && currentPlan && subscription.status !== 'cancelled' ? (
        <Card className="border-primary-200 bg-gradient-to-r from-primary-50/50 to-white">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <Crown className="h-6 w-6 text-primary-600" />
                  <h2 className="text-xl font-bold text-gray-900">{currentPlan.name}</h2>
                  <Badge variant="default">{currentPlan.billingCycle}</Badge>
                  <StatusBadge status={subscription.status} />
                </div>
                <div className="flex items-center gap-4 text-sm text-gray-500">
                  <span>Started {formatFullDate(subscription.startDate)}</span>
                  <span>·</span>
                  <span>Ends {formatFullDate(subscription.endDate)}</span>
                  <span>·</span>
                  <span className="font-medium text-primary-600">{daysRemaining} days remaining</span>
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => document.getElementById('plans-grid')?.scrollIntoView({ behavior: 'smooth' })}>
                  Change Plan
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setCancelOpen(true)}
                  className="text-red-600 hover:text-red-700 hover:border-red-300"
                >
                  Cancel
                </Button>
              </div>
            </div>

            {/* Usage Progress Bars */}
            {usage && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
                <UsageBar
                  icon={Users}
                  label="Contacts"
                  used={usage.contactsUsed}
                  max={currentPlan.maxContacts}
                />
                <UsageBar
                  icon={MessageSquare}
                  label="Messages / mo"
                  used={usage.messagesUsed}
                  max={currentPlan.maxMessagesPerMonth}
                />
                <UsageBar
                  icon={Users}
                  label="Team Members"
                  used={usage.teamMembersUsed}
                  max={currentPlan.maxTeamMembers}
                />
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-gray-50 border-dashed">
          <CardContent className="p-6 text-center">
            <Crown className="h-10 w-10 text-gray-300 mx-auto mb-3" />
            <h3 className="font-semibold text-gray-700 mb-1">No Active Subscription</h3>
            <p className="text-sm text-gray-500">Choose a plan below to get started</p>
          </CardContent>
        </Card>
      )}

      {/* Plans Grid */}
      <div id="plans-grid">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Available Plans</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {plans.filter((p) => p.isActive).map((plan, idx) => {
            const isCurrent = isCurrentPlan(plan.id);
            const isPopular = idx === popularPlanIdx;

            return (
              <Card
                key={plan.id}
                className={cn(
                  'relative flex flex-col transition-shadow',
                  isPopular && 'border-primary-400 shadow-lg shadow-primary-100',
                  isCurrent && 'ring-2 ring-primary-500'
                )}
              >
                {isPopular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge variant="default" className="px-3 py-1">Most Popular</Badge>
                  </div>
                )}

                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                  <div className="mt-2">
                    <span className="text-3xl font-bold text-gray-900">{formatCurrency(plan.price)}</span>
                    <span className="text-sm text-gray-500 ml-1">/ {plan.billingCycle}</span>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 pt-2">
                  <ul className="space-y-2.5">
                    <FeatureRow icon={Users} label={`${plan.maxContacts.toLocaleString()} contacts`} available />
                    <FeatureRow icon={FileText} label={`${plan.maxTemplates} templates`} available />
                    <FeatureRow icon={Megaphone} label={`${plan.maxCampaignsPerMonth} campaigns/mo`} available />
                    <FeatureRow icon={MessageSquare} label={`${plan.maxMessagesPerMonth.toLocaleString()} messages/mo`} available />
                    <FeatureRow icon={Users} label={`${plan.maxTeamMembers} team members`} available />
                    <FeatureRow icon={Smartphone} label={`${plan.maxWhatsappNumbers} WhatsApp numbers`} available />
                  </ul>
                </CardContent>

                <CardFooter className="pt-0">
                  {isCurrent ? (
                    <Button variant="outline" className="w-full" disabled>
                      <Check className="h-4 w-4 mr-2" /> Current Plan
                    </Button>
                  ) : (
                    <Button
                      variant={isPopular ? 'default' : 'outline'}
                      className="w-full"
                      onClick={() => setUpgradeTarget(plan)}
                    >
                      {currentPlan && subscription?.status === 'active'
                        ? isUpgrade(plan) ? 'Upgrade' : 'Downgrade'
                        : 'Subscribe'}
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Upgrade / Downgrade Modal */}
      <Modal
        open={!!upgradeTarget}
        onClose={() => !subscribeMutation.isPending && setUpgradeTarget(null)}
        title={currentPlan && subscription?.status === 'active'
          ? (upgradeTarget && isUpgrade(upgradeTarget) ? 'Upgrade Plan' : 'Downgrade Plan')
          : 'Subscribe to Plan'}
        size="md"
      >
        {upgradeTarget && (
          <div className="space-y-5">
            {/* Comparison */}
            {currentPlan && subscription?.status === 'active' && (
              <div className="flex items-center gap-4">
                <div className="flex-1 rounded-lg border border-gray-200 p-4 text-center">
                  <p className="text-xs text-gray-500 mb-1">Current</p>
                  <p className="font-semibold text-gray-900">{currentPlan.name}</p>
                  <p className="text-sm text-gray-500">{formatCurrency(currentPlan.price)}/{currentPlan.billingCycle}</p>
                </div>
                <ArrowRight className="h-5 w-5 text-gray-400 flex-shrink-0" />
                <div className="flex-1 rounded-lg border-2 border-primary-500 bg-primary-50 p-4 text-center">
                  <p className="text-xs text-primary-600 mb-1">New Plan</p>
                  <p className="font-semibold text-gray-900">{upgradeTarget.name}</p>
                  <p className="text-sm text-primary-600">{formatCurrency(upgradeTarget.price)}/{upgradeTarget.billingCycle}</p>
                </div>
              </div>
            )}

            {/* Price Difference */}
            {currentPlan && subscription?.status === 'active' && (
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-sm text-gray-600">
                  Price difference:{' '}
                  <span className={cn('font-semibold', isUpgrade(upgradeTarget) ? 'text-primary-600' : 'text-emerald-600')}>
                    {isUpgrade(upgradeTarget) ? '+' : '-'}
                    {formatCurrency(Math.abs(upgradeTarget.price - currentPlan.price))}
                    /{upgradeTarget.billingCycle}
                  </span>
                </p>
              </div>
            )}

            {/* Plan Features Summary */}
            {!currentPlan && (
              <div className="rounded-lg border border-primary-200 bg-primary-50 p-4">
                <p className="font-semibold text-gray-900 mb-2">{upgradeTarget.name}</p>
                <p className="text-2xl font-bold text-primary-700">{formatCurrency(upgradeTarget.price)}<span className="text-sm font-normal text-gray-500">/{upgradeTarget.billingCycle}</span></p>
              </div>
            )}

            <ModalFooter className="px-0">
              <Button variant="outline" onClick={() => setUpgradeTarget(null)} disabled={subscribeMutation.isPending}>
                Cancel
              </Button>
              <Button onClick={() => subscribeMutation.mutate(upgradeTarget.id)} loading={subscribeMutation.isPending}>
                Confirm {currentPlan && subscription?.status === 'active' ? (isUpgrade(upgradeTarget) ? 'Upgrade' : 'Downgrade') : 'Subscription'}
              </Button>
            </ModalFooter>
          </div>
        )}
      </Modal>

      {/* Cancel Confirmation */}
      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={() => cancelMutation.mutate()}
        title="Cancel Subscription"
        message="Are you sure you want to cancel your subscription? You'll lose access to premium features at the end of your current billing period. This action cannot be undone."
        confirmLabel="Cancel Subscription"
        loading={cancelMutation.isPending}
        variant="danger"
      />
    </div>
  );
}

// --- Helper Components ---

function UsageBar({ icon: Icon, label, used, max }: { icon: React.ElementType; label: string; used: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
  const isHigh = pct >= 80;

  return (
    <div className="bg-white rounded-lg border border-gray-100 p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <Icon className="h-3.5 w-3.5 text-gray-400" />
          <span className="text-xs font-medium text-gray-500">{label}</span>
        </div>
        <span className="text-xs text-gray-500">
          {used.toLocaleString()} / {max.toLocaleString()}
        </span>
      </div>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={cn(
            'h-full rounded-full transition-all',
            isHigh ? 'bg-amber-500' : 'bg-primary-500'
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      {isHigh && (
        <p className="text-xs text-amber-600 mt-1 flex items-center gap-1">
          <AlertTriangle className="h-3 w-3" /> {pct}% used
        </p>
      )}
    </div>
  );
}

function FeatureRow({ icon: Icon, label, available }: { icon: React.ElementType; label: string; available: boolean }) {
  return (
    <li className="flex items-center gap-2.5">
      {available ? (
        <Check className="h-4 w-4 text-emerald-500 flex-shrink-0" />
      ) : (
        <X className="h-4 w-4 text-gray-300 flex-shrink-0" />
      )}
      <span className={cn('text-sm', available ? 'text-gray-700' : 'text-gray-400')}>{label}</span>
    </li>
  );
}
