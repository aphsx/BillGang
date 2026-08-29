"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { api, clearToken, getToken, saveToken } from "@/lib/api";
import type { User } from "@/lib/types";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: (idToken: string) => Promise<void>;
  signUp: (data: Parameters<typeof api.register>[0]) => Promise<void>;
  signOut: () => void;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    try {
      const result = await api.me();
      setUser(result.user);
      saveToken(result.token);
    } catch {
      clearToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const value: AuthContextValue = {
    user,
    loading,
    signIn: async (email, password) => {
      const result = await api.login(email, password);
      saveToken(result.token);
      setUser(result.user);
    },
    signInWithGoogle: async (idToken) => {
      const result = await api.googleLogin(idToken);
      saveToken(result.token);
      setUser(result.user);
    },
    signUp: async (data) => {
      const result = await api.register(data);
      saveToken(result.token);
      setUser(result.user);
    },
    signOut: () => {
      clearToken();
      setUser(null);
    },
    refresh,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}

export function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  useEffect(() => {
    if (!loading && !user) window.location.href = "/login";
  }, [loading, user]);
  if (loading || !user) return <div className="grid min-h-screen place-items-center"><span className="h-7 w-7 animate-spin rounded-full border-[3px] border-soft border-t-blue" /></div>;
  return <>{children}</>;
}
