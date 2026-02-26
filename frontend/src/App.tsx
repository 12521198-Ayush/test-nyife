import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { PageLoader } from '@/components/ui';
import AuthLayout from '@/layouts/AuthLayout';
import DashboardLayout from '@/layouts/DashboardLayout';

// Lazy-loaded pages for code-splitting
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/pages/auth/ResetPasswordPage'));
const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const ContactsPage = lazy(() => import('@/pages/contacts/ContactsPage'));
const ContactDetailPage = lazy(() => import('@/pages/contacts/ContactDetailPage'));
const GroupsPage = lazy(() => import('@/pages/contacts/GroupsPage'));
const ChatPage = lazy(() => import('@/pages/chat/ChatPage'));
const CampaignsPage = lazy(() => import('@/pages/campaigns/CampaignsPage'));
const CampaignCreatePage = lazy(() => import('@/pages/campaigns/CampaignCreatePage'));
const CampaignDetailPage = lazy(() => import('@/pages/campaigns/CampaignDetailPage'));
const TemplatesPage = lazy(() => import('@/pages/templates/TemplatesPage'));
const TemplateCreatePage = lazy(() => import('@/pages/templates/TemplateCreatePage'));
const AutomationsPage = lazy(() => import('@/pages/automations/AutomationsPage'));
const WhatsAppAccountsPage = lazy(() => import('@/pages/whatsapp/WhatsAppAccountsPage'));
const WalletPage = lazy(() => import('@/pages/billing/WalletPage'));
const SubscriptionPage = lazy(() => import('@/pages/billing/SubscriptionPage'));
const TeamPage = lazy(() => import('@/pages/settings/TeamPage'));
const ProfilePage = lazy(() => import('@/pages/settings/ProfilePage'));
const ApiTokensPage = lazy(() => import('@/pages/developer/ApiTokensPage'));
const NotificationsPage = lazy(() => import('@/pages/NotificationsPage'));
const SupportPage = lazy(() => import('@/pages/support/SupportPage'));
const TicketDetailPage = lazy(() => import('@/pages/support/TicketDetailPage'));
const AnalyticsPage = lazy(() => import('@/pages/AnalyticsPage'));

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function GuestRoute({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
    <Routes>
      {/* Auth Routes */}
      <Route element={<GuestRoute><AuthLayout /></GuestRoute>}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      {/* Protected Routes */}
      <Route element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/contacts" element={<ContactsPage />} />
        <Route path="/contacts/:id" element={<ContactDetailPage />} />
        <Route path="/groups" element={<GroupsPage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/chat/:conversationId" element={<ChatPage />} />
        <Route path="/campaigns" element={<CampaignsPage />} />
        <Route path="/campaigns/new" element={<CampaignCreatePage />} />
        <Route path="/campaigns/:id" element={<CampaignDetailPage />} />
        <Route path="/templates" element={<TemplatesPage />} />
        <Route path="/templates/new" element={<TemplateCreatePage />} />
        <Route path="/automations" element={<AutomationsPage />} />
        <Route path="/whatsapp" element={<WhatsAppAccountsPage />} />
        <Route path="/wallet" element={<WalletPage />} />
        <Route path="/subscription" element={<SubscriptionPage />} />
        <Route path="/team" element={<TeamPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/developer/api-tokens" element={<ApiTokensPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/support/:id" element={<TicketDetailPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
    </Suspense>
  );
}
