import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { normalizeApiError } from '@/services/api/apiErrors';
import {
  type AuthUser,
  fetchCurrentUser,
  type LoginPayload,
  loginUser,
  logoutUser,
  type RegisterPayload,
  registerUser,
} from '@/services/api/authApi';
import { AuthContext } from './useAuth';

export type { AuthContextValue } from './useAuth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authStatus, setAuthStatus] = useState<
    'loading' | 'authenticated' | 'unauthenticated' | 'unavailable'
  >('loading');
  const [authError, setAuthError] = useState<string | null>(null);

  const loadCurrentUser = useCallback(async (isActive: () => boolean = () => true) => {
    try {
      const current = await fetchCurrentUser();
      if (isActive()) {
        setUser(current);
        setAuthStatus('authenticated');
      }
    } catch (error) {
      if (!isActive()) {
        return;
      }
      const normalizedError = normalizeApiError(error);
      if (normalizedError.status === 401) {
        setUser(null);
        setAuthError(null);
        setAuthStatus('unauthenticated');
      } else {
        setAuthError('We could not verify your session. Check your connection and try again.');
        setAuthStatus('unavailable');
      }
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (authStatus !== 'authenticated') {
      setAuthStatus('loading');
    }
    setAuthError(null);
    await loadCurrentUser();
  }, [authStatus, loadCurrentUser]);

  useEffect(() => {
    let active = true;
    void fetchCurrentUser().then(
      (current) => {
        if (active) {
          setUser(current);
          setAuthStatus('authenticated');
        }
      },
      (error: unknown) => {
        if (!active) {
          return;
        }
        const normalizedError = normalizeApiError(error);
        if (normalizedError.status === 401) {
          setUser(null);
          setAuthError(null);
          setAuthStatus('unauthenticated');
          return;
        }
        setAuthError('We could not verify your session. Check your connection and try again.');
        setAuthStatus('unavailable');
      },
    );

    return () => {
      active = false;
    };
  }, [loadCurrentUser]);

  const login = useCallback(async (payload: LoginPayload) => {
    const authenticated = await loginUser(payload);
    setUser(authenticated);
    setAuthError(null);
    setAuthStatus('authenticated');
    return authenticated;
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    return registerUser(payload);
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
      setAuthError(null);
      setAuthStatus('unauthenticated');
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authStatus,
        authError,
        isAuthenticated: user !== null,
        isLoading: authStatus === 'loading',
        hasProvider: true,
        refreshUser,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
