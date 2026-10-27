"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { api, clearToken, getToken, saveToken } from "@/lib/api";
import type { User } from "@/lib/types";
import { MascotLoading } from "@/components/mascot-loading";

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

export function Protected({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && !user) router.push("/login");
  }, [loading, user, router]);
  if (loading || !user) {
    return (
      fallback ?? (
        <div className="tp-desk grid min-h-screen place-items-center">
          <MascotLoading fullScreen={false} />
        </div>
      )
    );
  }
  return <>{children}</>;
}
