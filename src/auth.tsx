import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { API_BASE } from './store';
import { csrfHeaders } from './lib/csrf';
import { PUBLIC_PERMS, type Scope, inScope } from './lib/rbac';

export interface AuthUser {
  id: string;
  username: string;
  display_name: string;
  role: string;
  role_key: string;
  role_name: string;
  permissions: string[];
  scope: Scope;
  active: boolean;
  created_at?: string;
}

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

function normalizeUser(u: any): AuthUser | null {
  if (!u) return null;
  return {
    id: u.id,
    username: u.username,
    display_name: u.display_name,
    role: u.role || u.role_key || '',
    role_key: u.role_key || u.role || '',
    role_name: u.role_name || '',
    permissions: Array.isArray(u.permissions) ? u.permissions : [],
    scope: u.scope && Array.isArray(u.scope.districts) ? u.scope : { districts: [], sectors: [] },
    active: !!u.active,
    created_at: u.created_at,
  };
}

async function fetchMe(): Promise<AuthUser | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    const r = await fetch(`${API_BASE}/api/auth/me`, { credentials: 'include', signal: controller.signal });
    clearTimeout(timer);
    if (!r.ok) return null;
    const d = await r.json();
    return normalizeUser(d.user || null);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMe().then((u) => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    const r = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ username, password }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!r.ok) {
      let m = 'فشل الدخول';
      try {
        const d = await r.json();
        if (d.error) m = d.error;
      } catch {
        /* ignore */
      }
      throw new Error(m);
    }
    const d = await r.json();
    setUser(normalizeUser(d.user));
  }, []);

  const logout = useCallback(async () => {
    await fetch(`${API_BASE}/api/auth/logout`, { method: 'POST', credentials: 'include', headers: csrfHeaders() });
    setUser(null);
  }, []);

  return <Ctx.Provider value={{ user, loading, login, logout }}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth must be used within AuthProvider');
  return c;
}

function hasPerm(user: AuthUser | null, p: string): boolean {
  if (!user) return PUBLIC_PERMS.includes(p);
  return user.permissions.includes('*') || user.permissions.includes(p);
}

// Compatibility helpers (derived from permissions).
export const canEdit = (u?: AuthUser | null): boolean => !!u && (hasPerm(u, 'projects:update') || hasPerm(u, 'projects:create'));
export const canDelete = (u?: AuthUser | null): boolean => !!u && ['super_admin', 'admin'].includes(u.role);
export const canManageUsers = (u?: AuthUser | null): boolean => !!u && hasPerm(u, 'users:manage');
export const isAdminRole = (u?: AuthUser | null): boolean => !!u && ['super_admin', 'admin'].includes(u.role);

export function usePermissions() {
  const { user } = useAuth();
  const can = (p: string) => hasPerm(user, p);
  const canAny = (ps: string[]) => ps.some((p) => hasPerm(user, p));
  const isGlobal =
    !user ||
    (!user.scope?.districts?.length && !user.scope?.sectors?.length) ||
    (user.scope?.districts || []).includes('كل المديريات');
  const scopeMatches = (project: { district?: string; sector?: string; pillar?: string }) => inScope(user?.scope, project);
  return { can, canAny, isGlobal, inScope: scopeMatches, user };
}
