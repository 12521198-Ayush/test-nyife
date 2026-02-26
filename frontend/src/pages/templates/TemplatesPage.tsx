import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Plus, FileText, Edit, Copy, Send, Trash2,
  Globe, Tag,
} from 'lucide-react';
import {
  Button, Card, CardContent, Badge, StatusBadge,
  SearchInput, EmptyState, Tabs, Select, Modal,
  ConfirmDialog, PageLoader,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import type { Template, PaginatedResponse, TemplateComponent } from '@/types';

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'approved', label: 'Approved' },
  { id: 'pending', label: 'Pending' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'draft', label: 'Draft' },
];

const CATEGORY_OPTIONS = [
  { label: 'All Categories', value: '' },
  { label: 'Marketing', value: 'MARKETING' },
  { label: 'Utility', value: 'UTILITY' },
  { label: 'Authentication', value: 'AUTHENTICATION' },
];

const CATEGORY_COLORS: Record<string, 'default' | 'info' | 'warning' | 'success'> = {
  MARKETING: 'default',
  UTILITY: 'info',
  AUTHENTICATION: 'warning',
};

function getBodyText(components: TemplateComponent[]): string {
  return components.find((c) => c.type === 'BODY')?.text ?? '';
}

export default function TemplatesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Template | null>(null);

  const statusParam = tab === 'all' ? undefined : tab;

  const { data: templatesRes, isLoading } = useQuery({
    queryKey: ['templates', tab, category, search],
    queryFn: () =>
      api
        .get<PaginatedResponse<Template>>('/templates', {
          params: {
            status: statusParam,
            category: category || undefined,
            search: search || undefined,
          },
        })
        .then((r) => r.data),
  });

  const templates = useMemo(() => templatesRes?.data ?? [], [templatesRes?.data]);
  const total = templatesRes?.meta?.total ?? 0;

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => api.post(`/templates/${id}/duplicate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
      toast.success('Template duplicated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const submitMutation = useMutation({
    mutationFn: (id: string) => api.post(`/templates/${id}/submit`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
      toast.success('Template submitted for review');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/templates/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['templates'] });
      toast.success('Template deleted');
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (isLoading) return <PageLoader />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-900">Message Templates</h1>
          <Badge variant="secondary">{total}</Badge>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => navigate('/templates/create')}>
          Create Template
        </Button>
      </div>

      {/* Tabs */}
      <Tabs tabs={STATUS_TABS} activeTab={tab} onChange={(id) => setTab(id)} />

      {/* Filters */}
      <div className="flex items-center gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search templates..."
          className="w-72"
        />
        <Select
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-44"
        />
      </div>

      {/* Template Grid */}
      {templates.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No templates found"
          description="Create your first message template to start sending structured messages."
          actionLabel="Create Template"
          onAction={() => navigate('/templates/create')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((template) => {
            const body = getBodyText(template.components);
            return (
              <Card
                key={template.id}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => setPreviewTemplate(template)}
              >
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-gray-900 truncate">{template.name}</h3>
                    <StatusBadge status={template.status} />
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline">
                      <Globe className="h-3 w-3 mr-1" />
                      {template.language}
                    </Badge>
                    <Badge variant={CATEGORY_COLORS[template.category] ?? 'secondary'}>
                      <Tag className="h-3 w-3 mr-1" />
                      {template.category}
                    </Badge>
                  </div>

                  {body && (
                    <p className="text-sm text-gray-600 line-clamp-2">{body}</p>
                  )}

                  <div className="text-xs text-gray-400">{formatDate(template.createdAt)}</div>

                  <div
                    className="flex items-center gap-1 pt-2 border-t border-gray-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {template.status === 'draft' && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Edit"
                        onClick={() => navigate(`/templates/${template.id}/edit`)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Duplicate"
                      onClick={() => duplicateMutation.mutate(template.id)}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    {(template.status === 'draft' || template.status === 'rejected') && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Submit for Review"
                        onClick={() => submitMutation.mutate(template.id)}
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Delete"
                      className="text-red-500 hover:text-red-700 ml-auto"
                      onClick={() => setDeleteTarget(template)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      <Modal
        open={!!previewTemplate}
        onClose={() => setPreviewTemplate(null)}
        title={previewTemplate?.name ?? 'Template Preview'}
        size="lg"
      >
        {previewTemplate && <TemplatePreviewContent template={previewTemplate} />}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Template"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}

function TemplatePreviewContent({ template }: { template: Template }) {
  const header = template.components.find((c) => c.type === 'HEADER');
  const body = template.components.find((c) => c.type === 'BODY');
  const footer = template.components.find((c) => c.type === 'FOOTER');
  const buttons = template.components.find((c) => c.type === 'BUTTONS');

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <StatusBadge status={template.status} />
        <Badge variant="outline">{template.language}</Badge>
        <Badge variant={CATEGORY_COLORS[template.category] ?? 'secondary'}>
          {template.category}
        </Badge>
      </div>

      {template.rejectionReason && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
          <strong>Rejection reason:</strong> {template.rejectionReason}
        </div>
      )}

      <div className="rounded-xl bg-gray-50 p-4 space-y-3">
        {header?.text && (
          <p className="font-bold text-gray-900">{header.text}</p>
        )}
        {header?.format && header.format !== 'TEXT' && (
          <div className="h-32 rounded-lg bg-gray-200 flex items-center justify-center text-sm text-gray-500">
            {header.format} placeholder
          </div>
        )}
        {body?.text && (
          <p className="text-sm text-gray-800 whitespace-pre-wrap">{body.text}</p>
        )}
        {footer?.text && (
          <p className="text-xs text-gray-500">{footer.text}</p>
        )}
        {buttons?.buttons && buttons.buttons.length > 0 && (
          <div className="flex flex-col gap-2 pt-2 border-t border-gray-200">
            {buttons.buttons.map((btn, i) => (
              <div
                key={i}
                className="text-center text-sm font-medium text-blue-600 py-2 rounded-lg bg-white border border-gray-200"
              >
                {btn.text}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="text-xs text-gray-400">
        Created {formatDate(template.createdAt)} · Updated {formatDate(template.updatedAt)}
      </div>
    </div>
  );
}
