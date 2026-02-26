import { useState, useCallback, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  Plus, Smartphone, Unplug, Building2, Globe, Mail,
  MapPin, Info, ExternalLink, Loader2, CheckCircle2,
} from 'lucide-react';
import {
  Button, Card, CardContent, CardHeader, CardTitle, Modal, ModalFooter,
  Badge, StatusBadge, EmptyState, Input, Textarea, Select, Spinner,
  ConfirmDialog,
} from '@/components/ui';
import api, { getErrorMessage } from '@/lib/api';
import { formatPhone, formatDate } from '@/lib/utils';
import type { WhatsAppAccount, BusinessProfile, ApiResponse } from '@/types';

// --- Schemas ---
const profileSchema = z.object({
  about: z.string().max(139).optional(),
  description: z.string().max(512).optional(),
  address: z.string().max(256).optional(),
  email: z.string().email('Invalid email').or(z.literal('')).optional(),
  vertical: z.string().optional(),
  websites: z.string().optional(),
});
type ProfileFormData = z.infer<typeof profileSchema>;

const VERTICALS = [
  { value: '', label: 'Select industry' },
  { value: 'AUTOMOTIVE', label: 'Automotive' },
  { value: 'BEAUTY', label: 'Beauty & Spa' },
  { value: 'EDUCATION', label: 'Education' },
  { value: 'ENTERTAINMENT', label: 'Entertainment' },
  { value: 'FINANCE', label: 'Finance' },
  { value: 'FOOD', label: 'Food & Grocery' },
  { value: 'HEALTH', label: 'Health' },
  { value: 'HOTEL', label: 'Hotel & Lodging' },
  { value: 'NONPROFIT', label: 'Non-profit' },
  { value: 'PROF_SERVICES', label: 'Professional Services' },
  { value: 'RETAIL', label: 'Retail' },
  { value: 'TECH', label: 'Technology' },
  { value: 'TRAVEL', label: 'Travel & Transportation' },
  { value: 'OTHER', label: 'Other' },
];

const QUALITY_COLORS: Record<string, 'success' | 'warning' | 'danger'> = {
  GREEN: 'success',
  YELLOW: 'warning',
  RED: 'danger',
};

// --- FB SDK Loader ---
function loadFBSDK(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.FB) { resolve(); return; }
    const existingScript = document.getElementById('facebook-jssdk');
    if (existingScript) { existingScript.addEventListener('load', () => resolve()); return; }
    window.fbAsyncInit = () => { window.FB.init({ appId: import.meta.env.VITE_FB_APP_ID, cookie: true, xfbml: true, version: 'v21.0' }); resolve(); };
    const script = document.createElement('script');
    script.id = 'facebook-jssdk';
    script.src = 'https://connect.facebook.net/en_US/sdk.js';
    script.async = true;
    script.defer = true;
    script.onerror = () => reject(new Error('Failed to load Facebook SDK'));
    document.body.appendChild(script);
  });
}

declare global {
  interface Window { FB: any; fbAsyncInit: () => void; }
}

export default function WhatsAppAccountsPage() {
  const queryClient = useQueryClient();

  const [profileModal, setProfileModal] = useState<WhatsAppAccount | null>(null);
  const [connectModal, setConnectModal] = useState(false);
  const [disconnectTarget, setDisconnectTarget] = useState<WhatsAppAccount | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [fbLoading, setFbLoading] = useState(false);

  // --- Queries ---
  const { data: accountsRes, isLoading } = useQuery({
    queryKey: ['whatsapp-accounts'],
    queryFn: () => api.get<ApiResponse<WhatsAppAccount[]>>('/whatsapp-accounts').then((r) => r.data),
  });
  const accounts = accountsRes?.data ?? [];

  const { data: profileRes, isLoading: profileLoading } = useQuery({
    queryKey: ['business-profile', profileModal?.id],
    queryFn: () => api.get<ApiResponse<BusinessProfile>>(`/whatsapp-accounts/${profileModal!.id}/business-profile`).then((r) => r.data),
    enabled: !!profileModal,
  });
  const profile = profileRes?.data;

  // --- Profile Form ---
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
  });

  useEffect(() => {
    if (profile && isEditing) {
      reset({
        about: profile.about ?? '',
        description: profile.description ?? '',
        address: profile.address ?? '',
        email: profile.email ?? '',
        vertical: profile.vertical ?? '',
        websites: profile.websites?.join(', ') ?? '',
      });
    }
  }, [profile, isEditing, reset]);

  // --- Mutations ---
  const updateProfileMutation = useMutation({
    mutationFn: (data: ProfileFormData) =>
      api.put(`/whatsapp-accounts/${profileModal!.id}/business-profile`, {
        ...data,
        websites: data.websites ? data.websites.split(',').map((w) => w.trim()).filter(Boolean) : [],
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['business-profile', profileModal?.id] });
      toast.success('Business profile updated');
      setIsEditing(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const disconnectMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/whatsapp-accounts/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-accounts'] });
      toast.success('Account disconnected');
      setDisconnectTarget(null);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const embeddedSignupMutation = useMutation({
    mutationFn: (code: string) => api.post('/whatsapp/embedded-signup', { code }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-accounts'] });
      toast.success('WhatsApp account connected successfully!');
      setConnectModal(false);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // --- Facebook Embedded Signup ---
  const handleStartSetup = useCallback(async () => {
    setFbLoading(true);
    try {
      await loadFBSDK();
      window.FB.login(
        (response: any) => {
          setFbLoading(false);
          if (response.authResponse?.code) {
            embeddedSignupMutation.mutate(response.authResponse.code);
          } else {
            toast.error('Setup was cancelled or failed');
          }
        },
        {
          config_id: import.meta.env.VITE_FB_CONFIG_ID,
          response_type: 'code',
          override_default_response_type: true,
          extras: {
            setup: {
              business: { name: '' },
              phone: { category: 'ENTERTAIN' },
            },
          },
        }
      );
    } catch {
      setFbLoading(false);
      toast.error('Failed to load Facebook SDK');
    }
  }, [embeddedSignupMutation]);

  const closeProfileModal = () => { setProfileModal(null); setIsEditing(false); };

  // --- Render ---
  if (isLoading) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">WhatsApp Accounts</h1>
          <p className="text-sm text-gray-500 mt-1">Manage your connected WhatsApp Business accounts</p>
        </div>
        <Button onClick={() => setConnectModal(true)}>
          <Plus className="h-4 w-4 mr-2" /> Connect Account
        </Button>
      </div>

      {/* Account Cards */}
      {accounts.length === 0 ? (
        <EmptyState
          icon={Smartphone}
          title="No WhatsApp accounts connected"
          description="Connect your WhatsApp Business account to start sending messages and managing conversations."
          actionLabel="Connect Account"
          onAction={() => setConnectModal(true)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {accounts.map((account) => (
            <Card
              key={account.id}
              className="hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => setProfileModal(account)}
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="rounded-full bg-emerald-100 p-2.5">
                      <Smartphone className="h-5 w-5 text-emerald-600" />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{formatPhone(account.phoneNumber)}</p>
                      <p className="text-sm text-gray-500">{account.displayName}</p>
                    </div>
                  </div>
                  <StatusBadge status={account.status} />
                </div>
                <div className="mt-4 flex items-center gap-4 text-xs text-gray-500">
                  <span className="font-mono bg-gray-50 px-2 py-1 rounded">WABA: {account.wabaId}</span>
                  {account.qualityRating && (
                    <Badge variant={QUALITY_COLORS[account.qualityRating] ?? 'secondary'}>
                      {account.qualityRating}
                    </Badge>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-xs text-gray-400">Connected {formatDate(account.createdAt)}</span>
                  <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setProfileModal(account)}
                    >
                      <Building2 className="h-3.5 w-3.5 mr-1" /> Profile
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDisconnectTarget(account)}
                      className="text-red-600 hover:text-red-700 hover:border-red-300"
                    >
                      <Unplug className="h-3.5 w-3.5 mr-1" /> Disconnect
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Business Profile Modal */}
      <Modal
        open={!!profileModal}
        onClose={closeProfileModal}
        title={`Business Profile — ${profileModal?.displayName ?? ''}`}
        size="lg"
      >
        {profileLoading ? (
          <div className="flex justify-center py-10"><Spinner className="h-6 w-6" /></div>
        ) : isEditing ? (
          <form onSubmit={handleSubmit((d) => updateProfileMutation.mutate(d))} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">About</label>
              <Input {...register('about')} placeholder="About your business" maxLength={139} />
              {errors.about && <p className="text-xs text-red-500 mt-1">{errors.about.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <Textarea {...register('description')} placeholder="Business description" rows={3} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
              <Input {...register('address')} placeholder="Business address" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <Input {...register('email')} type="email" placeholder="contact@business.com" />
                {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Industry</label>
                <Select {...register('vertical')} options={VERTICALS} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Websites</label>
              <Input {...register('websites')} placeholder="https://example.com, https://shop.example.com" />
              <p className="text-xs text-gray-400 mt-1">Comma-separated URLs</p>
            </div>
            <ModalFooter className="px-0">
              <Button variant="outline" type="button" onClick={() => setIsEditing(false)}>Cancel</Button>
              <Button type="submit" loading={updateProfileMutation.isPending}>Save Changes</Button>
            </ModalFooter>
          </form>
        ) : (
          <div className="space-y-5">
            {profile?.profilePictureUrl && (
              <div className="flex justify-center">
                <img
                  src={profile.profilePictureUrl}
                  alt="Profile"
                  className="h-20 w-20 rounded-full object-cover ring-2 ring-gray-100"
                />
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ProfileField icon={Info} label="About" value={profile?.about} />
              <ProfileField icon={Building2} label="Industry" value={profile?.vertical} />
              <ProfileField icon={MapPin} label="Address" value={profile?.address} className="sm:col-span-2" />
              <ProfileField icon={Mail} label="Email" value={profile?.email} />
              <ProfileField icon={Globe} label="Websites" value={profile?.websites?.join(', ')} />
            </div>
            {profile?.description && (
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Description</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{profile.description}</p>
              </div>
            )}
            <ModalFooter className="px-0">
              <Button variant="outline" onClick={closeProfileModal}>Close</Button>
              <Button onClick={() => setIsEditing(true)}>Edit Profile</Button>
            </ModalFooter>
          </div>
        )}
      </Modal>

      {/* Connect Account Modal */}
      <Modal
        open={connectModal}
        onClose={() => !embeddedSignupMutation.isPending && setConnectModal(false)}
        title="Connect WhatsApp Account"
        description="Link your WhatsApp Business account using Facebook Embedded Signup"
        size="md"
      >
        {embeddedSignupMutation.isPending ? (
          <div className="flex flex-col items-center py-10 gap-4">
            <Loader2 className="h-10 w-10 text-primary-600 animate-spin" />
            <p className="text-sm text-gray-500">Setting up your WhatsApp account...</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-blue-50 rounded-lg p-4">
              <h4 className="text-sm font-semibold text-blue-900 mb-3">How it works</h4>
              <ol className="space-y-2">
                {[
                  'Click "Start Setup" to open the Facebook login window',
                  'Log in with your Facebook account',
                  'Create or select a WhatsApp Business Account',
                  'Register a phone number for WhatsApp',
                  'Complete verification and you\'re all set!',
                ].map((step, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-blue-800">
                    <span className="flex-shrink-0 rounded-full bg-blue-200 text-blue-800 h-5 w-5 flex items-center justify-center text-xs font-semibold">
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
            <div className="flex items-start gap-3 bg-amber-50 rounded-lg p-3">
              <Info className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-amber-800">
                Make sure you have admin access to a Facebook Business Account. A new WhatsApp Business Account will be
                created if you don't have one.
              </p>
            </div>
            <ModalFooter className="px-0">
              <Button variant="outline" onClick={() => setConnectModal(false)}>Cancel</Button>
              <Button onClick={handleStartSetup} loading={fbLoading}>
                <ExternalLink className="h-4 w-4 mr-2" /> Start Setup
              </Button>
            </ModalFooter>
          </div>
        )}
      </Modal>

      {/* Disconnect Confirmation */}
      <ConfirmDialog
        open={!!disconnectTarget}
        onClose={() => setDisconnectTarget(null)}
        onConfirm={() => disconnectTarget && disconnectMutation.mutate(disconnectTarget.id)}
        title="Disconnect Account"
        message={`Are you sure you want to disconnect ${disconnectTarget?.displayName ?? 'this account'}? All associated conversations and templates will become inaccessible.`}
        confirmLabel="Disconnect"
        loading={disconnectMutation.isPending}
        variant="danger"
      />
    </div>
  );
}

// --- Helper Component ---
function ProfileField({
  icon: Icon,
  label,
  value,
  className,
}: {
  icon: React.ElementType;
  label: string;
  value?: string;
  className?: string;
}) {
  if (!value) return null;
  return (
    <div className={className}>
      <div className="flex items-center gap-1.5 mb-0.5">
        <Icon className="h-3.5 w-3.5 text-gray-400" />
        <p className="text-xs font-medium text-gray-500">{label}</p>
      </div>
      <p className="text-sm text-gray-700">{value}</p>
    </div>
  );
}
