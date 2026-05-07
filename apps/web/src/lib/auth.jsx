import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from './api';

const AuthContext = createContext(null);

/**
 * Single AuthProvider — wraps the entire app.
 * Fetches /auth/me on mount to hydrate user + workspace state.
 *
 * State:
 *   user         — { id, email, name, email_verified_at, current_workspace_id } or null
 *   memberships  — [{ workspace_id, role, workspace: {...} }]
 *   currentWorkspace — { id, name, slug, plan, ... } or null
 *   currentRole  — 'owner' | 'admin' | 'member' | 'viewer' | null
 *   isLoading    — true during initial /me fetch
 *   isAuthenticated — user !== null
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [memberships, setMemberships] = useState([]);
  const [currentWorkspace, setCurrentWorkspace] = useState(null);
  const [currentRole, setCurrentRole] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    try {
      const res = await api('/auth/me');
      const d = res.data;
      setUser(d.user);
      setMemberships(d.memberships || []);
      setCurrentWorkspace(d.current_workspace);
      setCurrentRole(d.current_role);
    } catch {
      setUser(null);
      setMemberships([]);
      setCurrentWorkspace(null);
      setCurrentRole(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { fetchMe(); }, [fetchMe]);

  const login = useCallback(async (credentials) => {
    const res = await api('/auth/login', { method: 'POST', body: credentials });
    // Hydrate state from login response immediately
    setUser(res.data.user);
    // Then fetch full /me for memberships
    await fetchMe();
    return res.data;
  }, [fetchMe]);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      // ignore — clear local state regardless
    }
    setUser(null);
    setMemberships([]);
    setCurrentWorkspace(null);
    setCurrentRole(null);
  }, []);

  const value = {
    user,
    memberships,
    currentWorkspace,
    currentRole,
    isLoading,
    isAuthenticated: user !== null,
    hasWorkspace: memberships.length > 0,
    emailVerified: !!user?.email_verified_at,
    login,
    logout,
    refresh: fetchMe,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
