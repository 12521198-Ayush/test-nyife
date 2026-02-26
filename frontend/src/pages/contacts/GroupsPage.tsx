import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  Plus, MoreHorizontal, Pencil, Trash2, Users, UserPlus,
  UserMinus, Search, FolderOpen,
} from 'lucide-react';
import {
  Button, Input, Card, CardContent, Modal, ModalFooter,
  SearchInput, Badge, EmptyState, Textarea, Avatar, Spinner, ConfirmDialog,
} from '@/components/ui';
import { Dropdown } from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import type { Group, Contact, ApiResponse, PaginatedResponse } from '@/types';

// --- Schemas ---
const groupSchema = z.object({
  name: z.string().min(1, 'Group name is required').max(100),
  description: z.string().max(500).optional(),
});
type GroupFormData = z.infer<typeof groupSchema>;

export default function GroupsPage() {
  const queryClient = useQueryClient();

  // --- State ---
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<Group | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Group | null>(null);
  const [membersGroup, setMembersGroup] = useState<Group | null>(null);
  const [memberSearch, setMemberSearch] = useState('');

  // --- Queries ---
  const { data: groupsRes, isLoading } = useQuery({
    queryKey: ['groups'],
    queryFn: () => api.get<ApiResponse<Group[]>>('/groups').then((r) => r.data),
  });

  const { data: membersRes, isLoading: membersLoading } = useQuery({
    queryKey: ['group-members', membersGroup?.id],
    queryFn: () => api.get<ApiResponse<Contact[]>>(`/groups/${membersGroup!.id}/members`).then((r) => r.data),
    enabled: !!membersGroup,
  });

  const { data: contactSearchRes, isFetching: searchingContacts } = useQuery({
    queryKey: ['contacts-search', memberSearch],
    queryFn: () =>
      api.get<PaginatedResponse<Contact>>('/contacts', { params: { search: memberSearch, limit: 10 } }).then((r) => r.data),
    enabled: !!membersGroup && memberSearch.length >= 2,
  });

  const allGroups = useMemo(() => groupsRes?.data ?? [], [groupsRes?.data]);
  const members = membersRes?.data ?? [];
  const searchResults = contactSearchRes?.data ?? [];
  const memberIds = new Set(members.map((m) => m.id));

  // Filter groups by search
  const filteredGroups = useMemo(() => {
    if (!search) return allGroups;
    const q = search.toLowerCase();
    return allGroups.filter((g) => g.name.toLowerCase().includes(q) || g.description?.toLowerCase().includes(q));
  }, [allGroups, search]);

  // --- Mutations ---
  const createMutation = useMutation({
    mutationFn: (data: GroupFormData) => api.post('/groups', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      toast.success('Group created');
      closeModal();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: GroupFormData }) => api.put(`/groups/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      toast.success('Group updated');
      closeModal();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/groups/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      toast.success('Group deleted');
      setDeleteTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const addMemberMutation = useMutation({
    mutationFn: (contactId: string) => api.post(`/groups/${membersGroup!.id}/members`, { contactId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group-members', membersGroup?.id] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      toast.success('Member added');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const removeMemberMutation = useMutation({
    mutationFn: (contactId: string) => api.delete(`/groups/${membersGroup!.id}/members/${contactId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group-members', membersGroup?.id] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      toast.success('Member removed');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // --- Form ---
  const form = useForm<GroupFormData>({
    resolver: zodResolver(groupSchema),
    defaultValues: { name: '', description: '' },
  });

  const openCreateModal = () => {
    setEditingGroup(null);
    form.reset({ name: '', description: '' });
    setModalOpen(true);
  };

  const openEditModal = (group: Group) => {
    setEditingGroup(group);
    form.reset({ name: group.name, description: group.description ?? '' });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingGroup(null);
    form.reset();
  };

  const onSubmit = form.handleSubmit((data) => {
    if (editingGroup) {
      updateMutation.mutate({ id: editingGroup.id, data });
    } else {
      createMutation.mutate(data);
    }
  });

  const handleDropdownAction = (group: Group, action: string) => {
    if (action === 'edit') openEditModal(group);
    if (action === 'members') { setMembersGroup(group); setMemberSearch(''); }
    if (action === 'delete') setDeleteTarget(group);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-900">Groups</h1>
          <Badge variant="secondary">{allGroups.length}</Badge>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
          Create Group
        </Button>
      </div>

      {/* Search */}
      <div className="max-w-md">
        <SearchInput value={search} onChange={setSearch} placeholder="Search groups..." />
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="flex justify-center py-20">
          <Spinner size="lg" />
        </div>
      ) : filteredGroups.length === 0 && !search ? (
        <Card>
          <EmptyState
            icon={FolderOpen}
            title="No groups yet"
            description="Create groups to organize your contacts and send targeted campaigns."
            actionLabel="Create Group"
            onAction={openCreateModal}
          />
        </Card>
      ) : filteredGroups.length === 0 ? (
        <div className="py-12 text-center text-sm text-gray-500">No groups match "{search}"</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredGroups.map((group) => (
            <Card key={group.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-primary-100 p-2.5">
                      <Users className="h-5 w-5 text-primary-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">{group.name}</h3>
                      <Badge variant="secondary" className="mt-1 text-[11px]">
                        {group.memberCount ?? 0} member{(group.memberCount ?? 0) !== 1 ? 's' : ''}
                      </Badge>
                    </div>
                  </div>
                  <Dropdown
                    trigger={
                      <button className="p-1 rounded-md hover:bg-gray-100 transition-colors">
                        <MoreHorizontal className="h-4 w-4 text-gray-400" />
                      </button>
                    }
                    items={[
                      { label: 'Edit', value: 'edit', icon: <Pencil className="h-3.5 w-3.5" /> },
                      { label: 'Manage Members', value: 'members', icon: <Users className="h-3.5 w-3.5" /> },
                      { label: '', value: 'div', divider: true },
                      { label: 'Delete', value: 'delete', icon: <Trash2 className="h-3.5 w-3.5" />, danger: true },
                    ]}
                    onSelect={(v) => handleDropdownAction(group, v)}
                  />
                </div>
                {group.description && (
                  <p className="text-sm text-gray-500 mb-3 line-clamp-2">{group.description}</p>
                )}
                <p className="text-xs text-gray-400">Created {formatDate(group.createdAt)}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal open={modalOpen} onClose={closeModal} title={editingGroup ? 'Edit Group' : 'Create Group'} size="md">
        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            label="Group Name"
            placeholder="e.g. VIP Customers"
            {...form.register('name')}
            error={form.formState.errors.name?.message}
          />
          <Textarea
            label="Description"
            placeholder="What is this group for?"
            rows={3}
            {...form.register('description')}
            error={form.formState.errors.description?.message}
          />
          <ModalFooter className="-mx-6 -mb-4 px-6">
            <Button variant="outline" type="button" onClick={closeModal}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending || updateMutation.isPending}>
              {editingGroup ? 'Save Changes' : 'Create Group'}
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* Manage Members Modal */}
      <Modal
        open={!!membersGroup}
        onClose={() => { setMembersGroup(null); setMemberSearch(''); }}
        title={`Manage Members — ${membersGroup?.name ?? ''}`}
        size="lg"
      >
        <div className="space-y-4">
          {/* Add member search */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">Add Members</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Search contacts by name or phone..."
                className="w-full h-10 pl-10 pr-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
            {memberSearch.length >= 2 && (
              <div className="border border-gray-200 rounded-lg max-h-48 overflow-y-auto">
                {searchingContacts ? (
                  <div className="flex justify-center py-4"><Spinner size="sm" /></div>
                ) : searchResults.length === 0 ? (
                  <p className="text-sm text-gray-500 text-center py-4">No contacts found</p>
                ) : (
                  searchResults.map((contact) => {
                    const isMember = memberIds.has(contact.id);
                    const name = [contact.firstName, contact.lastName].filter(Boolean).join(' ');
                    return (
                      <div key={contact.id} className="flex items-center justify-between px-3 py-2.5 hover:bg-gray-50">
                        <div className="flex items-center gap-3">
                          <Avatar name={name} size="sm" />
                          <div>
                            <p className="text-sm font-medium text-gray-900">{name}</p>
                            <p className="text-xs text-gray-500">{contact.phoneNumber}</p>
                          </div>
                        </div>
                        <Button
                          size="xs"
                          variant={isMember ? 'secondary' : 'default'}
                          disabled={isMember || addMemberMutation.isPending}
                          leftIcon={isMember ? undefined : <UserPlus className="h-3 w-3" />}
                          onClick={() => addMemberMutation.mutate(contact.id)}
                        >
                          {isMember ? 'Added' : 'Add'}
                        </Button>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Current members */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-gray-700">
                Current Members ({members.length})
              </label>
            </div>
            <div className="border border-gray-200 rounded-lg max-h-64 overflow-y-auto">
              {membersLoading ? (
                <div className="flex justify-center py-8"><Spinner size="sm" /></div>
              ) : members.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-8">No members in this group yet.</p>
              ) : (
                members.map((member) => {
                  const name = [member.firstName, member.lastName].filter(Boolean).join(' ');
                  return (
                    <div key={member.id} className="flex items-center justify-between px-3 py-2.5 hover:bg-gray-50 border-b border-gray-100 last:border-b-0">
                      <div className="flex items-center gap-3">
                        <Avatar name={name} size="sm" />
                        <div>
                          <p className="text-sm font-medium text-gray-900">{name}</p>
                          <p className="text-xs text-gray-500">{member.phoneNumber}</p>
                        </div>
                      </div>
                      <Button
                        size="xs"
                        variant="ghost"
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        leftIcon={<UserMinus className="h-3 w-3" />}
                        onClick={() => removeMemberMutation.mutate(member.id)}
                        loading={removeMemberMutation.isPending}
                      >
                        Remove
                      </Button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
        <ModalFooter>
          <Button variant="outline" onClick={() => { setMembersGroup(null); setMemberSearch(''); }}>Done</Button>
        </ModalFooter>
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Group"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Members will not be deleted, but they will be removed from this group.`}
        confirmLabel="Delete Group"
        variant="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
