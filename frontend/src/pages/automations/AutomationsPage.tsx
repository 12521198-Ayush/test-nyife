import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  Plus, Bot, Workflow as WorkflowIcon, Trash2, Edit, Zap,
  MessageSquare, Clock, HelpCircle, Hash,
  Activity, Calendar,
} from 'lucide-react';
import {
  Button, Card, CardContent, Badge, Input,
  Select, Textarea, EmptyState, Tabs, Modal,
  ModalFooter, ConfirmDialog, Spinner,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { cn, formatDate } from '@/lib/utils';
import type { AutomationRule, Workflow, ApiResponse, PaginatedResponse } from '@/types';

// --- Constants ---

const MAIN_TABS = [
  { id: 'rules', label: 'Auto Replies', icon: <Bot className="h-4 w-4" /> },
  { id: 'workflows', label: 'Workflows', icon: <WorkflowIcon className="h-4 w-4" /> },
];

const RULE_TYPE_OPTIONS = [
  { label: 'Keyword Reply', value: 'keyword_reply' },
  { label: 'Welcome Message', value: 'welcome_message' },
  { label: 'Away Message', value: 'away_message' },
  { label: 'Fallback', value: 'fallback' },
];

const MATCH_TYPE_OPTIONS = [
  { label: 'Exact Match', value: 'exact' },
  { label: 'Contains', value: 'contains' },
  { label: 'Starts With', value: 'starts_with' },
];

const TRIGGER_TYPE_OPTIONS = [
  { label: 'New Message', value: 'new_message' },
  { label: 'Contact Created', value: 'contact_created' },
  { label: 'Keyword Match', value: 'keyword_match' },
  { label: 'Schedule', value: 'schedule' },
  { label: 'Webhook', value: 'webhook' },
];

const RULE_TYPE_ICON: Record<string, React.ReactNode> = {
  keyword_reply: <MessageSquare className="h-4 w-4" />,
  welcome_message: <Zap className="h-4 w-4" />,
  away_message: <Clock className="h-4 w-4" />,
  fallback: <HelpCircle className="h-4 w-4" />,
};

const RULE_TYPE_COLOR: Record<string, 'default' | 'info' | 'warning' | 'success'> = {
  keyword_reply: 'default',
  welcome_message: 'success',
  away_message: 'warning',
  fallback: 'info',
};

// --- Zod Schemas ---

const ruleSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  type: z.enum(['keyword_reply', 'welcome_message', 'away_message', 'fallback']),
  priority: z.number().int().min(0).max(999),
  keywords: z.string().optional().or(z.literal('')),
  matchType: z.string().optional(),
  scheduleStart: z.string().optional().or(z.literal('')),
  scheduleEnd: z.string().optional().or(z.literal('')),
  responseText: z.string().min(1, 'Response is required').max(4096),
  isActive: z.boolean(),
});

type RuleFormValues = z.infer<typeof ruleSchema>;

const workflowSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  description: z.string().max(500).optional().or(z.literal('')),
  triggerType: z.string().min(1, 'Trigger type is required'),
  isActive: z.boolean(),
});

type WorkflowFormValues = z.infer<typeof workflowSchema>;

export default function AutomationsPage() {
  const [activeTab, setActiveTab] = useState('rules');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Automations</h1>
        <p className="text-sm text-gray-500 mt-1">
          Set up automatic responses and workflows
        </p>
      </div>

      <Tabs tabs={MAIN_TABS} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === 'rules' && <AutoRepliesTab />}
      {activeTab === 'workflows' && <WorkflowsTab />}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  Auto Replies Tab
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function AutoRepliesTab() {
  const queryClient = useQueryClient();
  const [ruleModal, setRuleModal] = useState<{ open: boolean; editing?: AutomationRule }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<AutomationRule | null>(null);

  const { data: rulesRes, isLoading } = useQuery({
    queryKey: ['automation-rules'],
    queryFn: () =>
      api.get<ApiResponse<AutomationRule[]>>('/automations/rules').then((r) => r.data),
  });

  const rules = useMemo(() => rulesRes?.data ?? [], [rulesRes?.data]);

  const toggleMutation = useMutation({
    mutationFn: (rule: AutomationRule) =>
      api.put(`/automations/rules/${rule.id}`, { isActive: !rule.isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automation-rules'] });
      toast.success('Rule updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/automations/rules/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automation-rules'] });
      toast.success('Rule deleted');
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{rules.length} rule{rules.length !== 1 ? 's' : ''}</p>
        <Button
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setRuleModal({ open: true })}
        >
          Add Rule
        </Button>
      </div>

      {rules.length === 0 ? (
        <EmptyState
          icon={Bot}
          title="No auto-reply rules"
          description="Create your first automation rule to auto-respond to messages."
          actionLabel="Add Rule"
          onAction={() => setRuleModal({ open: true })}
        />
      ) : (
        <div className="space-y-3">
          {rules.map((rule) => {
            const triggerDesc = getRuleTriggerDescription(rule);
            const responsePreview =
              typeof rule.responseConfig?.text === 'string'
                ? rule.responseConfig.text
                : '';
            return (
              <Card key={rule.id}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-gray-900">{rule.name}</h3>
                        <Badge variant={RULE_TYPE_COLOR[rule.type] ?? 'secondary'}>
                          {RULE_TYPE_ICON[rule.type]}
                          <span className="ml-1">{rule.type.replace(/_/g, ' ')}</span>
                        </Badge>
                        {rule.isActive ? (
                          <Badge variant="success" dot>Active</Badge>
                        ) : (
                          <Badge variant="secondary" dot>Inactive</Badge>
                        )}
                      </div>

                      {triggerDesc && (
                        <p className="text-sm text-gray-500">{triggerDesc}</p>
                      )}

                      {responsePreview && (
                        <p className="text-sm text-gray-600 line-clamp-1 bg-gray-50 rounded px-2 py-1">
                          {responsePreview}
                        </p>
                      )}

                      <div className="flex items-center gap-4 text-xs text-gray-400">
                        <span className="flex items-center gap-1">
                          <Hash className="h-3 w-3" />
                          Priority: {rule.priority}
                        </span>
                        <span className="flex items-center gap-1">
                          <Activity className="h-3 w-3" />
                          {rule.hitCount} hits
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* Toggle */}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={rule.isActive}
                        onClick={() => toggleMutation.mutate(rule)}
                        className={cn(
                          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors',
                          rule.isActive ? 'bg-primary-600' : 'bg-gray-300'
                        )}
                      >
                        <span
                          className={cn(
                            'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform mt-0.5',
                            rule.isActive ? 'translate-x-5 ml-0.5' : 'translate-x-0.5'
                          )}
                        />
                      </button>

                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Edit"
                        onClick={() => setRuleModal({ open: true, editing: rule })}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Delete"
                        className="text-red-500 hover:text-red-700"
                        onClick={() => setDeleteTarget(rule)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Rule Modal */}
      <RuleFormModal
        open={ruleModal.open}
        editing={ruleModal.editing}
        onClose={() => setRuleModal({ open: false })}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Rule"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}

function getRuleTriggerDescription(rule: AutomationRule): string {
  const tc = rule.triggerConfig as Record<string, unknown>;
  if (rule.type === 'keyword_reply') {
    const keywords = Array.isArray(tc.keywords)
      ? (tc.keywords as string[]).join(', ')
      : String(tc.keywords ?? '');
    const matchType = String(tc.matchType ?? 'contains');
    return keywords ? `Keywords: ${keywords} (${matchType})` : 'No keywords configured';
  }
  if (rule.type === 'welcome_message') return 'Triggers when a new contact messages for the first time';
  if (rule.type === 'away_message') {
    const start = tc.scheduleStart ? String(tc.scheduleStart) : '';
    const end = tc.scheduleEnd ? String(tc.scheduleEnd) : '';
    return start && end ? `Active ${start} – ${end}` : 'Triggers outside business hours';
  }
  if (rule.type === 'fallback') return 'Triggers when no other rule matches';
  return '';
}

// --- Rule Form Modal ---

function RuleFormModal({
  open,
  editing,
  onClose,
}: {
  open: boolean;
  editing?: AutomationRule;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();

  const isEdit = !!editing;

  const defaults: RuleFormValues = editing
    ? {
        name: editing.name,
        type: editing.type,
        priority: editing.priority,
        keywords: Array.isArray(editing.triggerConfig?.keywords)
          ? (editing.triggerConfig.keywords as string[]).join(', ')
          : '',
        matchType: String(editing.triggerConfig?.matchType ?? 'contains'),
        scheduleStart: String(editing.triggerConfig?.scheduleStart ?? ''),
        scheduleEnd: String(editing.triggerConfig?.scheduleEnd ?? ''),
        responseText:
          typeof editing.responseConfig?.text === 'string'
            ? editing.responseConfig.text
            : '',
        isActive: editing.isActive,
      }
    : {
        name: '',
        type: 'keyword_reply',
        priority: 0,
        keywords: '',
        matchType: 'contains',
        scheduleStart: '',
        scheduleEnd: '',
        responseText: '',
        isActive: true,
      };

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<RuleFormValues>({
    resolver: zodResolver(ruleSchema),
    defaultValues: defaults,
  });

  // Reset form when modal opens with different data
  const ruleType = watch('type');

  function buildPayload(data: RuleFormValues) {
    const triggerConfig: Record<string, unknown> = {};
    if (data.type === 'keyword_reply') {
      triggerConfig.keywords = data.keywords
        ? data.keywords.split(',').map((k) => k.trim()).filter(Boolean)
        : [];
      triggerConfig.matchType = data.matchType;
    }
    if (data.type === 'away_message') {
      triggerConfig.scheduleStart = data.scheduleStart;
      triggerConfig.scheduleEnd = data.scheduleEnd;
    }

    return {
      name: data.name,
      type: data.type,
      priority: data.priority,
      triggerConfig,
      responseConfig: { text: data.responseText },
      isActive: data.isActive,
    };
  }

  const saveMutation = useMutation({
    mutationFn: (data: RuleFormValues) => {
      const payload = buildPayload(data);
      return isEdit
        ? api.put(`/automations/rules/${editing!.id}`, payload)
        : api.post('/automations/rules', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automation-rules'] });
      toast.success(isEdit ? 'Rule updated' : 'Rule created');
      reset();
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const onSubmit = handleSubmit((data) => saveMutation.mutate(data));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Rule' : 'Create Rule'}
      size="lg"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Rule Name"
            placeholder="e.g. Price inquiry reply"
            error={errors.name?.message}
            {...register('name')}
          />
          <Controller
            name="type"
            control={control}
            render={({ field }) => (
              <Select
                label="Type"
                options={RULE_TYPE_OPTIONS}
                error={errors.type?.message}
                {...field}
              />
            )}
          />
        </div>

        <Input
          label="Priority"
          type="number"
          placeholder="0"
          error={errors.priority?.message}
          helperText="Lower number = higher priority"
          {...register('priority', { valueAsNumber: true })}
        />

        {/* Trigger Config */}
        {ruleType === 'keyword_reply' && (
          <div className="space-y-4 rounded-lg border border-gray-200 p-4">
            <p className="text-sm font-medium text-gray-700">Trigger Configuration</p>
            <Input
              label="Keywords"
              placeholder="price, cost, how much"
              helperText="Comma-separated keywords"
              error={errors.keywords?.message}
              {...register('keywords')}
            />
            <Controller
              name="matchType"
              control={control}
              render={({ field }) => (
                <Select
                  label="Match Type"
                  options={MATCH_TYPE_OPTIONS}
                  {...field}
                />
              )}
            />
          </div>
        )}

        {ruleType === 'away_message' && (
          <div className="space-y-4 rounded-lg border border-gray-200 p-4">
            <p className="text-sm font-medium text-gray-700">Schedule</p>
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Start Time"
                type="time"
                {...register('scheduleStart')}
              />
              <Input
                label="End Time"
                type="time"
                {...register('scheduleEnd')}
              />
            </div>
          </div>
        )}

        {/* Response */}
        <Textarea
          label="Response Text"
          placeholder="Hi {{name}}, thanks for reaching out! ..."
          rows={4}
          error={errors.responseText?.message}
          {...register('responseText')}
        />

        {/* Active Toggle */}
        <div className="flex items-center justify-between rounded-lg border border-gray-200 p-3">
          <div>
            <p className="text-sm font-medium text-gray-700">Active</p>
            <p className="text-xs text-gray-500">Enable this rule immediately</p>
          </div>
          <Controller
            name="isActive"
            control={control}
            render={({ field }) => (
              <button
                type="button"
                role="switch"
                aria-checked={field.value}
                onClick={() => field.onChange(!field.value)}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors',
                  field.value ? 'bg-primary-600' : 'bg-gray-300'
                )}
              >
                <span
                  className={cn(
                    'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform mt-0.5',
                    field.value ? 'translate-x-5 ml-0.5' : 'translate-x-0.5'
                  )}
                />
              </button>
            )}
          />
        </div>

        <ModalFooter className="px-0">
          <Button variant="outline" type="button" onClick={onClose} disabled={saveMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={saveMutation.isPending}>
            {isEdit ? 'Update Rule' : 'Create Rule'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  Workflows Tab
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function WorkflowsTab() {
  const queryClient = useQueryClient();
  const [workflowModal, setWorkflowModal] = useState<{ open: boolean; editing?: Workflow }>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<Workflow | null>(null);

  const { data: workflowsRes, isLoading } = useQuery({
    queryKey: ['automation-workflows'],
    queryFn: () =>
      api.get<PaginatedResponse<Workflow>>('/automations/workflows').then((r) => r.data),
  });

  const workflows = useMemo(() => workflowsRes?.data ?? [], [workflowsRes?.data]);

  const toggleMutation = useMutation({
    mutationFn: (wf: Workflow) =>
      api.put(`/automations/workflows/${wf.id}`, { isActive: !wf.isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automation-workflows'] });
      toast.success('Workflow updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/automations/workflows/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automation-workflows'] });
      toast.success('Workflow deleted');
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{workflows.length} workflow{workflows.length !== 1 ? 's' : ''}</p>
        <Button
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setWorkflowModal({ open: true })}
        >
          Create Workflow
        </Button>
      </div>

      {workflows.length === 0 ? (
        <EmptyState
          icon={WorkflowIcon}
          title="No workflows yet"
          description="Create your first workflow to automate complex message sequences."
          actionLabel="Create Workflow"
          onAction={() => setWorkflowModal({ open: true })}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {workflows.map((wf) => (
            <Card key={wf.id}>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <h3 className="font-semibold text-gray-900 truncate">{wf.name}</h3>
                    {wf.description && (
                      <p className="text-sm text-gray-500 line-clamp-2">{wf.description}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={wf.isActive}
                    onClick={() => toggleMutation.mutate(wf)}
                    className={cn(
                      'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors',
                      wf.isActive ? 'bg-primary-600' : 'bg-gray-300'
                    )}
                  >
                    <span
                      className={cn(
                        'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform mt-0.5',
                        wf.isActive ? 'translate-x-5 ml-0.5' : 'translate-x-0.5'
                      )}
                    />
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="info">
                    <Zap className="h-3 w-3 mr-1" />
                    {wf.triggerType.replace(/_/g, ' ')}
                  </Badge>
                  {wf.isActive ? (
                    <Badge variant="success" dot>Active</Badge>
                  ) : (
                    <Badge variant="secondary" dot>Inactive</Badge>
                  )}
                </div>

                <div className="flex items-center gap-4 text-xs text-gray-400">
                  <span className="flex items-center gap-1">
                    <Activity className="h-3 w-3" />
                    {wf.totalExecutions} executions
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {formatDate(wf.createdAt)}
                  </span>
                </div>

                <div
                  className="flex items-center gap-1 pt-2 border-t border-gray-100"
                >
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title="Edit"
                    onClick={() => setWorkflowModal({ open: true, editing: wf })}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title="Delete"
                    className="text-red-500 hover:text-red-700 ml-auto"
                    onClick={() => setDeleteTarget(wf)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Workflow Modal */}
      <WorkflowFormModal
        open={workflowModal.open}
        editing={workflowModal.editing}
        onClose={() => setWorkflowModal({ open: false })}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Workflow"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This will stop all future executions.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}

// --- Workflow Form Modal ---

function WorkflowFormModal({
  open,
  editing,
  onClose,
}: {
  open: boolean;
  editing?: Workflow;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const isEdit = !!editing;

  const defaults: WorkflowFormValues = editing
    ? {
        name: editing.name,
        description: editing.description ?? '',
        triggerType: editing.triggerType,
        isActive: editing.isActive,
      }
    : {
        name: '',
        description: '',
        triggerType: 'new_message',
        isActive: true,
      };

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<WorkflowFormValues>({
    resolver: zodResolver(workflowSchema),
    defaultValues: defaults,
  });

  const saveMutation = useMutation({
    mutationFn: (data: WorkflowFormValues) => {
      const payload = {
        name: data.name,
        description: data.description || undefined,
        triggerType: data.triggerType,
        triggerConfig: {},
        isActive: data.isActive,
      };
      return isEdit
        ? api.put(`/automations/workflows/${editing!.id}`, payload)
        : api.post('/automations/workflows', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['automation-workflows'] });
      toast.success(isEdit ? 'Workflow updated' : 'Workflow created');
      reset();
      onClose();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const onSubmit = handleSubmit((data) => saveMutation.mutate(data));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Workflow' : 'Create Workflow'}
      size="md"
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <Input
          label="Workflow Name"
          placeholder="e.g. Onboarding sequence"
          error={errors.name?.message}
          {...register('name')}
        />

        <Textarea
          label="Description"
          placeholder="What does this workflow do?"
          rows={3}
          error={errors.description?.message}
          {...register('description')}
        />

        <Controller
          name="triggerType"
          control={control}
          render={({ field }) => (
            <Select
              label="Trigger Type"
              options={TRIGGER_TYPE_OPTIONS}
              error={errors.triggerType?.message}
              {...field}
            />
          )}
        />

        {/* Active Toggle */}
        <div className="flex items-center justify-between rounded-lg border border-gray-200 p-3">
          <div>
            <p className="text-sm font-medium text-gray-700">Active</p>
            <p className="text-xs text-gray-500">Enable this workflow immediately</p>
          </div>
          <Controller
            name="isActive"
            control={control}
            render={({ field }) => (
              <button
                type="button"
                role="switch"
                aria-checked={field.value}
                onClick={() => field.onChange(!field.value)}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors',
                  field.value ? 'bg-primary-600' : 'bg-gray-300'
                )}
              >
                <span
                  className={cn(
                    'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform mt-0.5',
                    field.value ? 'translate-x-5 ml-0.5' : 'translate-x-0.5'
                  )}
                />
              </button>
            )}
          />
        </div>

        <ModalFooter className="px-0">
          <Button variant="outline" type="button" onClick={onClose} disabled={saveMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={saveMutation.isPending}>
            {isEdit ? 'Update Workflow' : 'Create Workflow'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
