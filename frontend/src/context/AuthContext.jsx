import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { setCsrfToken } from '../api/client';

const AuthContext = createContext(null);

export const ROLE_HOME = {
  admin: '/admin',
  hod: '/hod',
  faculty: '/faculty',
  student: '/student',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      const data = res.data?.data;
      setUser(data?.user || null);
      setProfile(data?.profile || null);
      if (data?.csrfToken) setCsrfToken(data.csrfToken);
    } catch (err) {
      if (err?.response?.status === 401) {
        try {
          const csrfRes = await api.get('/auth/csrf-token');
          if (csrfRes.data?.data?.csrfToken) {
            setCsrfToken(csrfRes.data.data.csrfToken);
          }
          await api.post('/auth/refresh');
          const retryRes = await api.get('/auth/me');
          const retryData = retryRes.data?.data;
          setUser(retryData?.user || null);
          setProfile(retryData?.profile || null);
          if (retryData?.csrfToken) setCsrfToken(retryData.csrfToken);
          return;
        } catch {
          // No valid refresh session
        }
      }
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const data = res.data?.data;
    setUser(data.user);
    setProfile(data.profile || null);
    if (data.csrfToken) setCsrfToken(data.csrfToken);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors on logout and clear local session
    } finally {
      setUser(null);
      setProfile(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      isAuthenticated: Boolean(user),
      login,
      logout,
      refreshUser: fetchMe,
    }),
    [user, profile, loading, login, logout, fetchMe]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
