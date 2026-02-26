import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Pencil, Trash2, Phone, Mail, Calendar, Clock,
  MessageSquare, Activity, Check,
} from 'lucide-react';
import {
  Button, Input, Card, CardContent, Modal, ModalFooter,
  Badge, Tabs, Avatar, PageLoader, ConfirmDialog,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { formatDate, formatPhone } from '@/lib/utils';
import type { Contact, Tag as TagType, ApiResponse, Conversation } from '@/types';

const contactSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().optional(),
  phoneNumber: z.string().min(10, 'Valid phone number is required'),
  email: z.string().email('Invalid email').or(z.literal('')).optional(),
  tagIds: z.array(z.string()).optional(),
});
type ContactFormData = z.infer<typeof contactSchema>;

interface ActivityEvent {
  id: string;
  type: string;
  description: string;
  createdAt: string;
}

export default function ContactDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState('conversations');
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // --- Queries ---
  const { data: contactRes, isLoading } = useQuery({
    queryKey: ['contact', id],
    queryFn: () => api.get<ApiResponse<Contact>>(`/contacts/${id}`).then((r) => r.data),
    enabled: !!id,
  });

  const { data: conversationsRes } = useQuery({
    queryKey: ['contact-conversations', id],
    queryFn: () => api.get<ApiResponse<Conversation[]>>(`/contacts/${id}/conversations`).then((r) => r.data),
    enabled: !!id,
  });

  const { data: activityRes } = useQuery({
    queryKey: ['contact-activity', id],
    queryFn: () => api.get<ApiResponse<ActivityEvent[]>>(`/contacts/${id}/activity`).then((r) => r.data),
    enabled: !!id,
  });

  const { data: tagsRes } = useQuery({
    queryKey: ['tags'],
    queryFn: () => api.get<{ data: TagType[] }>('/tags').then((r) => r.data),
  });

  const contact = contactRes?.data;
  const conversations = conversationsRes?.data ?? [];
  const activity = activityRes?.data ?? [];
  const tags = tagsRes?.data ?? [];

  // --- Mutations ---
  const updateMutation = useMutation({
    mutationFn: (data: ContactFormData) => api.put(`/contacts/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contact', id] });
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      toast.success('Contact updated');
      setEditOpen(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/contacts/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      toast.success('Contact deleted');
      navigate('/contacts');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // --- Form ---
  const form = useForm<ContactFormData>({ resolver: zodResolver(contactSchema) });

  const openEdit = () => {
    if (!contact) return;
    form.reset({
      firstName: contact.firstName,
      lastName: contact.lastName ?? '',
      phoneNumber: contact.phoneNumber,
      email: contact.email ?? '',
      tagIds: contact.tags?.map((t) => t.id) ?? [],
    });
    setEditOpen(true);
  };

  const watchedTagIds = useWatch({ control: form.control, name: 'tagIds' });
  const toggleFormTag = (tagId: string) => {
    const current = form.getValues('tagIds') ?? [];
    const next = current.includes(tagId) ? current.filter((i) => i !== tagId) : [...current, tagId];
    form.setValue('tagIds', next);
  };

  if (isLoading) return <PageLoader />;
  if (!contact) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <p className="text-gray-500 mb-4">Contact not found</p>
        <Button variant="outline" onClick={() => navigate('/contacts')}>Back to Contacts</Button>
      </div>
    );
  }

  const fullName = [contact.firstName, contact.lastName].filter(Boolean).join(' ');

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm">
        <button onClick={() => navigate('/contacts')} className="flex items-center gap-1 text-gray-500 hover:text-gray-700 transition-colors">
          <ArrowLeft className="h-4 w-4" /> Contacts
        </button>
        <span className="text-gray-300">/</span>
        <span className="text-gray-900 font-medium">{fullName}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Contact Info */}
        <div className="lg:col-span-1 space-y-4">
          <Card>
            <CardContent className="p-6">
              <div className="flex flex-col items-center text-center mb-6">
                <Avatar name={fullName} size="lg" className="mb-3" />
                <h2 className="text-lg font-semibold text-gray-900">{fullName}</h2>
                {contact.tags && contact.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2 justify-center">
                    {contact.tags.map((t) => (
                      <Badge key={t.id} className="text-[11px]" style={{ backgroundColor: `${t.color}20`, color: t.color }}>
                        {t.name}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-3">
                <div className="flex items-center gap-3 text-sm">
                  <Phone className="h-4 w-4 text-gray-400 shrink-0" />
                  <span className="text-gray-700">{formatPhone(contact.phoneNumber)}</span>
                </div>
                {contact.email && (
                  <div className="flex items-center gap-3 text-sm">
                    <Mail className="h-4 w-4 text-gray-400 shrink-0" />
                    <span className="text-gray-700">{contact.email}</span>
                  </div>
                )}
                <div className="flex items-center gap-3 text-sm">
                  <Calendar className="h-4 w-4 text-gray-400 shrink-0" />
                  <span className="text-gray-500">Added {formatDate(contact.createdAt)}</span>
                </div>
                {contact.customFields && Object.keys(contact.customFields).length > 0 && (
                  <div className="pt-3 border-t border-gray-100 space-y-2">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Custom Fields</p>
                    {Object.entries(contact.customFields).map(([key, val]) => (
                      <div key={key} className="flex justify-between text-sm">
                        <span className="text-gray-500">{key}</span>
                        <span className="text-gray-700">{String(val)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex gap-2 mt-6">
                <Button variant="outline" size="sm" className="flex-1" leftIcon={<Pencil className="h-3.5 w-3.5" />} onClick={openEdit}>
                  Edit
                </Button>
                <Button variant="danger" size="sm" className="flex-1" leftIcon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setDeleteOpen(true)}>
                  Delete
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right: Tabs */}
        <div className="lg:col-span-2">
          <Card>
            <Tabs
              tabs={[
                { id: 'conversations', label: 'Conversations', icon: <MessageSquare className="h-4 w-4" />, count: conversations.length },
                { id: 'activity', label: 'Activity', icon: <Activity className="h-4 w-4" /> },
              ]}
              activeTab={activeTab}
              onChange={setActiveTab}
              className="px-4 pt-2"
            />
            <CardContent className="p-4">
              {activeTab === 'conversations' && (
                conversations.length === 0 ? (
                  <div className="py-12 text-center text-sm text-gray-500">No conversations with this contact yet.</div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {conversations.map((conv) => (
                      <button
                        key={conv.id}
                        onClick={() => navigate(`/chat/${conv.id}`)}
                        className="w-full flex items-center gap-3 px-3 py-3 hover:bg-gray-50 rounded-lg transition-colors text-left"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-gray-900 truncate">
                              {conv.status === 'open' ? 'Open' : conv.status === 'resolved' ? 'Resolved' : 'Closed'}
                            </span>
                            <span className="text-xs text-gray-400">{conv.lastMessageAt ? formatDate(conv.lastMessageAt) : ''}</span>
                          </div>
                          <p className="text-sm text-gray-500 truncate">{conv.lastMessageContent || 'No messages'}</p>
                        </div>
                        {conv.unreadCount > 0 && (
                          <Badge variant="default" className="text-[10px] px-1.5">{conv.unreadCount}</Badge>
                        )}
                      </button>
                    ))}
                  </div>
                )
              )}
              {activeTab === 'activity' && (
                activity.length === 0 ? (
                  <div className="py-12 text-center text-sm text-gray-500">No activity recorded yet.</div>
                ) : (
                  <div className="relative pl-6">
                    <div className="absolute left-2.5 top-2 bottom-2 w-px bg-gray-200" />
                    {activity.map((event) => (
                      <div key={event.id} className="relative pb-6 last:pb-0">
                        <div className="absolute -left-3.5 top-1 h-3 w-3 rounded-full border-2 border-white bg-primary-500" />
                        <div className="flex items-baseline justify-between">
                          <p className="text-sm text-gray-700">{event.description}</p>
                          <span className="text-xs text-gray-400 whitespace-nowrap ml-3 flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatDate(event.createdAt)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Contact" size="md">
        <form onSubmit={form.handleSubmit((data) => updateMutation.mutate(data))} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="First Name" {...form.register('firstName')} error={form.formState.errors.firstName?.message} />
            <Input label="Last Name" {...form.register('lastName')} error={form.formState.errors.lastName?.message} />
          </div>
          <Input label="Phone Number" {...form.register('phoneNumber')} error={form.formState.errors.phoneNumber?.message} />
          <Input label="Email" type="email" {...form.register('email')} error={form.formState.errors.email?.message} />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-gray-700">Tags</label>
            <div className="flex flex-wrap gap-2 p-3 border border-gray-300 rounded-lg min-h-[44px]">
              {tags.map((t) => {
                const isSelected = (watchedTagIds ?? []).includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleFormTag(t.id)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-all ${
                      isSelected ? 'ring-2 ring-offset-1 ring-primary-400' : 'opacity-60 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: `${t.color}20`, color: t.color }}
                  >
                    {isSelected && <Check className="h-3 w-3" />}
                    {t.name}
                  </button>
                );
              })}
            </div>
          </div>
          <ModalFooter className="-mx-6 -mb-4 px-6">
            <Button variant="outline" type="button" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button type="submit" loading={updateMutation.isPending}>Save Changes</Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        title="Delete Contact"
        message={`Are you sure you want to delete ${fullName}? All conversations and data associated with this contact will be lost.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
