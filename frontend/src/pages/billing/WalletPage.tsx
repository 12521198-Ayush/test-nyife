import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { type ColumnDef } from '@tanstack/react-table';
import toast from 'react-hot-toast';
import {
  Wallet as WalletIcon, TrendingUp, ArrowUpCircle, ArrowDownCircle,
  CreditCard, IndianRupee, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import {
  Button, Card, CardContent, CardHeader, CardTitle, DataTable, Modal, ModalFooter,
  Input, Badge, EmptyState, Select, Spinner, Tabs,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { cn, formatCurrency, formatFullDate } from '@/lib/utils';
import type { Wallet, Transaction, ApiResponse, PaginatedResponse } from '@/types';

const PRESET_AMOUNTS = [500_00, 1000_00, 2000_00, 5000_00]; // in paisa

const TYPE_FILTER_OPTIONS = [
  { value: '', label: 'All Transactions' },
  { value: 'credit', label: 'Credits Only' },
  { value: 'debit', label: 'Debits Only' },
];

export default function WalletPage() {
  const queryClient = useQueryClient();

  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
  const [customAmount, setCustomAmount] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const limit = 15;

  // --- Queries ---
  const { data: walletRes, isLoading: walletLoading } = useQuery({
    queryKey: ['wallet'],
    queryFn: () => api.get<ApiResponse<Wallet>>('/billing/wallet').then((r) => r.data),
  });
  const wallet = walletRes?.data;

  const { data: txRes, isLoading: txLoading } = useQuery({
    queryKey: ['wallet-transactions', page, typeFilter],
    queryFn: () =>
      api.get<PaginatedResponse<Transaction>>('/billing/wallet/transactions', {
        params: { page, limit, type: typeFilter || undefined },
      }).then((r) => r.data),
  });
  const transactions = txRes?.data ?? [];
  const totalPages = txRes?.meta?.totalPages ?? 1;

  const { data: spendingRes } = useQuery({
    queryKey: ['wallet-spending'],
    queryFn: () => api.get<ApiResponse<{ monthTotal: number; dailyAvg: number; sparkline: { date: string; amount: number }[] }>>('/billing/wallet/spending-summary').then((r) => r.data),
  });
  const spending = spendingRes?.data;

  // --- Recharge Mutation ---
  const rechargeMutation = useMutation({
    mutationFn: (amount: number) => api.post('/billing/wallet/recharge', { amount }),
    onSuccess: (res) => {
      const data = res.data?.data;
      if (data?.razorpayOrderId) {
        openRazorpay(data.razorpayOrderId, data.amount);
      } else {
        completeRecharge();
      }
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const verifyMutation = useMutation({
    mutationFn: (payload: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }) =>
      api.post('/billing/wallet/recharge/verify', payload),
    onSuccess: () => completeRecharge(),
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  function completeRecharge() {
    queryClient.invalidateQueries({ queryKey: ['wallet'] });
    queryClient.invalidateQueries({ queryKey: ['wallet-transactions'] });
    queryClient.invalidateQueries({ queryKey: ['wallet-spending'] });
    toast.success('Wallet recharged successfully!');
    closeRechargeModal();
  }

  function openRazorpay(orderId: string, amount: number) {
    const options = {
      key: import.meta.env.VITE_RAZORPAY_KEY_ID,
      amount,
      currency: 'INR',
      order_id: orderId,
      name: 'Nyife',
      description: 'Wallet Recharge',
      handler: (response: any) => {
        verifyMutation.mutate({
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        });
      },
      modal: { ondismiss: () => toast.error('Payment cancelled') },
    };
    const rzp = new (window as any).Razorpay(options);
    rzp.open();
  }

  const rechargeAmount = selectedAmount ?? (customAmount ? Math.round(parseFloat(customAmount) * 100) : 0);

  function handleRecharge() {
    if (rechargeAmount < 100_00) { toast.error('Minimum recharge amount is ₹100'); return; }
    rechargeMutation.mutate(rechargeAmount);
  }

  function closeRechargeModal() {
    setRechargeOpen(false);
    setSelectedAmount(null);
    setCustomAmount('');
  }

  // --- Table Columns ---
  const columns = useMemo<ColumnDef<Transaction, unknown>[]>(() => [
    {
      accessorKey: 'type',
      header: 'Type',
      cell: ({ row }) => {
        const isCredit = row.original.type === 'credit';
        return (
          <div className="flex items-center gap-2">
            {isCredit
              ? <ArrowDownCircle className="h-4 w-4 text-emerald-500" />
              : <ArrowUpCircle className="h-4 w-4 text-red-500" />}
            <span className={cn('text-xs font-medium uppercase', isCredit ? 'text-emerald-700' : 'text-red-700')}>
              {row.original.type}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: 'amount',
      header: 'Amount',
      cell: ({ row }) => {
        const isCredit = row.original.type === 'credit';
        return (
          <span className={cn('font-semibold', isCredit ? 'text-emerald-600' : 'text-red-600')}>
            {isCredit ? '+' : '-'}{formatCurrency(row.original.amount)}
          </span>
        );
      },
    },
    {
      accessorKey: 'balanceAfter',
      header: 'Balance After',
      cell: ({ row }) => <span className="text-gray-700">{formatCurrency(row.original.balanceAfter)}</span>,
    },
    {
      accessorKey: 'remarks',
      header: 'Description',
      cell: ({ row }) => <span className="text-gray-600 max-w-[200px] truncate block">{row.original.remarks}</span>,
    },
    {
      accessorKey: 'referenceId',
      header: 'Reference',
      cell: ({ row }) =>
        row.original.referenceId ? (
          <span className="text-xs font-mono text-gray-400">{row.original.referenceId.slice(0, 12)}...</span>
        ) : <span className="text-gray-300">—</span>,
    },
    {
      accessorKey: 'createdAt',
      header: 'Date',
      cell: ({ row }) => <span className="text-xs text-gray-500">{formatFullDate(row.original.createdAt)}</span>,
    },
  ], []);

  if (walletLoading) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Wallet</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your balance and view transaction history</p>
      </div>

      {/* Top Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Balance Card */}
        <Card className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white border-0">
          <CardContent className="p-6">
            <div className="flex items-center gap-2 mb-1">
              <WalletIcon className="h-5 w-5 opacity-80" />
              <span className="text-sm font-medium opacity-80">Available Balance</span>
            </div>
            <p className="text-4xl font-bold tracking-tight mt-2">{formatCurrency(wallet?.balance ?? 0)}</p>
            <Button
              onClick={() => setRechargeOpen(true)}
              className="mt-5 bg-white/20 hover:bg-white/30 text-white border-0 backdrop-blur-sm"
            >
              <CreditCard className="h-4 w-4 mr-2" /> Recharge
            </Button>
          </CardContent>
        </Card>

        {/* Spending Summary Card */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="h-5 w-5 text-gray-400" />
              <span className="text-sm font-medium text-gray-500">Spending Summary</span>
            </div>
            <div className="grid grid-cols-2 gap-4 mb-3">
              <div>
                <p className="text-xs text-gray-400">This Month</p>
                <p className="text-xl font-bold text-gray-900">{formatCurrency(spending?.monthTotal ?? 0)}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Daily Average</p>
                <p className="text-xl font-bold text-gray-900">{formatCurrency(spending?.dailyAvg ?? 0)}</p>
              </div>
            </div>
            {spending?.sparkline && spending.sparkline.length > 1 && (
              <div className="h-14">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={spending.sparkline}>
                    <defs>
                      <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6366f1" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <Area type="monotone" dataKey="amount" stroke="#6366f1" fill="url(#spendGrad)" strokeWidth={2} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Transaction History */}
      <Card>
        <CardHeader className="pb-0">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle>Transaction History</CardTitle>
            <Select
              value={typeFilter}
              onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
              options={TYPE_FILTER_OPTIONS}
              className="w-44"
            />
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {transactions.length === 0 && !txLoading ? (
            <EmptyState
              icon={IndianRupee}
              title="No transactions yet"
              description="Your wallet transactions will appear here once you start using the platform."
            />
          ) : (
            <>
              <DataTable
                data={transactions}
                columns={columns}
                loading={txLoading}
                pageSize={limit}
                emptyMessage="No transactions found"
              />
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-4 border-t border-gray-100 mt-2">
                  <p className="text-sm text-gray-500">
                    Page {page} of {totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Recharge Modal */}
      <Modal
        open={rechargeOpen}
        onClose={closeRechargeModal}
        title="Recharge Wallet"
        description="Add funds to your wallet"
        size="md"
      >
        <div className="space-y-5">
          {/* Preset Amounts */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Select Amount</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {PRESET_AMOUNTS.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => { setSelectedAmount(amount); setCustomAmount(''); }}
                  className={cn(
                    'rounded-lg border-2 p-3 text-center transition-all',
                    selectedAmount === amount
                      ? 'border-primary-600 bg-primary-50 text-primary-700'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                  )}
                >
                  <span className="text-lg font-bold">{formatCurrency(amount)}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Amount */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Or enter custom amount</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">₹</span>
              <Input
                type="number"
                min={100}
                step={1}
                placeholder="Enter amount"
                className="pl-7"
                value={customAmount}
                onChange={(e) => { setCustomAmount(e.target.value); setSelectedAmount(null); }}
              />
            </div>
          </div>

          {/* Summary */}
          {rechargeAmount > 0 && (
            <div className="bg-gray-50 rounded-lg p-3 flex items-center justify-between">
              <span className="text-sm text-gray-600">Amount to pay</span>
              <span className="text-lg font-bold text-gray-900">{formatCurrency(rechargeAmount)}</span>
            </div>
          )}

          <ModalFooter className="px-0">
            <Button variant="outline" onClick={closeRechargeModal}>Cancel</Button>
            <Button
              onClick={handleRecharge}
              loading={rechargeMutation.isPending || verifyMutation.isPending}
              disabled={rechargeAmount < 100_00}
            >
              <IndianRupee className="h-4 w-4 mr-1" /> Proceed to Payment
            </Button>
          </ModalFooter>
        </div>
      </Modal>
    </div>
  );
}
