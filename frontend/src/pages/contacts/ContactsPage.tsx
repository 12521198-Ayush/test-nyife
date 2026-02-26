import { useState, useMemo, useCallback, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { type ColumnDef } from '@tanstack/react-table';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Plus, Upload, MoreHorizontal, Pencil, Trash2, Users,
  ChevronLeft, ChevronRight, X, FileUp, Check,
} from 'lucide-react';
import {
  Button, Input, Card, CardContent, DataTable, Modal, ModalFooter,
  SearchInput, Badge, EmptyState, Select, Avatar, ConfirmDialog,
} from '@/components/ui';
import { Dropdown } from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { formatDate, formatPhone } from '@/lib/utils';
import type { Contact, Tag as TagType, Group, PaginatedResponse } from '@/types';

// --- Schemas ---
const contactSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().optional(),
  phoneNumber: z.string().min(10, 'Valid phone number is required'),
  email: z.string().email('Invalid email').or(z.literal('')).optional(),
  tagIds: z.array(z.string()).optional(),
});
type ContactFormData = z.infer<typeof contactSchema>;

const CSV_COLUMNS = ['firstName', 'lastName', 'phoneNumber', 'email'] as const;

export default function ContactsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- State ---
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvData, setCsvData] = useState<string[][]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvMapping, setCsvMapping] = useState<Record<string, string>>({});
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const limit = 20;

  // --- Queries ---
  const { data: contactsRes, isLoading } = useQuery({
    queryKey: ['contacts', page, search, tagFilter, groupFilter],
    queryFn: () =>
      api.get<PaginatedResponse<Contact>>('/contacts', {
        params: { page, limit, search: search || undefined, tagId: tagFilter || undefined, groupId: groupFilter || undefined },
      }).then((r) => r.data),
  });

  const { data: tagsRes } = useQuery({
    queryKey: ['tags'],
    queryFn: () => api.get<{ data: TagType[] }>('/tags').then((r) => r.data),
  });

  const { data: groupsRes } = useQuery({
    queryKey: ['groups'],
    queryFn: () => api.get<{ data: Group[] }>('/groups').then((r) => r.data),
  });

  const contacts = useMemo(() => contactsRes?.data ?? [], [contactsRes?.data]);
  const totalContacts = contactsRes?.meta?.total ?? 0;
  const totalPages = contactsRes?.meta?.totalPages ?? 1;
  const tags = tagsRes?.data ?? [];
  const groups = groupsRes?.data ?? [];

  // --- Mutations ---
  const createMutation = useMutation({
    mutationFn: (data: ContactFormData) => api.post('/contacts', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      toast.success('Contact created');
      closeModal();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: ContactFormData }) => api.put(`/contacts/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      toast.success('Contact updated');
      closeModal();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/contacts/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      toast.success('Contact deleted');
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: (ids: string[]) => api.post('/contacts/bulk-delete', { ids }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      toast.success(`${selectedRows.size} contacts deleted`);
      setSelectedRows(new Set());
      setBulkDeleteOpen(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const bulkTagMutation = useMutation({
    mutationFn: ({ ids, tagId }: { ids: string[]; tagId: string }) =>
      api.post('/contacts/bulk-tag', { contactIds: ids, tagId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      toast.success('Tags updated');
      setSelectedRows(new Set());
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const csvImportMutation = useMutation({
    mutationFn: (rows: Record<string, string>[]) => api.post('/contacts/import', { contacts: rows }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['contacts'] });
      toast.success(`Imported ${res.data?.data?.imported ?? ''} contacts`);
      setCsvModalOpen(false);
      setCsvData([]);
      setCsvHeaders([]);
      setCsvMapping({});
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // --- Form ---
  const form = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: { firstName: '', lastName: '', phoneNumber: '', email: '', tagIds: [] },
  });

  const openCreateModal = () => {
    setEditingContact(null);
    form.reset({ firstName: '', lastName: '', phoneNumber: '', email: '', tagIds: [] });
    setModalOpen(true);
  };

  const openEditModal = (contact: Contact) => {
    setEditingContact(contact);
    form.reset({
      firstName: contact.firstName,
      lastName: contact.lastName ?? '',
      phoneNumber: contact.phoneNumber,
      email: contact.email ?? '',
      tagIds: contact.tags?.map((t) => t.id) ?? [],
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingContact(null);
    form.reset();
  };

  const onSubmit = form.handleSubmit((data) => {
    if (editingContact) {
      updateMutation.mutate({ id: editingContact.id, data });
    } else {
      createMutation.mutate(data);
    }
  });

  // --- CSV handling ---
  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const rows = text.split('\n').map((r) => r.split(',').map((c) => c.trim().replace(/^"|"$/g, '')));
      if (rows.length < 2) { toast.error('CSV must have a header row and data'); return; }
      setCsvHeaders(rows[0]);
      setCsvData(rows.slice(1).filter((r) => r.some(Boolean)));
      const autoMap: Record<string, string> = {};
      rows[0].forEach((h) => {
        const lower = h.toLowerCase().replace(/[^a-z]/g, '');
        if (lower.includes('first')) autoMap[h] = 'firstName';
        else if (lower.includes('last')) autoMap[h] = 'lastName';
        else if (lower.includes('phone') || lower.includes('mobile')) autoMap[h] = 'phoneNumber';
        else if (lower.includes('email') || lower.includes('mail')) autoMap[h] = 'email';
      });
      setCsvMapping(autoMap);
      setCsvModalOpen(true);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const submitCsvImport = () => {
    const mapped = csvData.map((row) => {
      const obj: Record<string, string> = {};
      csvHeaders.forEach((h, i) => {
        const field = csvMapping[h];
        if (field && row[i]) obj[field] = row[i];
      });
      return obj;
    }).filter((r) => r.phoneNumber);
    if (!mapped.length) { toast.error('No valid rows found with phone numbers'); return; }
    csvImportMutation.mutate(mapped);
  };

  // --- Row selection ---
  const toggleRow = useCallback((id: string) => {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); } else { next.add(id); }
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    setSelectedRows((prev) => prev.size === contacts.length ? new Set() : new Set(contacts.map((c) => c.id)));
  }, [contacts]);

  // --- Columns ---
  const columns = useMemo<ColumnDef<Contact, unknown>[]>(() => [
    {
      id: 'select',
      header: () => (
        <input
          type="checkbox"
          checked={selectedRows.size === contacts.length && contacts.length > 0}
          onChange={toggleAll}
          className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          checked={selectedRows.has(row.original.id)}
          onChange={(e) => { e.stopPropagation(); toggleRow(row.original.id); }}
          className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
        />
      ),
      enableSorting: false,
      size: 40,
    },
    {
      accessorKey: 'firstName',
      header: 'Name',
      cell: ({ row }) => {
        const c = row.original;
        const name = [c.firstName, c.lastName].filter(Boolean).join(' ');
        return (
          <div className="flex items-center gap-3">
            <Avatar name={name} size="sm" />
            <span className="font-medium text-gray-900">{name}</span>
          </div>
        );
      },
    },
    {
      accessorKey: 'phoneNumber',
      header: 'Phone',
      cell: ({ row }) => <span className="text-gray-600">{formatPhone(row.original.phoneNumber)}</span>,
    },
    {
      accessorKey: 'email',
      header: 'Email',
      cell: ({ row }) => <span className="text-gray-600">{row.original.email || '—'}</span>,
    },
    {
      id: 'tags',
      header: 'Tags',
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.tags?.length ? row.original.tags.map((t) => (
            <Badge key={t.id} className="text-[11px]" style={{ backgroundColor: `${t.color}20`, color: t.color }}>
              {t.name}
            </Badge>
          )) : <span className="text-gray-400 text-xs">—</span>}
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
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <Dropdown
          trigger={
            <button className="p-1 rounded-md hover:bg-gray-100 transition-colors" onClick={(e) => e.stopPropagation()}>
              <MoreHorizontal className="h-4 w-4 text-gray-400" />
            </button>
          }
          items={[
            { label: 'Edit', value: 'edit', icon: <Pencil className="h-3.5 w-3.5" /> },
            { label: 'Delete', value: 'delete', icon: <Trash2 className="h-3.5 w-3.5" />, danger: true },
          ]}
          onSelect={(v) => {
            if (v === 'edit') openEditModal(row.original);
            if (v === 'delete') setDeleteTarget(row.original);
          }}
        />
      ),
      enableSorting: false,
      size: 50,
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [selectedRows, contacts, toggleAll, toggleRow]);

  // --- Tag multi-select for form ---
  const watchedTagIds = useWatch({ control: form.control, name: 'tagIds' });
  const toggleFormTag = (tagId: string) => {
    const current = form.getValues('tagIds') ?? [];
    const next = current.includes(tagId) ? current.filter((id) => id !== tagId) : [...current, tagId];
    form.setValue('tagIds', next);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-900">Contacts</h1>
          <Badge variant="secondary">{totalContacts}</Badge>
        </div>
        <div className="flex items-center gap-3">
          <input type="file" ref={fileInputRef} accept=".csv" className="hidden" onChange={handleCsvFile} />
          <Button variant="outline" leftIcon={<Upload className="h-4 w-4" />} onClick={() => fileInputRef.current?.click()}>
            Import CSV
          </Button>
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
            Add Contact
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <SearchInput value={search} onChange={setSearch} placeholder="Search contacts..." />
            </div>
            <Select
              options={[{ label: 'All Tags', value: '' }, ...tags.map((t) => ({ label: t.name, value: t.id }))]}
              value={tagFilter}
              onChange={(e) => { setTagFilter(e.target.value); setPage(1); }}
              className="w-full sm:w-44"
            />
            <Select
              options={[{ label: 'All Groups', value: '' }, ...groups.map((g) => ({ label: g.name, value: g.id }))]}
              value={groupFilter}
              onChange={(e) => { setGroupFilter(e.target.value); setPage(1); }}
              className="w-full sm:w-44"
            />
          </div>
        </CardContent>
      </Card>

      {/* Bulk Actions */}
      {selectedRows.size > 0 && (
        <div className="flex items-center gap-3 rounded-lg bg-primary-50 border border-primary-200 px-4 py-3">
          <span className="text-sm font-medium text-primary-700">{selectedRows.size} selected</span>
          <div className="flex items-center gap-2 ml-auto">
            <Select
              placeholder="Add tag..."
              options={tags.map((t) => ({ label: t.name, value: t.id }))}
              onChange={(e) => {
                if (e.target.value) {
                  bulkTagMutation.mutate({ ids: Array.from(selectedRows), tagId: e.target.value });
                }
              }}
              className="w-40 h-8 text-sm"
            />
            <Button variant="danger" size="sm" leftIcon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setBulkDeleteOpen(true)}>
              Delete
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelectedRows(new Set())}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      {!isLoading && contacts.length === 0 && !search && !tagFilter && !groupFilter ? (
        <Card>
          <EmptyState
            icon={Users}
            title="No contacts yet"
            description="Add your first contact to start sending messages and building your audience."
            actionLabel="Add Contact"
            onAction={openCreateModal}
          />
        </Card>
      ) : (
        <Card>
          <DataTable
            data={contacts}
            columns={columns}
            loading={isLoading}
            pageSize={limit}
            emptyMessage="No contacts match your filters"
            onRowClick={(c) => navigate(`/contacts/${c.id}`)}
          />
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200">
              <p className="text-sm text-gray-500">
                Showing {(page - 1) * limit + 1}–{Math.min(page * limit, totalContacts)} of {totalContacts}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm text-gray-700">Page {page} of {totalPages}</span>
                <Button variant="outline" size="icon-sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Create / Edit Modal */}
      <Modal open={modalOpen} onClose={closeModal} title={editingContact ? 'Edit Contact' : 'Add Contact'} size="md">
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="First Name" {...form.register('firstName')} error={form.formState.errors.firstName?.message} />
            <Input label="Last Name" {...form.register('lastName')} error={form.formState.errors.lastName?.message} />
          </div>
          <Input label="Phone Number" {...form.register('phoneNumber')} error={form.formState.errors.phoneNumber?.message} placeholder="+91XXXXXXXXXX" />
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
              {tags.length === 0 && <span className="text-xs text-gray-400">No tags available</span>}
            </div>
          </div>
          <ModalFooter className="-mx-6 -mb-4 px-6">
            <Button variant="outline" type="button" onClick={closeModal}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending || updateMutation.isPending}>
              {editingContact ? 'Save Changes' : 'Add Contact'}
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal open={csvModalOpen} onClose={() => setCsvModalOpen(false)} title="Import Contacts from CSV" size="lg">
        <div className="space-y-4">
          <p className="text-sm text-gray-500">
            Map your CSV columns to contact fields. {csvData.length} row{csvData.length !== 1 ? 's' : ''} detected.
          </p>
          <div className="space-y-3">
            {csvHeaders.map((header) => (
              <div key={header} className="flex items-center gap-4">
                <span className="text-sm text-gray-700 w-40 truncate font-medium">{header}</span>
                <span className="text-gray-400">→</span>
                <Select
                  options={[
                    { label: 'Skip', value: '' },
                    ...CSV_COLUMNS.map((c) => ({ label: c, value: c })),
                  ]}
                  value={csvMapping[header] ?? ''}
                  onChange={(e) => setCsvMapping((prev) => ({ ...prev, [header]: e.target.value }))}
                  className="w-48"
                />
              </div>
            ))}
          </div>
          {csvData.length > 0 && (
            <div className="rounded-lg border border-gray-200 overflow-x-auto max-h-48">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-gray-50">
                    {csvHeaders.map((h) => (
                      <th key={h} className="px-3 py-2 text-left font-medium text-gray-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {csvData.slice(0, 5).map((row, i) => (
                    <tr key={i} className="border-t border-gray-100">
                      {row.map((cell, j) => (
                        <td key={j} className="px-3 py-1.5 text-gray-600 truncate max-w-[150px]">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <ModalFooter>
          <Button variant="outline" onClick={() => setCsvModalOpen(false)}>Cancel</Button>
          <Button
            leftIcon={<FileUp className="h-4 w-4" />}
            onClick={submitCsvImport}
            loading={csvImportMutation.isPending}
            disabled={!Object.values(csvMapping).includes('phoneNumber')}
          >
            Import {csvData.length} Contacts
          </Button>
        </ModalFooter>
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Contact"
        message={`Are you sure you want to delete ${deleteTarget?.firstName ?? 'this contact'}? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleteMutation.isPending}
      />

      {/* Bulk Delete Confirm */}
      <ConfirmDialog
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={() => bulkDeleteMutation.mutate(Array.from(selectedRows))}
        title="Delete Contacts"
        message={`Are you sure you want to delete ${selectedRows.size} contacts? This action cannot be undone.`}
        confirmLabel="Delete All"
        variant="danger"
        loading={bulkDeleteMutation.isPending}
      />
    </div>
  );
}
