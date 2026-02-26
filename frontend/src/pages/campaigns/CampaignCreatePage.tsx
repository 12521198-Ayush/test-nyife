import { useState, useMemo, useCallback } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import {
  ArrowLeft, ArrowRight, Check, Rocket, Clock,
  Users, Tag, UserCheck, Globe, X,
} from 'lucide-react';
import {
  Button, Input, Card, CardContent,
  Select, SearchInput, Badge, Spinner,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type {
  WhatsAppAccount, Template,
  Contact, Group, Tag as TagType, ApiResponse, PaginatedResponse,
} from '@/types';

/* ------------------------------------------------------------------ */
/*  Schema                                                             */
/* ------------------------------------------------------------------ */

const campaignSchema = z.object({
  name: z.string().min(1, 'Campaign name is required'),
  whatsappAccountId: z.string().min(1, 'Select a WhatsApp account'),
  scheduleType: z.enum(['now', 'later']),
  scheduledAt: z.string().optional(),
  templateId: z.string().min(1, 'Select a template'),
  variableMapping: z.record(z.string(), z.string()).optional(),
  recipientSource: z.enum(['all', 'groups', 'tags', 'contacts']),
  groupIds: z.array(z.string()).optional(),
  tagIds: z.array(z.string()).optional(),
  contactIds: z.array(z.string()).optional(),
}).refine(
  (d) => d.scheduleType === 'now' || (d.scheduleType === 'later' && d.scheduledAt),
  { message: 'Schedule date is required', path: ['scheduledAt'] },
);

type CampaignFormData = z.infer<typeof campaignSchema>;

const STEPS = ['Setup', 'Template', 'Recipients', 'Review'] as const;

const CONTACT_FIELD_OPTIONS = [
  { label: 'First Name', value: 'firstName' },
  { label: 'Last Name', value: 'lastName' },
  { label: 'Phone Number', value: 'phoneNumber' },
  { label: 'Email', value: 'email' },
  { label: 'Custom Value', value: '__custom__' },
];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function CampaignCreatePage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [templateSearch, setTemplateSearch] = useState('');
  const [contactSearch, setContactSearch] = useState('');
  const [customValues, setCustomValues] = useState<Record<string, string>>({});

  const form = useForm<CampaignFormData>({
    resolver: zodResolver(campaignSchema),
    defaultValues: {
      name: '',
      whatsappAccountId: '',
      scheduleType: 'now',
      scheduledAt: '',
      templateId: '',
      variableMapping: {},
      recipientSource: 'all',
      groupIds: [],
      tagIds: [],
      contactIds: [],
    },
  });

  const { control, register, formState: { errors }, trigger, setValue, getValues } = form;
  const watchedTemplateId = useWatch({ control, name: 'templateId' });
  const watchedScheduleType = useWatch({ control, name: 'scheduleType' });
  const watchedRecipientSource = useWatch({ control, name: 'recipientSource' });
  const watchedAccountId = useWatch({ control, name: 'whatsappAccountId' });
  const rawGroupIds = useWatch({ control, name: 'groupIds' });
  const rawTagIds = useWatch({ control, name: 'tagIds' });
  const rawContactIds = useWatch({ control, name: 'contactIds' });
  const watchedGroupIds = useMemo(() => rawGroupIds ?? [], [rawGroupIds]);
  const watchedTagIds = useMemo(() => rawTagIds ?? [], [rawTagIds]);
  const watchedContactIds = useMemo(() => rawContactIds ?? [], [rawContactIds]);

  /* --- Queries --- */
  const { data: accountsRes } = useQuery({
    queryKey: ['whatsapp-accounts'],
    queryFn: () => api.get<ApiResponse<WhatsAppAccount[]>>('/whatsapp-accounts').then((r) => r.data),
  });

  const { data: templatesRes, isLoading: templatesLoading } = useQuery({
    queryKey: ['templates', 'approved'],
    queryFn: () =>
      api.get<ApiResponse<Template[]>>('/templates', { params: { status: 'approved' } }).then((r) => r.data),
  });

  const { data: groupsRes } = useQuery({
    queryKey: ['groups'],
    queryFn: () => api.get<ApiResponse<Group[]>>('/groups').then((r) => r.data),
  });

  const { data: tagsRes } = useQuery({
    queryKey: ['tags'],
    queryFn: () => api.get<{ data: TagType[] }>('/tags').then((r) => r.data),
  });

  const { data: contactsRes } = useQuery({
    queryKey: ['contacts', 'all', contactSearch],
    queryFn: () =>
      api.get<PaginatedResponse<Contact>>('/contacts', { params: { limit: 50, search: contactSearch || undefined } }).then((r) => r.data),
    enabled: watchedRecipientSource === 'contacts',
  });

  const accounts = accountsRes?.data ?? [];
  const templates = useMemo(() => templatesRes?.data ?? [], [templatesRes?.data]);
  const groups = useMemo(() => groupsRes?.data ?? [], [groupsRes?.data]);
  const tags = tagsRes?.data ?? [];
  const contacts = contactsRes?.data ?? [];

  const filteredTemplates = useMemo(
    () =>
      templates.filter(
        (t) =>
          t.name.toLowerCase().includes(templateSearch.toLowerCase()) &&
          (!watchedAccountId || t.whatsappAccountId === watchedAccountId),
      ),
    [templates, templateSearch, watchedAccountId],
  );

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === watchedTemplateId),
    [templates, watchedTemplateId],
  );

  /* --- Template variable extraction --- */
  const templateVariables = useMemo(() => {
    if (!selectedTemplate) return [];
    const bodyComp = selectedTemplate.components.find((c) => c.type === 'BODY');
    if (!bodyComp?.text) return [];
    const matches = bodyComp.text.match(/\{\{(\d+)\}\}/g) || [];
    return [...new Set(matches)];
  }, [selectedTemplate]);

  /* --- Estimated recipients --- */
  const estimatedRecipients = useMemo(() => {
    if (watchedRecipientSource === 'all') return 'All contacts';
    if (watchedRecipientSource === 'groups') {
      const selected = groups.filter((g) => watchedGroupIds.includes(g.id));
      const count = selected.reduce((sum, g) => sum + (g.memberCount ?? 0), 0);
      return `~${count} contacts from ${selected.length} group(s)`;
    }
    if (watchedRecipientSource === 'tags') return `${watchedTagIds.length} tag(s) selected`;
    if (watchedRecipientSource === 'contacts') return `${watchedContactIds.length} contact(s) selected`;
    return '0';
  }, [watchedRecipientSource, watchedGroupIds, watchedTagIds, watchedContactIds, groups]);

  /* --- Step navigation --- */
  const canProceed = useCallback(async () => {
    if (step === 0) return trigger(['name', 'whatsappAccountId', 'scheduleType', 'scheduledAt']);
    if (step === 1) return trigger(['templateId']);
    if (step === 2) return trigger(['recipientSource']);
    return true;
  }, [step, trigger]);

  const nextStep = async () => {
    const valid = await canProceed();
    if (valid) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const prevStep = () => setStep((s) => Math.max(s - 1, 0));

  /* --- Mutations --- */
  const createMutation = useMutation({
    mutationFn: async (data: CampaignFormData) => {
      const payload = {
        name: data.name,
        whatsappAccountId: data.whatsappAccountId,
        templateId: data.templateId,
        variableMapping: data.variableMapping,
        recipientSource: data.recipientSource,
        recipientFilter: {
          groupIds: data.groupIds,
          tagIds: data.tagIds,
          contactIds: data.contactIds,
        },
        scheduledAt: data.scheduleType === 'later' ? data.scheduledAt : undefined,
      };
      const res = await api.post<ApiResponse<{ id: string }>>('/campaigns', payload);
      const campaignId = res.data.data.id;
      if (data.scheduleType === 'now') {
        await api.post(`/campaigns/${campaignId}/start`);
      }
      return campaignId;
    },
    onSuccess: (id) => {
      toast.success(
        watchedScheduleType === 'now' ? 'Campaign launched!' : 'Campaign scheduled!',
      );
      navigate(`/campaigns/${id}`);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const onSubmit = form.handleSubmit((data) => {
    // Merge custom values into variableMapping
    const mapping = { ...data.variableMapping };
    for (const [key, val] of Object.entries(mapping)) {
      if (val === '__custom__') mapping[key] = customValues[key] || '';
    }
    createMutation.mutate({ ...data, variableMapping: mapping });
  });

  /* --- Toggle helper for multi-select --- */
  const toggleArrayValue = (field: 'groupIds' | 'tagIds' | 'contactIds', id: string) => {
    const current = getValues(field) ?? [];
    const next = current.includes(id) ? current.filter((v) => v !== id) : [...current, id];
    setValue(field, next, { shouldValidate: true });
  };

  /* ================================================================ */
  /*  RENDER                                                           */
  /* ================================================================ */

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon-sm" onClick={() => navigate('/campaigns')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-2xl font-bold text-gray-900">New Campaign</h1>
      </div>

      {/* Stepper */}
      <nav className="flex items-center justify-between">
        {STEPS.map((label, i) => {
          const isActive = i === step;
          const isDone = i < step;
          return (
            <div key={label} className="flex flex-1 items-center">
              <div className="flex flex-col items-center gap-1 flex-1">
                <div
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold transition-colors',
                    isDone && 'bg-emerald-500 text-white',
                    isActive && 'bg-primary-600 text-white',
                    !isDone && !isActive && 'bg-gray-200 text-gray-500',
                  )}
                >
                  {isDone ? <Check className="h-4 w-4" /> : i + 1}
                </div>
                <span className={cn('text-xs font-medium', isActive ? 'text-primary-600' : 'text-gray-500')}>
                  {label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div className={cn('h-0.5 flex-1 -mt-4', isDone ? 'bg-emerald-500' : 'bg-gray-200')} />
              )}
            </div>
          );
        })}
      </nav>

      {/* Step content */}
      <Card>
        <CardContent className="p-6 space-y-5">
          {/* ---- STEP 1: Setup ---- */}
          {step === 0 && (
            <>
              <Input
                label="Campaign Name"
                placeholder="e.g. Diwali Sale Blast"
                error={errors.name?.message}
                {...register('name')}
              />

              <Controller
                control={control}
                name="whatsappAccountId"
                render={({ field }) => (
                  <Select
                    label="WhatsApp Account"
                    placeholder="Select account"
                    options={accounts.map((a) => ({
                      label: `${a.displayName} (${a.phoneNumber})`,
                      value: a.id,
                    }))}
                    error={errors.whatsappAccountId?.message}
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />

              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">Schedule</label>
                <div className="flex gap-3">
                  {(['now', 'later'] as const).map((v) => (
                    <label
                      key={v}
                      className={cn(
                        'flex items-center gap-2 rounded-lg border px-4 py-3 cursor-pointer transition-colors flex-1',
                        watchedScheduleType === v
                          ? 'border-primary-500 bg-primary-50'
                          : 'border-gray-200 hover:border-gray-300',
                      )}
                    >
                      <input
                        type="radio"
                        className="text-primary-600 focus:ring-primary-500"
                        value={v}
                        {...register('scheduleType')}
                      />
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {v === 'now' ? 'Send Now' : 'Schedule for Later'}
                        </p>
                        <p className="text-xs text-gray-500">
                          {v === 'now' ? 'Launch immediately after review' : 'Pick a date and time'}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {watchedScheduleType === 'later' && (
                <Input
                  type="datetime-local"
                  label="Scheduled Date & Time"
                  error={errors.scheduledAt?.message}
                  min={format(new Date(), "yyyy-MM-dd'T'HH:mm")}
                  {...register('scheduledAt')}
                />
              )}
            </>
          )}

          {/* ---- STEP 2: Template ---- */}
          {step === 1 && (
            <>
              <SearchInput
                value={templateSearch}
                onChange={(v) => setTemplateSearch(v)}
                placeholder="Search templates..."
              />

              {templatesLoading ? (
                <div className="flex justify-center py-8"><Spinner /></div>
              ) : (
                <div className="grid gap-3 max-h-60 overflow-y-auto">
                  {filteredTemplates.map((t) => (
                    <label
                      key={t.id}
                      className={cn(
                        'flex items-start gap-3 rounded-lg border p-4 cursor-pointer transition-colors',
                        watchedTemplateId === t.id
                          ? 'border-primary-500 bg-primary-50'
                          : 'border-gray-200 hover:border-gray-300',
                      )}
                    >
                      <input
                        type="radio"
                        className="mt-1 text-primary-600 focus:ring-primary-500"
                        value={t.id}
                        checked={watchedTemplateId === t.id}
                        onChange={() => setValue('templateId', t.id, { shouldValidate: true })}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-gray-900">{t.name}</p>
                          <Badge variant="secondary">{t.language}</Badge>
                          <Badge variant="info">{t.category}</Badge>
                        </div>
                        <p className="text-xs text-gray-500 mt-1 truncate">
                          {t.components.find((c) => c.type === 'BODY')?.text ?? 'No body'}
                        </p>
                      </div>
                    </label>
                  ))}
                  {filteredTemplates.length === 0 && (
                    <p className="text-sm text-gray-500 text-center py-6">No approved templates found</p>
                  )}
                </div>
              )}
              {errors.templateId && (
                <p className="text-xs text-red-600">{errors.templateId.message}</p>
              )}

              {/* Template preview */}
              {selectedTemplate && (
                <div className="border border-gray-200 rounded-lg p-4 bg-gray-50 space-y-2">
                  <p className="text-xs font-semibold text-gray-500 uppercase">Preview</p>
                  {selectedTemplate.components.map((comp, i) => (
                    <div key={i}>
                      {comp.type === 'HEADER' && comp.text && (
                        <p className="font-bold text-gray-900 text-sm">{comp.text}</p>
                      )}
                      {comp.type === 'HEADER' && comp.format && comp.format !== 'TEXT' && (
                        <div className="h-24 rounded bg-gray-200 flex items-center justify-center text-xs text-gray-400">
                          [{comp.format}]
                        </div>
                      )}
                      {comp.type === 'BODY' && (
                        <p className="text-sm text-gray-700 whitespace-pre-wrap">{comp.text}</p>
                      )}
                      {comp.type === 'FOOTER' && (
                        <p className="text-xs text-gray-400">{comp.text}</p>
                      )}
                      {comp.type === 'BUTTONS' && comp.buttons && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {comp.buttons.map((btn, bi) => (
                            <span
                              key={bi}
                              className="text-xs bg-white border border-gray-200 rounded-md px-3 py-1.5 text-primary-600"
                            >
                              {btn.text}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Variable mapping */}
              {templateVariables.length > 0 && (
                <div className="space-y-3">
                  <p className="text-sm font-medium text-gray-700">Variable Mapping</p>
                  {templateVariables.map((v) => {
                    const key = v.replace(/[{}]/g, '');
                    return (
                      <div key={v} className="flex items-end gap-3">
                        <span className="text-sm text-gray-500 w-16 shrink-0 pb-2">{v}</span>
                        <Controller
                          control={control}
                          name={`variableMapping.${key}`}
                          render={({ field }) => (
                            <Select
                              options={CONTACT_FIELD_OPTIONS}
                              placeholder="Map to..."
                              value={field.value ?? ''}
                              onChange={field.onChange}
                              className="flex-1"
                            />
                          )}
                        />
                        {getValues(`variableMapping.${key}`) === '__custom__' && (
                          <Input
                            placeholder="Custom value"
                            value={customValues[key] ?? ''}
                            onChange={(e) =>
                              setCustomValues((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            className="flex-1"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* ---- STEP 3: Recipients ---- */}
          {step === 2 && (
            <>
              <div className="grid grid-cols-2 gap-3">
                {([
                  { value: 'all', label: 'All Contacts', icon: Globe, desc: 'Send to every contact' },
                  { value: 'groups', label: 'Select Groups', icon: Users, desc: 'Filter by groups' },
                  { value: 'tags', label: 'Select Tags', icon: Tag, desc: 'Filter by tags' },
                  { value: 'contacts', label: 'Manual Selection', icon: UserCheck, desc: 'Pick individual contacts' },
                ] as const).map((opt) => (
                  <label
                    key={opt.value}
                    className={cn(
                      'flex items-start gap-3 rounded-lg border p-4 cursor-pointer transition-colors',
                      watchedRecipientSource === opt.value
                        ? 'border-primary-500 bg-primary-50'
                        : 'border-gray-200 hover:border-gray-300',
                    )}
                  >
                    <input
                      type="radio"
                      className="mt-1 text-primary-600 focus:ring-primary-500"
                      value={opt.value}
                      {...register('recipientSource')}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <opt.icon className="h-4 w-4 text-gray-500" />
                        <p className="text-sm font-medium text-gray-900">{opt.label}</p>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{opt.desc}</p>
                    </div>
                  </label>
                ))}
              </div>

              {/* Group multi-select */}
              {watchedRecipientSource === 'groups' && (
                <div className="space-y-2 max-h-52 overflow-y-auto border border-gray-200 rounded-lg p-3">
                  {groups.map((g) => (
                    <label key={g.id} className="flex items-center gap-3 py-1.5 cursor-pointer hover:bg-gray-50 rounded px-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                        checked={watchedGroupIds.includes(g.id)}
                        onChange={() => toggleArrayValue('groupIds', g.id)}
                      />
                      <span className="text-sm text-gray-700">{g.name}</span>
                      <span className="text-xs text-gray-400 ml-auto">{g.memberCount ?? 0} members</span>
                    </label>
                  ))}
                  {groups.length === 0 && (
                    <p className="text-sm text-gray-500 text-center py-4">No groups found</p>
                  )}
                </div>
              )}

              {/* Tag multi-select */}
              {watchedRecipientSource === 'tags' && (
                <div className="space-y-2 max-h-52 overflow-y-auto border border-gray-200 rounded-lg p-3">
                  {tags.map((t) => (
                    <label key={t.id} className="flex items-center gap-3 py-1.5 cursor-pointer hover:bg-gray-50 rounded px-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                        checked={watchedTagIds.includes(t.id)}
                        onChange={() => toggleArrayValue('tagIds', t.id)}
                      />
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: t.color }}
                      />
                      <span className="text-sm text-gray-700">{t.name}</span>
                    </label>
                  ))}
                  {tags.length === 0 && (
                    <p className="text-sm text-gray-500 text-center py-4">No tags found</p>
                  )}
                </div>
              )}

              {/* Manual contact selection */}
              {watchedRecipientSource === 'contacts' && (
                <div className="space-y-3">
                  <SearchInput
                    value={contactSearch}
                    onChange={(v) => setContactSearch(v)}
                    placeholder="Search contacts..."
                  />
                  {watchedContactIds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {watchedContactIds.map((cId) => {
                        const c = contacts.find((ct) => ct.id === cId);
                        return (
                          <Badge key={cId} variant="default" className="gap-1">
                            {c ? `${c.firstName} ${c.lastName ?? ''}`.trim() : cId}
                            <button
                              type="button"
                              onClick={() => toggleArrayValue('contactIds', cId)}
                              className="hover:text-red-500"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                  <div className="max-h-52 overflow-y-auto border border-gray-200 rounded-lg p-3 space-y-1">
                    {contacts.map((c) => (
                      <label
                        key={c.id}
                        className="flex items-center gap-3 py-1.5 cursor-pointer hover:bg-gray-50 rounded px-2"
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                          checked={watchedContactIds.includes(c.id)}
                          onChange={() => toggleArrayValue('contactIds', c.id)}
                        />
                        <div>
                          <p className="text-sm font-medium text-gray-900">
                            {c.firstName} {c.lastName ?? ''}
                          </p>
                          <p className="text-xs text-gray-500">{c.phoneNumber}</p>
                        </div>
                      </label>
                    ))}
                    {contacts.length === 0 && (
                      <p className="text-sm text-gray-500 text-center py-4">No contacts found</p>
                    )}
                  </div>
                </div>
              )}

              {/* Estimated count */}
              <div className="rounded-lg bg-blue-50 border border-blue-200 px-4 py-3">
                <p className="text-sm text-blue-800">
                  <span className="font-semibold">Estimated recipients:</span> {estimatedRecipients}
                </p>
              </div>
            </>
          )}

          {/* ---- STEP 4: Review ---- */}
          {step === 3 && (
            <>
              <div className="divide-y divide-gray-100 space-y-0">
                <SummaryRow label="Campaign Name" value={getValues('name')} />
                <SummaryRow
                  label="WhatsApp Account"
                  value={accounts.find((a) => a.id === getValues('whatsappAccountId'))?.displayName ?? '—'}
                />
                <SummaryRow
                  label="Schedule"
                  value={
                    watchedScheduleType === 'now'
                      ? 'Send immediately'
                      : `Scheduled for ${getValues('scheduledAt') ? format(new Date(getValues('scheduledAt')!), 'MMM d, yyyy h:mm a') : '—'}`
                  }
                />
                <SummaryRow
                  label="Template"
                  value={selectedTemplate?.name ?? '—'}
                />
                <SummaryRow label="Recipients" value={estimatedRecipients} />
              </div>

              {/* Variable mapping summary */}
              {templateVariables.length > 0 && (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-gray-700">Variable Mapping</p>
                  {templateVariables.map((v) => {
                    const key = v.replace(/[{}]/g, '');
                    const mapVal = getValues(`variableMapping.${key}`);
                    const display =
                      mapVal === '__custom__'
                        ? `Custom: "${customValues[key] ?? ''}"`
                        : CONTACT_FIELD_OPTIONS.find((o) => o.value === mapVal)?.label ?? '—';
                    return (
                      <p key={v} className="text-xs text-gray-500">
                        {v} → {display}
                      </p>
                    );
                  })}
                </div>
              )}

              {/* Cost estimate */}
              <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3">
                <p className="text-sm text-amber-800">
                  <span className="font-semibold">Estimated cost:</span> Calculated upon launch based on
                  recipient count and template category.
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Navigation buttons */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={step === 0 ? () => navigate('/campaigns') : prevStep}
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          {step === 0 ? 'Cancel' : 'Back'}
        </Button>

        {step < STEPS.length - 1 ? (
          <Button onClick={nextStep} rightIcon={<ArrowRight className="h-4 w-4" />}>
            Continue
          </Button>
        ) : (
          <Button
            size="lg"
            onClick={onSubmit}
            loading={createMutation.isPending}
            leftIcon={watchedScheduleType === 'now' ? <Rocket className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
          >
            {watchedScheduleType === 'now' ? 'Launch Campaign' : 'Schedule Campaign'}
          </Button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-3">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm font-medium text-gray-900">{value}</span>
    </div>
  );
}
