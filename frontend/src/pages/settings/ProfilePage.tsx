import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  Camera, Check, X, Lock, Bell, Mail, Megaphone, MessageSquare, Settings, Shield,
} from 'lucide-react';
import {
  Button, Input, Card, CardContent, CardHeader, CardTitle, Avatar, Badge,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import type { ApiResponse, User } from '@/types';

// --- Schemas ---
const profileSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().optional(),
  displayName: z.string().optional(),
});
type ProfileFormData = z.infer<typeof profileSchema>;

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'At least 8 characters'),
  confirmPassword: z.string().min(1, 'Confirm your password'),
}).refine((d) => d.newPassword === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});
type PasswordFormData = z.infer<typeof passwordSchema>;

const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (v: string) => v.length >= 8 },
  { label: 'One uppercase letter', test: (v: string) => /[A-Z]/.test(v) },
  { label: 'One lowercase letter', test: (v: string) => /[a-z]/.test(v) },
  { label: 'One number', test: (v: string) => /\d/.test(v) },
];

interface NotifPrefs {
  emailNotifications: boolean;
  campaignAlerts: boolean;
  newMessageAlerts: boolean;
  systemUpdates: boolean;
  marketingEmails: boolean;
}

export default function ProfilePage() {
  const queryClient = useQueryClient();
  const { user, updateUser } = useAuthStore();

  // --- Profile form ---
  const profileForm = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName ?? '',
      lastName: user?.lastName ?? '',
      displayName: user?.displayName ?? '',
    },
  });

  const profileMutation = useMutation({
    mutationFn: (data: ProfileFormData) => api.put<ApiResponse<User>>('/auth/profile', data),
    onSuccess: (res) => {
      const updated = res.data.data;
      updateUser(updated);
      queryClient.invalidateQueries({ queryKey: ['user'] });
      toast.success('Profile updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // --- Avatar upload ---
  const avatarMutation = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append('avatar', file);
      return api.put<ApiResponse<User>>('/auth/profile/avatar', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    },
    onSuccess: (res) => {
      updateUser(res.data.data);
      queryClient.invalidateQueries({ queryKey: ['user'] });
      toast.success('Photo updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) avatarMutation.mutate(file);
    e.target.value = '';
  };

  // --- Password form ---
  const passwordForm = useForm<PasswordFormData>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });
  const newPwValue = useWatch({ control: passwordForm.control, name: 'newPassword' });

  const passwordMutation = useMutation({
    mutationFn: (data: PasswordFormData) =>
      api.put('/auth/change-password', { currentPassword: data.currentPassword, newPassword: data.newPassword }),
    onSuccess: () => {
      toast.success('Password changed');
      passwordForm.reset();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // --- Notification prefs ---
  const { data: prefsRes } = useQuery({
    queryKey: ['notification-prefs'],
    queryFn: () => api.get<ApiResponse<NotifPrefs>>('/auth/notification-preferences').then((r) => r.data),
  });
  const [prefs, setPrefs] = useState<NotifPrefs | null>(null);
  const notifPrefs: NotifPrefs = prefs ?? prefsRes?.data ?? {
    emailNotifications: true,
    campaignAlerts: true,
    newMessageAlerts: true,
    systemUpdates: true,
    marketingEmails: false,
  };

  const prefsMutation = useMutation({
    mutationFn: (data: NotifPrefs) => api.put('/auth/notification-preferences', data),
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const togglePref = (key: keyof NotifPrefs) => {
    const updated = { ...notifPrefs, [key]: !notifPrefs[key] };
    setPrefs(updated);
    prefsMutation.mutate(updated);
  };

  const displayName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'User';

  const NOTIF_TOGGLES: { key: keyof NotifPrefs; label: string; desc: string; icon: React.ReactNode }[] = [
    { key: 'emailNotifications', label: 'Email Notifications', desc: 'Receive important updates via email', icon: <Mail className="h-5 w-5" /> },
    { key: 'campaignAlerts', label: 'Campaign Completion Alerts', desc: 'Get notified when campaigns finish', icon: <Megaphone className="h-5 w-5" /> },
    { key: 'newMessageAlerts', label: 'New Message Alerts', desc: 'Notifications for incoming messages', icon: <MessageSquare className="h-5 w-5" /> },
    { key: 'systemUpdates', label: 'System Updates', desc: 'Important system and maintenance notices', icon: <Settings className="h-5 w-5" /> },
    { key: 'marketingEmails', label: 'Marketing Emails', desc: 'Product updates, tips, and promotions', icon: <Mail className="h-5 w-5" /> },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Profile Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your account information and security</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Personal Info */}
        <Card>
          <CardHeader>
            <CardTitle>Personal Information</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Avatar */}
            <div className="flex items-center gap-4 mb-6">
              <div className="relative">
                <Avatar src={user?.avatarUrl} name={displayName} size="xl" />
                <label className="absolute bottom-0 right-0 rounded-full bg-primary-600 p-1.5 text-white shadow-lg cursor-pointer hover:bg-primary-700 transition-colors">
                  <Camera className="h-3.5 w-3.5" />
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                </label>
              </div>
              <div>
                <p className="font-medium text-gray-900">{displayName}</p>
                <p className="text-sm text-gray-500">{user?.email}</p>
              </div>
            </div>

            <form onSubmit={profileForm.handleSubmit((d) => profileMutation.mutate(d))} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input label="First Name" {...profileForm.register('firstName')} error={profileForm.formState.errors.firstName?.message} />
                <Input label="Last Name" {...profileForm.register('lastName')} error={profileForm.formState.errors.lastName?.message} />
              </div>
              <Input label="Display Name" placeholder="How you want to appear" {...profileForm.register('displayName')} error={profileForm.formState.errors.displayName?.message} />
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-gray-700">Email</label>
                <div className="flex items-center gap-2">
                  <Input value={user?.email ?? ''} disabled className="flex-1" />
                  {user?.isEmailVerified && (
                    <Badge variant="success"><Check className="h-3 w-3 mr-1" />Verified</Badge>
                  )}
                </div>
              </div>
              <div className="pt-2">
                <Button type="submit" loading={profileMutation.isPending}>Save Changes</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Security */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Shield className="h-5 w-5" />Security</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={passwordForm.handleSubmit((d) => passwordMutation.mutate(d))} className="space-y-4">
              <Input
                label="Current Password"
                type="password"
                {...passwordForm.register('currentPassword')}
                error={passwordForm.formState.errors.currentPassword?.message}
              />
              <Input
                label="New Password"
                type="password"
                {...passwordForm.register('newPassword')}
                error={passwordForm.formState.errors.newPassword?.message}
              />
              <Input
                label="Confirm Password"
                type="password"
                {...passwordForm.register('confirmPassword')}
                error={passwordForm.formState.errors.confirmPassword?.message}
              />

              {/* Password checklist */}
              <div className="rounded-lg bg-gray-50 p-3 space-y-1.5">
                <p className="text-xs font-medium text-gray-600 mb-2">Password Requirements</p>
                {PASSWORD_RULES.map((rule) => {
                  const pass = rule.test(newPwValue || '');
                  return (
                    <div key={rule.label} className="flex items-center gap-2 text-xs">
                      {pass ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <X className="h-3.5 w-3.5 text-gray-300" />
                      )}
                      <span className={cn(pass ? 'text-emerald-700' : 'text-gray-500')}>{rule.label}</span>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2">
                <Button type="submit" loading={passwordMutation.isPending} leftIcon={<Lock className="h-4 w-4" />}>
                  Change Password
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Notification Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Bell className="h-5 w-5" />Notification Preferences</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-gray-100">
            {NOTIF_TOGGLES.map(({ key, label, desc, icon }) => (
              <div key={key} className="flex items-center justify-between py-4 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <div className="text-gray-400">{icon}</div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{label}</p>
                    <p className="text-xs text-gray-500">{desc}</p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={notifPrefs[key]}
                  onClick={() => togglePref(key)}
                  className={cn(
                    'relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                    notifPrefs[key] ? 'bg-primary-600' : 'bg-gray-200'
                  )}
                >
                  <span
                    className={cn(
                      'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform',
                      notifPrefs[key] ? 'translate-x-5' : 'translate-x-0'
                    )}
                  />
                </button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
