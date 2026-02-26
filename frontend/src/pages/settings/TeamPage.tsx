import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { type ColumnDef } from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  Plus, MoreHorizontal, Shield, Trash2, UserPlus, Users, Pencil,
} from 'lucide-react';
import {
  Button, Input, Card, CardContent, CardHeader, CardTitle,
  DataTable, Modal, ModalFooter, SearchInput, Badge, StatusBadge,
  EmptyState, Select, Avatar, ConfirmDialog,
} from '@/components/ui';
import { Dropdown } from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import type { OrganizationMember, Role, ApiResponse } from '@/types';

const inviteSchema = z.object({
  email: z.string().email('Valid email is required'),
  roleId: z.string().min(1, 'Role is required'),
});
type InviteFormData = z.infer<typeof inviteSchema>;

const roleSchema = z.object({
  name: z.string().min(1, 'Role name is required'),
  permissions: z.record(z.string(), z.array(z.string())).optional(),
});
type RoleFormData = z.infer<typeof roleSchema>;

export default function TeamPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [changeRoleTarget, setChangeRoleTarget] = useState<OrganizationMember | null>(null);
  const [removeTarget, setRemoveTarget] = useState<OrganizationMember | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);

  // --- Queries ---
  const { data: membersRes, isLoading } = useQuery({
    queryKey: ['org-members'],
    queryFn: () => api.get<ApiResponse<OrganizationMember[]>>('/organizations/members').then((r) => r.data),
  });
  const members = membersRes?.data ?? [];

  const { data: rolesRes } = useQuery({
    queryKey: ['org-roles'],
    queryFn: () => api.get<ApiResponse<Role[]>>('/organizations/roles').then((r) => r.data),
  });
  const roles = useMemo(() => rolesRes?.data ?? [], [rolesRes?.data]);

  // --- Invite ---
  const inviteForm = useForm<InviteFormData>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: '', roleId: '' },
  });

  const inviteMutation = useMutation({
    mutationFn: (data: InviteFormData) => api.post('/organizations/invite', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-members'] });
      toast.success('Invitation sent');
      setInviteOpen(false);
      inviteForm.reset();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // --- Change Role ---
  const changeRoleMutation = useMutation({
    mutationFn: ({ id, roleId }: { id: string; roleId: string }) =>
      api.put(`/organizations/members/${id}`, { roleId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-members'] });
      toast.success('Role updated');
      setChangeRoleTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // --- Remove ---
  const removeMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/organizations/members/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-members'] });
      toast.success('Member removed');
      setRemoveTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // --- Role CRUD ---
  const roleForm = useForm<RoleFormData>({
    resolver: zodResolver(roleSchema),
    defaultValues: { name: '', permissions: {} },
  });

  const createRoleMutation = useMutation({
    mutationFn: (data: RoleFormData) =>
      editingRole ? api.put(`/organizations/roles/${editingRole.id}`, data) : api.post('/organizations/roles', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-roles'] });
      toast.success(editingRole ? 'Role updated' : 'Role created');
      setRoleModalOpen(false);
      setEditingRole(null);
      roleForm.reset();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const roleOptions = useMemo(
    () => roles.map((r) => ({ label: r.name, value: r.id })),
    [roles],
  );

  // --- Columns ---
  const columns = useMemo<ColumnDef<OrganizationMember, unknown>[]>(() => [
    {
      accessorKey: 'user',
      header: 'Member',
      cell: ({ row }) => {
        const m = row.original;
        const name = m.user
          ? [m.user.firstName, m.user.lastName].filter(Boolean).join(' ') || m.user.email
          : 'Pending User';
        return (
          <div className="flex items-center gap-3">
            <Avatar src={m.user?.avatarUrl} name={name} size="sm" />
            <div>
              <p className="font-medium text-gray-900">{name}</p>
              {m.user?.email && <p className="text-xs text-gray-500">{m.user.email}</p>}
            </div>
          </div>
        );
      },
    },
    {
      id: 'role',
      header: 'Role',
      cell: ({ row }) => (
        <Badge variant={row.original.isOwner ? 'default' : 'secondary'}>
          {row.original.isOwner ? 'Owner' : row.original.role?.name ?? 'Member'}
        </Badge>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <StatusBadge status={row.original.user?.status ?? 'pending'} />
      ),
    },
    {
      id: 'joined',
      header: 'Joined',
      cell: ({ row }) => (
        <span className="text-gray-500 text-xs">
          {row.original.user?.createdAt ? formatDate(row.original.user.createdAt) : '—'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const m = row.original;
        if (m.isOwner) return null;
        return (
          <Dropdown
            trigger={
              <Button variant="ghost" size="icon-sm">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            }
            items={[
              { label: 'Change Role', value: 'change-role', icon: <Shield className="h-4 w-4" /> },
              { label: 'Remove', value: 'remove', icon: <Trash2 className="h-4 w-4" />, danger: true },
            ]}
            onSelect={(v) => {
              if (v === 'change-role') {
                setSelectedRoleId(m.roleId);
                setChangeRoleTarget(m);
              } else {
                setRemoveTarget(m);
              }
            }}
          />
        );
      },
      enableSorting: false,
    },
  ], []);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Team Members</h1>
          <p className="text-sm text-gray-500 mt-1">{members.length} member{members.length !== 1 ? 's' : ''}</p>
        </div>
        <Button leftIcon={<UserPlus className="h-4 w-4" />} onClick={() => setInviteOpen(true)}>
          Invite Member
        </Button>
      </div>

      {/* Search & Table */}
      <Card>
        <CardContent className="p-0">
          <div className="p-4 border-b border-gray-100">
            <SearchInput value={search} onChange={setSearch} placeholder="Search members..." className="max-w-xs" />
          </div>
          {members.length === 0 && !isLoading ? (
            <EmptyState
              icon={Users}
              title="No team members yet"
              description="Invite your team to collaborate on your WhatsApp communications."
              actionLabel="Invite Member"
              onAction={() => setInviteOpen(true)}
            />
          ) : (
            <DataTable data={members} columns={columns} searchValue={search} loading={isLoading} />
          )}
        </CardContent>
      </Card>

      {/* Roles Section */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Roles & Permissions</CardTitle>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => { setEditingRole(null); roleForm.reset({ name: '', permissions: {} }); setRoleModalOpen(true); }}
          >
            Create Role
          </Button>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-gray-100">
            {roles.map((role) => (
              <div key={role.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium text-gray-900">{role.name}</p>
                  <p className="text-xs text-gray-500">
                    {Object.entries(role.permissions).map(([res, acts]) => `${res}: ${(acts as string[]).join(', ')}`).join(' · ') || 'No permissions'}
                  </p>
                </div>
                {!role.isSystem && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      setEditingRole(role);
                      roleForm.reset({ name: role.name, permissions: role.permissions });
                      setRoleModalOpen(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
            {roles.length === 0 && <p className="text-sm text-gray-500 py-4 text-center">No custom roles</p>}
          </div>
        </CardContent>
      </Card>

      {/* Invite Modal */}
      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Team Member">
        <form onSubmit={inviteForm.handleSubmit((d) => inviteMutation.mutate(d))} className="space-y-4">
          <Input label="Email Address" type="email" placeholder="colleague@company.com" {...inviteForm.register('email')} error={inviteForm.formState.errors.email?.message} />
          <Select label="Role" options={roleOptions} placeholder="Select a role" {...inviteForm.register('roleId')} error={inviteForm.formState.errors.roleId?.message} />
          <ModalFooter className="px-0">
            <Button variant="outline" type="button" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button type="submit" loading={inviteMutation.isPending}>Send Invite</Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* Change Role Modal */}
      <Modal open={!!changeRoleTarget} onClose={() => setChangeRoleTarget(null)} title="Change Role" size="sm">
        {changeRoleTarget && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Change role for <span className="font-medium text-gray-900">{changeRoleTarget.user?.firstName ?? changeRoleTarget.user?.email}</span>
            </p>
            <Select
              label="New Role"
              options={roleOptions}
              value={selectedRoleId}
              onChange={(e) => setSelectedRoleId(e.target.value)}
            />
            <ModalFooter className="px-0">
              <Button variant="outline" onClick={() => setChangeRoleTarget(null)}>Cancel</Button>
              <Button
                loading={changeRoleMutation.isPending}
                onClick={() => changeRoleMutation.mutate({ id: changeRoleTarget.id, roleId: selectedRoleId })}
              >
                Update Role
              </Button>
            </ModalFooter>
          </div>
        )}
      </Modal>

      {/* Role Create/Edit Modal */}
      <Modal open={roleModalOpen} onClose={() => setRoleModalOpen(false)} title={editingRole ? 'Edit Role' : 'Create Role'} size="sm">
        <form onSubmit={roleForm.handleSubmit((d) => createRoleMutation.mutate(d))} className="space-y-4">
          <Input label="Role Name" placeholder="e.g. Campaign Manager" {...roleForm.register('name')} error={roleForm.formState.errors.name?.message} />
          <ModalFooter className="px-0">
            <Button variant="outline" type="button" onClick={() => setRoleModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createRoleMutation.isPending}>{editingRole ? 'Update' : 'Create'}</Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* Remove Confirmation */}
      <ConfirmDialog
        open={!!removeTarget}
        onClose={() => setRemoveTarget(null)}
        onConfirm={() => removeTarget && removeMutation.mutate(removeTarget.id)}
        title="Remove Member"
        message={`Are you sure you want to remove ${removeTarget?.user?.firstName ?? 'this member'} from the team? They will lose access immediately.`}
        confirmLabel="Remove"
        loading={removeMutation.isPending}
        variant="danger"
      />
    </div>
  );
}
