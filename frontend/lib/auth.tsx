"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, clearToken, getToken, saveToken } from "@/lib/api";
import type { ApiUserResponse, User } from "@/lib/types";
import { MascotLoading } from "@/components/mascot-loading";
import { useI18n } from "@/lib/i18n";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  sessionError: string | null;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

let localSession: Promise<ApiUserResponse> | null = null;

function claimLocalSession() {
  if (!localSession) {
    localSession = api.startLocalSession().then((result) => {
      saveToken(result.token);
      return result;
    }).catch((error) => {
      localSession = null;
      throw error;
    });
  }
  return localSession;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const refresh = async () => {
    setLoading(true);
    try {
      if (getToken()) {
        try {
          const result = await api.me();
          saveToken(result.token);
          setUser(result.user);
          setSessionError(null);
          return;
        } catch (error) {
          const message = error instanceof Error ? error.message : "";
          const rejected = message === "go login bro" || message === "User not found" || /\(401\)|\(404\)/.test(message);
          if (!rejected) throw error;
          clearToken();
        }
      }
      const result = await claimLocalSession();
      setUser(result.user);
      setSessionError(null);
    } catch (error) {
      setUser(null);
      setSessionError(error instanceof Error ? error.message : "Could not start a session");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, sessionError, refresh }}>
      {children}
    </AuthContext.Provider>
  );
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
  const { user, loading, sessionError, refresh } = useAuth();
  const { t } = useI18n();
  if (loading || !user) {
    if (!loading && sessionError) {
      return (
        <div className="tp-desk grid min-h-[50vh] place-items-center px-6 text-center">
          <div>
            <p className="mb-4">{sessionError}</p>
            <button type="button" className="tp-btn" onClick={() => void refresh()}>
              {t("common.ok")}
            </button>
          </div>
        </div>
      );
    }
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
