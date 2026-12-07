import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  clearSession,
  getStoredSession,
  loginRequest,
  saveSession,
  setOnUnauthorizedHandler
} from '../services/api';
import type { AuthSession } from '../types/domain';
import { AuthContext, type AuthContextValue } from './authContextValue';

export interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<AuthSession | null>(() =>
    getStoredSession()
  );

  const logout = useCallback((): void => {
    clearSession();
    setSession(null);
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthSession> => {
      const nextSession = await loginRequest(email, password);
      saveSession(nextSession);
      setSession(nextSession);
      return nextSession;
    },
    []
  );

  useEffect(() => {
    setOnUnauthorizedHandler(logout);
    return () => {
      setOnUnauthorizedHandler(null);
    };
  }, [logout]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: Boolean(session?.token && session?.user),
      login,
      logout
    }),
    [session, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
