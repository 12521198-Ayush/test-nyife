import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, Organization } from '@/types';

interface AuthState {
  accessToken: string | null;
  user: User | null;
  organizations: Organization[];
  currentOrganizationId: string | null;
  permissions: Record<string, string[]>;
  isAuthenticated: boolean;

  setAuth: (token: string, user: User) => void;
  setOrganizations: (orgs: Organization[]) => void;
  setCurrentOrganization: (orgId: string) => void;
  setPermissions: (perms: Record<string, string[]>) => void;
  updateUser: (user: Partial<User>) => void;
  logout: () => void;
  hasPermission: (resource: string, action: string) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      user: null,
      organizations: [],
      currentOrganizationId: null,
      permissions: {},
      isAuthenticated: false,

      setAuth: (token, user) =>
        set({ accessToken: token, user, isAuthenticated: true }),

      setOrganizations: (orgs) => {
        set({ organizations: orgs });
        if (orgs.length > 0 && !get().currentOrganizationId) {
          set({ currentOrganizationId: orgs[0].id });
        }
      },

      setCurrentOrganization: (orgId) =>
        set({ currentOrganizationId: orgId }),

      setPermissions: (perms) => set({ permissions: perms }),

      updateUser: (partial) =>
        set((s) => ({ user: s.user ? { ...s.user, ...partial } : null })),

      logout: () =>
        set({
          accessToken: null,
          user: null,
          organizations: [],
          currentOrganizationId: null,
          permissions: {},
          isAuthenticated: false,
        }),

      hasPermission: (resource, action) => {
        const { permissions, user } = get();
        if (user?.isSuperAdmin) return true;
        return permissions[resource]?.includes(action) ?? false;
      },
    }),
    { name: 'nyife-auth' }
  )
);
