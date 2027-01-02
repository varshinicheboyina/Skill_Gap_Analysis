import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken, setUnauthorizedHandler } from '../lib/api';
import type { TokenResponse, User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    target_role?: string;
    experience_level?: string;
  }) => Promise<void>;
  startDemo: () => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(getStoredToken());
  const [loading, setLoading] = useState<boolean>(Boolean(getStoredToken()));

  const clearSession = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const existing = getStoredToken();
    if (!existing) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api.get<User>('/auth/me');
      setUser(me);
      setToken(existing);
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const applySession = (resp: TokenResponse, rememberMe = true) => {
    setStoredToken(resp.access_token, rememberMe);
    setToken(resp.access_token);
    setUser(resp.user);
  };

  const login = async (email: string, password: string, rememberMe = true) => {
    const resp = await api.post<TokenResponse>('/auth/login', {
      email: email.trim(),
      password,
      remember_me: rememberMe,
    });
    applySession(resp, rememberMe);
  };

  const register = async (payload: {
    full_name: string;
    email: string;
    password: string;
    target_role?: string;
    experience_level?: string;
  }) => {
    const resp = await api.post<TokenResponse>('/auth/register', {
      ...payload,
      full_name: payload.full_name.trim(),
      email: payload.email.trim(),
    });
    applySession(resp, true);
  };

  const startDemo = async () => {
    const resp = await api.post<TokenResponse>('/auth/demo');
    applySession(resp, false);
  };

  const logout = () => {
    // Best-effort stateless server notification; client always clears token immediately
    void api.post('/auth/logout').catch(() => {});
    clearSession();
  };

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, register, startDemo, logout, refreshUser, setUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
