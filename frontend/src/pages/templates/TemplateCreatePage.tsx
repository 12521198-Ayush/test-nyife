import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Plus, Trash2, ChevronDown, ChevronUp,
  Image, Video, FileText, Type, Phone, Link, MessageSquare,
} from 'lucide-react';
import {
  Button, Input, Card, CardContent,
  Select, Textarea, Badge,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { WhatsAppAccount, ApiResponse } from '@/types';

// --- Zod Schema ---

const buttonSchema = z.object({
  type: z.enum(['QUICK_REPLY', 'URL', 'PHONE_NUMBER']),
  text: z.string().min(1, 'Button text is required').max(25),
  url: z.string().url('Must be a valid URL').optional().or(z.literal('')),
  phoneNumber: z.string().optional().or(z.literal('')),
});

const templateSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(512)
    .regex(/^[a-z0-9_]+$/, 'Only lowercase letters, numbers and underscores'),
  language: z.string().min(1, 'Language is required'),
  category: z.enum(['MARKETING', 'UTILITY', 'AUTHENTICATION']),
  whatsappAccountId: z.string().min(1, 'WhatsApp account is required'),
  headerType: z.enum(['NONE', 'TEXT', 'IMAGE', 'VIDEO', 'DOCUMENT']),
  headerText: z.string().max(60).optional().or(z.literal('')),
  body: z.string().min(1, 'Body is required').max(1024),
  footer: z.string().max(60).optional().or(z.literal('')),
  buttons: z.array(buttonSchema).max(3),
});

type TemplateFormValues = z.infer<typeof templateSchema>;

const LANGUAGE_OPTIONS = [
  { label: 'English', value: 'en' },
  { label: 'English (US)', value: 'en_US' },
  { label: 'Hindi', value: 'hi' },
  { label: 'Spanish', value: 'es' },
  { label: 'French', value: 'fr' },
  { label: 'Arabic', value: 'ar' },
  { label: 'Portuguese (BR)', value: 'pt_BR' },
  { label: 'Indonesian', value: 'id' },
];

const CATEGORY_OPTIONS = [
  { label: 'Marketing', value: 'MARKETING' },
  { label: 'Utility', value: 'UTILITY' },
  { label: 'Authentication', value: 'AUTHENTICATION' },
];

const HEADER_TYPE_OPTIONS = [
  { label: 'None', value: 'NONE' },
  { label: 'Text', value: 'TEXT' },
  { label: 'Image', value: 'IMAGE' },
  { label: 'Video', value: 'VIDEO' },
  { label: 'Document', value: 'DOCUMENT' },
];

const BUTTON_TYPE_OPTIONS = [
  { label: 'Quick Reply', value: 'QUICK_REPLY' },
  { label: 'URL', value: 'URL' },
  { label: 'Phone Number', value: 'PHONE_NUMBER' },
];

function formatTemplateName(val: string): string {
  return val.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_');
}

export default function TemplateCreatePage() {
  const navigate = useNavigate();

  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({
    header: false,
    body: false,
    footer: true,
    buttons: true,
  });

  const toggleSection = (key: string) =>
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<TemplateFormValues>({
    resolver: zodResolver(templateSchema),
    defaultValues: {
      name: '',
      language: 'en',
      category: 'MARKETING',
      whatsappAccountId: '',
      headerType: 'NONE',
      headerText: '',
      body: '',
      footer: '',
      buttons: [],
    },
  });

  const { fields: buttonFields, append: addButton, remove: removeButton } = useFieldArray({
    control,
    name: 'buttons',
  });

  const headerType = watch('headerType');
  const bodyText = watch('body');
  const footerText = watch('footer');
  const watchedButtons = watch('buttons');

  // Fetch WhatsApp accounts
  const { data: accountsRes } = useQuery({
    queryKey: ['whatsapp-accounts'],
    queryFn: () =>
      api.get<ApiResponse<WhatsAppAccount[]>>('/whatsapp/accounts').then((r) => r.data),
  });
  const accounts = accountsRes?.data ?? [];
  const accountOptions = accounts.map((a) => ({ label: `${a.displayName} (${a.phoneNumber})`, value: a.id }));

  // Variable counter for body
  const variableCount = (bodyText?.match(/\{\{\d+\}\}/g) ?? []).length;

  const insertVariable = useCallback(() => {
    const next = variableCount + 1;
    setValue('body', `${bodyText}{{${next}}}`, { shouldValidate: true });
  }, [bodyText, variableCount, setValue]);

  // Build components payload
  function buildComponents(data: TemplateFormValues) {
    const components: Array<Record<string, unknown>> = [];

    if (data.headerType !== 'NONE') {
      const header: Record<string, unknown> = { type: 'HEADER', format: data.headerType };
      if (data.headerType === 'TEXT') header.text = data.headerText;
      components.push(header);
    }

    components.push({ type: 'BODY', text: data.body });

    if (data.footer) {
      components.push({ type: 'FOOTER', text: data.footer });
    }

    if (data.buttons.length > 0) {
      components.push({
        type: 'BUTTONS',
        buttons: data.buttons.map((b) => {
          const btn: Record<string, unknown> = { type: b.type, text: b.text };
          if (b.type === 'URL' && b.url) btn.url = b.url;
          if (b.type === 'PHONE_NUMBER' && b.phoneNumber) btn.phoneNumber = b.phoneNumber;
          return btn;
        }),
      });
    }

    return components;
  }

  const saveDraftMutation = useMutation({
    mutationFn: (data: TemplateFormValues) =>
      api.post('/templates', {
        name: data.name,
        language: data.language,
        category: data.category,
        whatsappAccountId: data.whatsappAccountId,
        components: buildComponents(data),
        status: 'draft',
      }),
    onSuccess: () => {
      toast.success('Template saved as draft');
      navigate('/templates');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const submitMutation = useMutation({
    mutationFn: async (data: TemplateFormValues) => {
      const res = await api.post('/templates', {
        name: data.name,
        language: data.language,
        category: data.category,
        whatsappAccountId: data.whatsappAccountId,
        components: buildComponents(data),
      });
      const templateId = res.data?.data?.id;
      if (templateId) {
        await api.post(`/templates/${templateId}/submit`);
      }
      return res;
    },
    onSuccess: () => {
      toast.success('Template submitted for review');
      navigate('/templates');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const onSaveDraft = handleSubmit((data) => saveDraftMutation.mutate(data));
  const onSubmit = handleSubmit((data) => submitMutation.mutate(data));
  const isSaving = saveDraftMutation.isPending || submitMutation.isPending;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon-sm" onClick={() => navigate('/templates')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-2xl font-bold text-gray-900">Create Template</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left Column — Builder Form */}
        <div className="lg:col-span-3 space-y-4">
          {/* Basic Info */}
          <Card>
            <CardContent className="p-5 space-y-4">
              <Input
                label="Template Name"
                placeholder="order_confirmation"
                error={errors.name?.message}
                helperText="Lowercase letters, numbers, and underscores only"
                {...register('name', {
                  onChange: (e) => {
                    e.target.value = formatTemplateName(e.target.value);
                  },
                })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Controller
                  name="language"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Language"
                      options={LANGUAGE_OPTIONS}
                      error={errors.language?.message}
                      {...field}
                    />
                  )}
                />
                <Controller
                  name="category"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Category"
                      options={CATEGORY_OPTIONS}
                      error={errors.category?.message}
                      {...field}
                    />
                  )}
                />
                <Controller
                  name="whatsappAccountId"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="WhatsApp Account"
                      placeholder="Select account"
                      options={accountOptions}
                      error={errors.whatsappAccountId?.message}
                      {...field}
                    />
                  )}
                />
              </div>
            </CardContent>
          </Card>

          {/* Header Section */}
          <Card>
            <button
              type="button"
              className="flex w-full items-center justify-between p-4 text-left"
              onClick={() => toggleSection('header')}
            >
              <div className="flex items-center gap-2">
                <Type className="h-4 w-4 text-gray-500" />
                <span className="font-medium text-gray-900">Header</span>
                <Badge variant="secondary">Optional</Badge>
              </div>
              {collapsedSections.header ? (
                <ChevronDown className="h-4 w-4 text-gray-400" />
              ) : (
                <ChevronUp className="h-4 w-4 text-gray-400" />
              )}
            </button>
            {!collapsedSections.header && (
              <CardContent className="px-5 pb-5 space-y-3 border-t border-gray-100 pt-4">
                <Controller
                  name="headerType"
                  control={control}
                  render={({ field }) => (
                    <Select label="Header Type" options={HEADER_TYPE_OPTIONS} {...field} />
                  )}
                />
                {headerType === 'TEXT' && (
                  <Input
                    label="Header Text"
                    placeholder="Your header text"
                    error={errors.headerText?.message}
                    {...register('headerText')}
                  />
                )}
                {(headerType === 'IMAGE' || headerType === 'VIDEO' || headerType === 'DOCUMENT') && (
                  <div className="rounded-lg border-2 border-dashed border-gray-300 p-6 text-center">
                    <div className="flex justify-center mb-2">
                      {headerType === 'IMAGE' && <Image className="h-8 w-8 text-gray-400" />}
                      {headerType === 'VIDEO' && <Video className="h-8 w-8 text-gray-400" />}
                      {headerType === 'DOCUMENT' && <FileText className="h-8 w-8 text-gray-400" />}
                    </div>
                    <p className="text-sm text-gray-500">
                      {headerType.charAt(0) + headerType.slice(1).toLowerCase()} upload will be available after template approval
                    </p>
                  </div>
                )}
              </CardContent>
            )}
          </Card>

          {/* Body Section */}
          <Card>
            <button
              type="button"
              className="flex w-full items-center justify-between p-4 text-left"
              onClick={() => toggleSection('body')}
            >
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-gray-500" />
                <span className="font-medium text-gray-900">Body</span>
                <Badge variant="danger">Required</Badge>
              </div>
              {collapsedSections.body ? (
                <ChevronDown className="h-4 w-4 text-gray-400" />
              ) : (
                <ChevronUp className="h-4 w-4 text-gray-400" />
              )}
            </button>
            {!collapsedSections.body && (
              <CardContent className="px-5 pb-5 space-y-3 border-t border-gray-100 pt-4">
                <Textarea
                  label="Body Text"
                  placeholder="Hello {{1}}, your order {{2}} has been confirmed."
                  rows={5}
                  error={errors.body?.message}
                  {...register('body')}
                />
                <div className="flex items-center justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={<Plus className="h-3 w-3" />}
                    onClick={insertVariable}
                  >
                    Add Variable
                  </Button>
                  <span className={cn('text-xs', (bodyText?.length ?? 0) > 900 ? 'text-amber-600' : 'text-gray-400')}>
                    {bodyText?.length ?? 0} / 1024
                  </span>
                </div>
              </CardContent>
            )}
          </Card>

          {/* Footer Section */}
          <Card>
            <button
              type="button"
              className="flex w-full items-center justify-between p-4 text-left"
              onClick={() => toggleSection('footer')}
            >
              <div className="flex items-center gap-2">
                <Type className="h-4 w-4 text-gray-500" />
                <span className="font-medium text-gray-900">Footer</span>
                <Badge variant="secondary">Optional</Badge>
              </div>
              {collapsedSections.footer ? (
                <ChevronDown className="h-4 w-4 text-gray-400" />
              ) : (
                <ChevronUp className="h-4 w-4 text-gray-400" />
              )}
            </button>
            {!collapsedSections.footer && (
              <CardContent className="px-5 pb-5 space-y-3 border-t border-gray-100 pt-4">
                <Input
                  label="Footer Text"
                  placeholder="e.g. Not interested? Tap Stop promotions"
                  maxLength={60}
                  error={errors.footer?.message}
                  {...register('footer')}
                />
                <p className="text-xs text-gray-400 text-right">
                  {footerText?.length ?? 0} / 60
                </p>
              </CardContent>
            )}
          </Card>

          {/* Buttons Section */}
          <Card>
            <button
              type="button"
              className="flex w-full items-center justify-between p-4 text-left"
              onClick={() => toggleSection('buttons')}
            >
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-gray-500" />
                <span className="font-medium text-gray-900">Buttons</span>
                <Badge variant="secondary">Optional · {buttonFields.length}/3</Badge>
              </div>
              {collapsedSections.buttons ? (
                <ChevronDown className="h-4 w-4 text-gray-400" />
              ) : (
                <ChevronUp className="h-4 w-4 text-gray-400" />
              )}
            </button>
            {!collapsedSections.buttons && (
              <CardContent className="px-5 pb-5 space-y-3 border-t border-gray-100 pt-4">
                {buttonFields.map((field, index) => {
                  const btnType = watchedButtons?.[index]?.type;
                  return (
                    <div key={field.id} className="rounded-lg border border-gray-200 p-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-700">Button {index + 1}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="text-red-500"
                          onClick={() => removeButton(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Controller
                          name={`buttons.${index}.type`}
                          control={control}
                          render={({ field: f }) => (
                            <Select
                              label="Type"
                              options={BUTTON_TYPE_OPTIONS}
                              error={errors.buttons?.[index]?.type?.message}
                              {...f}
                            />
                          )}
                        />
                        <Input
                          label="Button Text"
                          placeholder="e.g. Visit website"
                          maxLength={25}
                          error={errors.buttons?.[index]?.text?.message}
                          {...register(`buttons.${index}.text`)}
                        />
                      </div>

                      {btnType === 'URL' && (
                        <Input
                          label="URL"
                          placeholder="https://example.com/{{1}}"
                          leftIcon={<Link className="h-4 w-4" />}
                          error={errors.buttons?.[index]?.url?.message}
                          {...register(`buttons.${index}.url`)}
                        />
                      )}
                      {btnType === 'PHONE_NUMBER' && (
                        <Input
                          label="Phone Number"
                          placeholder="+1234567890"
                          leftIcon={<Phone className="h-4 w-4" />}
                          error={errors.buttons?.[index]?.phoneNumber?.message}
                          {...register(`buttons.${index}.phoneNumber`)}
                        />
                      )}
                    </div>
                  );
                })}

                {buttonFields.length < 3 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={<Plus className="h-3 w-3" />}
                    onClick={() => addButton({ type: 'QUICK_REPLY', text: '', url: '', phoneNumber: '' })}
                  >
                    Add Button
                  </Button>
                )}
              </CardContent>
            )}
          </Card>

          {/* Action Buttons */}
          <div className="flex items-center gap-3 pt-2">
            <Button variant="secondary" onClick={onSaveDraft} loading={saveDraftMutation.isPending} disabled={isSaving}>
              Save as Draft
            </Button>
            <Button onClick={onSubmit} loading={submitMutation.isPending} disabled={isSaving}>
              Submit for Review
            </Button>
          </div>
        </div>

        {/* Right Column — Phone Preview */}
        <div className="lg:col-span-2">
          <div className="sticky top-6">
            <p className="text-sm font-medium text-gray-700 mb-3">Live Preview</p>
            <PhonePreview data={{ headerType, headerText: watch('headerText') ?? '', body: bodyText, footer: footerText ?? '', buttons: watchedButtons ?? [] }} />
          </div>
        </div>
      </div>
    </div>
  );
}

// --- Phone Preview Component ---

function PhonePreview({ data }: { data: Pick<TemplateFormValues, 'headerType' | 'headerText' | 'body' | 'footer' | 'buttons'> }) {
  function renderBody(text: string) {
    if (!text) return <span className="text-gray-400 italic text-sm">Body text</span>;
    const parts = text.split(/(\{\{\d+\}\})/g);
    return parts.map((part, i) =>
      /\{\{\d+\}\}/.test(part) ? (
        <span key={i} className="text-blue-600 font-medium">{part}</span>
      ) : (
        <span key={i}>{part}</span>
      )
    );
  }

  return (
    <div className="mx-auto w-[280px]">
      {/* Phone Frame */}
      <div className="rounded-[2rem] border-[3px] border-gray-800 bg-gray-800 p-1 shadow-xl">
        {/* Notch */}
        <div className="flex justify-center pt-1 pb-2">
          <div className="h-5 w-24 rounded-full bg-gray-900" />
        </div>
        {/* Screen */}
        <div className="rounded-[1.5rem] bg-[#e5ddd5] min-h-[420px] flex flex-col">
          {/* WhatsApp-style header bar */}
          <div className="rounded-t-[1.5rem] bg-[#075e54] px-3 py-3">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-white/20" />
              <div>
                <p className="text-white text-xs font-medium">WhatsApp</p>
                <p className="text-white/60 text-[10px]">Preview</p>
              </div>
            </div>
          </div>

          {/* Message area */}
          <div className="flex-1 p-3 flex flex-col justify-end">
            <div className="bg-white rounded-lg shadow-sm p-2.5 space-y-1.5 max-w-[230px]">
              {/* Header */}
              {data.headerType === 'TEXT' && data.headerText && (
                <p className="font-bold text-gray-900 text-xs">{data.headerText}</p>
              )}
              {data.headerType && data.headerType !== 'NONE' && data.headerType !== 'TEXT' && (
                <div className="h-24 rounded bg-gray-200 flex items-center justify-center">
                  {data.headerType === 'IMAGE' && <Image className="h-6 w-6 text-gray-400" />}
                  {data.headerType === 'VIDEO' && <Video className="h-6 w-6 text-gray-400" />}
                  {data.headerType === 'DOCUMENT' && <FileText className="h-6 w-6 text-gray-400" />}
                </div>
              )}

              {/* Body */}
              <p className="text-[11px] text-gray-800 leading-relaxed whitespace-pre-wrap">
                {renderBody(data.body)}
              </p>

              {/* Footer */}
              {data.footer && (
                <p className="text-[10px] text-gray-500">{data.footer}</p>
              )}

              {/* Timestamp */}
              <p className="text-[9px] text-gray-400 text-right">12:00 PM</p>
            </div>

            {/* Buttons */}
            {data.buttons.length > 0 && (
              <div className="mt-1 space-y-1 max-w-[230px]">
                {data.buttons.map((btn, i) => (
                  <div
                    key={i}
                    className="bg-white rounded-lg shadow-sm text-center py-1.5 text-[11px] font-medium text-blue-600"
                  >
                    {btn.text || `Button ${i + 1}`}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Home indicator */}
        <div className="flex justify-center py-2">
          <div className="h-1 w-16 rounded-full bg-gray-600" />
        </div>
      </div>
    </div>
  );
}
