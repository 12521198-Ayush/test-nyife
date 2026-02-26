import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { type ColumnDef } from '@tanstack/react-table';
import toast from 'react-hot-toast';
import {
  Plus, Key, Copy, Trash2, ExternalLink, AlertTriangle, Check, Shield,
} from 'lucide-react';
import {
  Button, Input, Card, CardContent,
  DataTable, Modal, ModalFooter, Badge, EmptyState, ConfirmDialog,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { formatDate, cn } from '@/lib/utils';
import type { ApiResponse } from '@/types';

interface ApiToken {
  id: string;
  name: string;
  tokenPrefix: string;
  scopes: string[];
  lastUsedAt?: string;
  createdAt: string;
}

const ALL_SCOPES = [
  'contacts:read', 'contacts:write',
  'messages:read', 'messages:write',
  'campaigns:read', 'campaigns:write',
  'templates:read', 'templates:write',
] as const;

const createTokenSchema = z.object({
  name: z.string().min(1, 'Token name is required').max(50),
  scopes: z.array(z.string()).min(1, 'Select at least one scope'),
});
type CreateTokenData = z.infer<typeof createTokenSchema>;

export default function ApiTokensPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<ApiToken | null>(null);
  const [copied, setCopied] = useState(false);

  // --- Queries ---
  const { data: tokensRes, isLoading } = useQuery({
    queryKey: ['api-tokens'],
    queryFn: () => api.get<ApiResponse<ApiToken[]>>('/api-tokens').then((r) => r.data),
  });
  const tokens = tokensRes?.data ?? [];

  // --- Create ---
  const form = useForm<CreateTokenData>({
    resolver: zodResolver(createTokenSchema),
    defaultValues: { name: '', scopes: [] },
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateTokenData) => api.post<ApiResponse<{ token: string }>>('/api-tokens', data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['api-tokens'] });
      setCreatedToken(res.data.data.token);
      form.reset();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // --- Revoke ---
  const revokeMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api-tokens/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['api-tokens'] });
      toast.success('Token revoked');
      setRevokeTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const closeCreateModal = () => {
    setCreateOpen(false);
    setCreatedToken(null);
    setCopied(false);
    form.reset();
  };

  const toggleScope = (scope: string) => {
    const current = form.getValues('scopes');
    const updated = current.includes(scope)
      ? current.filter((s) => s !== scope)
      : [...current, scope];
    form.setValue('scopes', updated, { shouldValidate: true });
  };

  // --- Columns ---
  const columns = useMemo<ColumnDef<ApiToken, unknown>[]>(() => [
    {
      accessorKey: 'name',
      header: 'Name',
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Key className="h-4 w-4 text-gray-400" />
          <span className="font-medium text-gray-900">{row.original.name}</span>
        </div>
      ),
    },
    {
      id: 'token',
      header: 'Token',
      cell: ({ row }) => (
        <code className="text-xs bg-gray-100 px-2 py-1 rounded font-mono text-gray-600">
          {row.original.tokenPrefix}...
        </code>
      ),
    },
    {
      id: 'scopes',
      header: 'Scopes',
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.scopes.map((s) => (
            <Badge key={s} variant="secondary" className="text-[10px]">{s}</Badge>
          ))}
        </div>
      ),
      enableSorting: false,
    },
    {
      accessorKey: 'createdAt',
      header: 'Created',
      cell: ({ row }) => <span className="text-gray-500 text-xs">{formatDate(row.original.createdAt)}</span>,
    },
    {
      id: 'lastUsed',
      header: 'Last Used',
      cell: ({ row }) => (
        <span className="text-gray-500 text-xs">
          {row.original.lastUsedAt ? formatDate(row.original.lastUsedAt) : 'Never'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={(e) => { e.stopPropagation(); setRevokeTarget(row.original); }}
          className="text-red-500 hover:text-red-700 hover:bg-red-50"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      ),
      enableSorting: false,
    },
  ], []);

  const watchedScopes = useWatch({ control: form.control, name: 'scopes' });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">API Tokens</h1>
          <p className="text-sm text-gray-500 mt-1">Manage your API keys for programmatic access</p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
          Create Token
        </Button>
      </div>

      {/* Info Card */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
          <Shield className="h-8 w-8 text-blue-500 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-medium text-blue-900">API Documentation</p>
            <p className="text-xs text-blue-700 mt-0.5">
              Base URL: <code className="bg-blue-100 px-1.5 py-0.5 rounded font-mono">/api/v1</code>
              {' · '}Rate limit: 100 requests/minute
            </p>
          </div>
          <Button variant="outline" size="sm" rightIcon={<ExternalLink className="h-3.5 w-3.5" />}>
            View Docs
          </Button>
        </CardContent>
      </Card>

      {/* Tokens Table */}
      <Card>
        <CardContent className="p-0">
          {tokens.length === 0 && !isLoading ? (
            <EmptyState
              icon={Key}
              title="No API tokens"
              description="Create an API token to access the API programmatically."
              actionLabel="Create Token"
              onAction={() => setCreateOpen(true)}
            />
          ) : (
            <DataTable data={tokens} columns={columns} loading={isLoading} />
          )}
        </CardContent>
      </Card>

      {/* Create Token Modal */}
      <Modal open={createOpen} onClose={closeCreateModal} title={createdToken ? 'Token Created' : 'Create API Token'} size="md">
        {createdToken ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg bg-amber-50 border border-amber-200 p-3">
              <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-amber-800">This token won't be shown again. Copy it now and store it securely.</p>
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-sm bg-gray-100 px-3 py-2.5 rounded-lg font-mono break-all text-gray-800 border">
                {createdToken}
              </code>
              <Button
                variant="outline"
                size="icon"
                onClick={() => copyToClipboard(createdToken)}
              >
                {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
            <ModalFooter className="px-0">
              <Button onClick={closeCreateModal}>Done</Button>
            </ModalFooter>
          </div>
        ) : (
          <form onSubmit={form.handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
            <Input
              label="Token Name"
              placeholder="e.g. Production API Key"
              {...form.register('name')}
              error={form.formState.errors.name?.message}
            />
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-gray-700">Scopes</label>
              {form.formState.errors.scopes?.message && (
                <p className="text-xs text-red-600">{form.formState.errors.scopes.message}</p>
              )}
              <div className="grid grid-cols-2 gap-2">
                {ALL_SCOPES.map((scope) => {
                  const checked = watchedScopes.includes(scope);
                  return (
                    <label
                      key={scope}
                      className={cn(
                        'flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer transition-colors text-sm',
                        checked ? 'border-primary-500 bg-primary-50 text-primary-700' : 'border-gray-200 hover:border-gray-300'
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleScope(scope)}
                        className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                      />
                      <span className="font-mono text-xs">{scope}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <ModalFooter className="px-0">
              <Button variant="outline" type="button" onClick={closeCreateModal}>Cancel</Button>
              <Button type="submit" loading={createMutation.isPending}>Create</Button>
            </ModalFooter>
          </form>
        )}
      </Modal>

      {/* Revoke Confirmation */}
      <ConfirmDialog
        open={!!revokeTarget}
        onClose={() => setRevokeTarget(null)}
        onConfirm={() => revokeTarget && revokeMutation.mutate(revokeTarget.id)}
        title="Revoke Token"
        message={`Are you sure you want to revoke "${revokeTarget?.name}"? Any applications using this token will immediately lose access.`}
        confirmLabel="Revoke"
        loading={revokeMutation.isPending}
        variant="danger"
      />
    </div>
  );
}
