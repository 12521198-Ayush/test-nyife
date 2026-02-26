import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard, MessageCircle, Megaphone, FileText, Users, UsersRound,
  Bot, Smartphone, Wallet, CreditCard, Settings, User, Key, BarChart3,
  Bell, ChevronLeft, ChevronRight, LogOut, Menu, X, MessageSquare,
  Building2, ChevronDown, HelpCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import { useUIStore } from '@/stores/uiStore';
import { Avatar, Badge, Spinner } from '@/components/ui';
import api from '@/lib/api';
import type { Organization } from '@/types';

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
}

interface NavSection {
  title?: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    items: [
      { label: 'Dashboard', path: '/dashboard', icon: <LayoutDashboard className="h-5 w-5" /> },
    ],
  },
  {
    title: 'Messaging',
    items: [
      { label: 'Chat', path: '/chat', icon: <MessageCircle className="h-5 w-5" /> },
      { label: 'Campaigns', path: '/campaigns', icon: <Megaphone className="h-5 w-5" /> },
      { label: 'Templates', path: '/templates', icon: <FileText className="h-5 w-5" /> },
    ],
  },
  {
    title: 'Contacts',
    items: [
      { label: 'Contacts', path: '/contacts', icon: <Users className="h-5 w-5" /> },
      { label: 'Groups', path: '/groups', icon: <UsersRound className="h-5 w-5" /> },
    ],
  },
  {
    title: 'Automation',
    items: [
      { label: 'Automations', path: '/automations', icon: <Bot className="h-5 w-5" /> },
    ],
  },
  {
    title: 'WhatsApp',
    items: [
      { label: 'Accounts', path: '/whatsapp', icon: <Smartphone className="h-5 w-5" /> },
    ],
  },
  {
    title: 'Billing',
    items: [
      { label: 'Wallet', path: '/wallet', icon: <Wallet className="h-5 w-5" /> },
      { label: 'Subscription', path: '/subscription', icon: <CreditCard className="h-5 w-5" /> },
    ],
  },
  {
    title: 'Settings',
    items: [
      { label: 'Team', path: '/team', icon: <Settings className="h-5 w-5" /> },
      { label: 'Profile', path: '/profile', icon: <User className="h-5 w-5" /> },
      { label: 'API Tokens', path: '/developer/api-tokens', icon: <Key className="h-5 w-5" /> },
    ],
  },
  {
    items: [
      { label: 'Analytics', path: '/analytics', icon: <BarChart3 className="h-5 w-5" /> },
      { label: 'Support', path: '/support', icon: <HelpCircle className="h-5 w-5" /> },
    ],
  },
];

export default function DashboardLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, organizations, currentOrganizationId, setOrganizations, setCurrentOrganization, logout } = useAuthStore();
  const { sidebarCollapsed, toggleCollapsed, sidebarOpen, setSidebarOpen } = useUIStore();
  const [orgDropdownOpen, setOrgDropdownOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  // Fetch organizations
  useQuery({
    queryKey: ['organizations'],
    queryFn: async () => {
      const { data } = await api.get('/organizations');
      const orgs = data.data || data;
      setOrganizations(Array.isArray(orgs) ? orgs : []);
      return orgs;
    },
    enabled: !!user,
  });

  // Fetch unread notification count
  const { data: unreadCount } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => {
      const { data } = await api.get('/notifications/unread-count');
      return data.data?.count || 0;
    },
    enabled: !!user,
    refetchInterval: 30000,
  });

  const currentOrg = organizations.find((o) => o.id === currentOrganizationId);

  const handleLogout = async () => {
    try { await api.post('/auth/logout'); } catch {}
    logout();
    navigate('/login');
  };

  // Close mobile sidebar on route change
  useEffect(() => { setSidebarOpen(false); }, [location.pathname]);

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col bg-slate-900 text-white transition-all duration-300 lg:relative',
          sidebarCollapsed ? 'w-[72px]' : 'w-[260px]',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Logo */}
        <div className={cn('flex h-16 items-center border-b border-slate-800 px-4', sidebarCollapsed && 'justify-center')}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-600">
            <MessageSquare className="h-5 w-5" />
          </div>
          {!sidebarCollapsed && <span className="ml-3 text-lg font-bold">Nyife</span>}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-6">
          {navSections.map((section, idx) => (
            <div key={idx}>
              {section.title && !sidebarCollapsed && (
                <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {section.title}
                </p>
              )}
              <div className="space-y-1">
                {section.items.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-primary-600/20 text-primary-400'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white',
                        sidebarCollapsed && 'justify-center px-2'
                      )
                    }
                    title={sidebarCollapsed ? item.label : undefined}
                  >
                    {item.icon}
                    {!sidebarCollapsed && <span>{item.label}</span>}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Collapse toggle */}
        <button
          onClick={toggleCollapsed}
          className="hidden lg:flex h-10 items-center justify-center border-t border-slate-800 text-slate-400 hover:text-white transition-colors"
        >
          {sidebarCollapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>
      </aside>

      {/* Main Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Header */}
        <header className="flex h-16 items-center justify-between border-b border-gray-200 bg-white px-4 lg:px-6">
          {/* Left: Mobile menu + Org Switcher */}
          <div className="flex items-center gap-3">
            <button className="lg:hidden p-2 text-gray-600 hover:text-gray-900" onClick={() => setSidebarOpen(true)}>
              <Menu className="h-5 w-5" />
            </button>

            {organizations.length > 1 && (
              <div className="relative">
                <button
                  onClick={() => setOrgDropdownOpen(!orgDropdownOpen)}
                  className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-sm hover:bg-gray-50 transition-colors"
                >
                  <Building2 className="h-4 w-4 text-gray-500" />
                  <span className="font-medium text-gray-700 max-w-[150px] truncate">
                    {currentOrg?.name || 'Select Org'}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-gray-400" />
                </button>
                {orgDropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setOrgDropdownOpen(false)} />
                    <div className="absolute left-0 top-full z-50 mt-1 w-56 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                      {organizations.map((org) => (
                        <button
                          key={org.id}
                          onClick={() => { setCurrentOrganization(org.id); setOrgDropdownOpen(false); }}
                          className={cn(
                            'flex w-full items-center gap-2 px-3 py-2 text-sm transition-colors',
                            org.id === currentOrganizationId ? 'bg-primary-50 text-primary-600' : 'text-gray-700 hover:bg-gray-50'
                          )}
                        >
                          <Building2 className="h-4 w-4" />
                          {org.name}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right: Notifications + User */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/notifications')}
              className="relative rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
            >
              <Bell className="h-5 w-5" />
              {(unreadCount ?? 0) > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            <div className="relative">
              <button
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-gray-100 transition-colors"
              >
                <Avatar
                  name={user?.displayName || user?.email || 'U'}
                  src={user?.avatarUrl}
                  size="sm"
                />
                <span className="hidden sm:block text-sm font-medium text-gray-700 max-w-[120px] truncate">
                  {user?.displayName || user?.email}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-gray-400 hidden sm:block" />
              </button>
              {userDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setUserDropdownOpen(false)} />
                  <div className="absolute right-0 top-full z-50 mt-1 w-48 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
                    <div className="px-3 py-2 border-b border-gray-100">
                      <p className="text-sm font-medium text-gray-900 truncate">{user?.displayName || 'User'}</p>
                      <p className="text-xs text-gray-500 truncate">{user?.email}</p>
                    </div>
                    <button
                      onClick={() => { navigate('/profile'); setUserDropdownOpen(false); }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      <User className="h-4 w-4" /> Profile
                    </button>
                    <button
                      onClick={() => { navigate('/support'); setUserDropdownOpen(false); }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      <HelpCircle className="h-4 w-4" /> Support
                    </button>
                    <div className="border-t border-gray-100 mt-1 pt-1">
                      <button
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4" /> Logout
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
