import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { api } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [memberships, setMemberships] = useState([]);
  const [currentWorkspace, setCurrentWorkspace] = useState(null);
  const [currentRole, setCurrentRole] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const hydratingRef = useRef(false);
  const [hydrating, setHydrating] = useState(false);

  const fetchMe = useCallback(async () => {
    hydratingRef.current = true;
    setHydrating(true);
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
      hydratingRef.current = false;
      setHydrating(false);
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  // Auto-logout when the API reports an unrecoverable 401 (refresh failed).
  useEffect(() => {
    const onExpired = () => {
      // Skip if we're already signed out — avoids a toast loop on /login.
      setUser((u) => {
        if (u !== null) {
          toast.error('Your session has expired. Please sign in again.');
        }
        return null;
      });
      setMemberships([]);
      setCurrentWorkspace(null);
      setCurrentRole(null);
      setHydrating(false);
      setIsLoading(false);
    };
    window.addEventListener('elvera:session-expired', onExpired);
    return () => window.removeEventListener('elvera:session-expired', onExpired);
  }, []);

  const login = useCallback(
    async (credentials) => {
      // Set hydrating before anything else — prevents ProtectedRoute from
      // seeing stale hasWorkspace=false and flashing the onboarding page
      setHydrating(true);
      try {
        const res = await api('/auth/login', { method: 'POST', body: credentials });
        // MFA required — cookies not set yet, don't fetchMe
        if (res.data.mfa_required) {
          setHydrating(false);
          return res.data;
        }
        setUser(res.data.user);
        await fetchMe();
        return res.data;
      } catch (err) {
        setHydrating(false);
        throw err;
      }
    },
    [fetchMe],
  );

  const mfaLogin = useCallback(
    async (userId, code) => {
      setHydrating(true);
      try {
        const res = await api('/auth/mfa/login', { method: 'POST', body: { user_id: userId, code } });
        setUser(res.data.user);
        await fetchMe();
        return res.data;
      } catch (err) {
        setHydrating(false);
        throw err;
      }
    },
    [fetchMe],
  );

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {}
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
    hydrating,
    isAuthenticated: user !== null,
    hasWorkspace: memberships.length > 0,
    emailVerified: !!user?.email_verified_at,
    login,
    mfaLogin,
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
