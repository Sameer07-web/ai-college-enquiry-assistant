import { createContext, useContext } from 'react';
import type { AuthUser, LoginPayload, RegisterPayload } from '@/services/api/authApi';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'unavailable';

export interface AuthContextValue {
  user: AuthUser | null;
  authStatus: AuthStatus;
  authError: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  hasProvider: boolean;
  refreshUser: () => Promise<void>;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const defaultAuthContext: AuthContextValue = {
  user: null,
  authStatus: 'unauthenticated',
  authError: null,
  isAuthenticated: false,
  isLoading: false,
  hasProvider: false,
  refreshUser: async () => {},
  login: () => Promise.reject(new Error('AuthProvider is not mounted')),
  register: () => Promise.reject(new Error('AuthProvider is not mounted')),
  logout: async () => {},
};

export const AuthContext = createContext<AuthContextValue>(defaultAuthContext);

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
