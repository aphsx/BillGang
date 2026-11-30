"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api, clearToken, getToken, saveToken } from "@/lib/api";
import type { ApiUserResponse, User } from "@/lib/types";
import { MascotLoading } from "@/components/mascot-loading";
import { useI18n } from "@/lib/i18n";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  sessionError: string | null;
  refresh: () => Promise<void>;
  /** Optimistic local user patch; does not hit the network. */
  patchUser: (patch: Partial<User>) => void;
  /** Claim a local guest session when a protected action needs one. */
  ensureSession: () => Promise<User>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

let localSession: Promise<ApiUserResponse> | null = null;

function claimLocalSession() {
  if (!localSession) {
    localSession = api
      .startLocalSession()
      .then((result) => {
        saveToken(result.token);
        return result;
      })
      .catch((error) => {
        localSession = null;
        throw error;
      });
  }
  return localSession;
}

/** Auto guest accounts created by POST /auth/local. */
export function isLocalGuest(user: User | null | undefined) {
  return Boolean(user?.email?.endsWith("@billgang.local"));
}

function isPublicSummaryPath() {
  if (typeof window === "undefined") return false;
  return /^\/bills\/[^/]+\/summary\/?$/.test(window.location.pathname);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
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
          const rejected =
            message === "go login bro" ||
            message === "User not found" ||
            /\(401\)|\(404\)/.test(message);
          if (!rejected) throw error;
          clearToken();
        }
      }

      // Shared summary links: open without creating a guest account.
      if (isPublicSummaryPath()) {
        setUser(null);
        setSessionError(null);
        return;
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
  }, []);

  const ensureSession = useCallback(async () => {
    if (user) return user;
    if (getToken()) {
      try {
        const result = await api.me();
        saveToken(result.token);
        setUser(result.user);
        setSessionError(null);
        return result.user;
      } catch {
        clearToken();
      }
    }
    const result = await claimLocalSession();
    setUser(result.user);
    setSessionError(null);
    setLoading(false);
    return result.user;
  }, [user]);

  const patchUser = useCallback((patch: Partial<User>) => {
    setUser((current) => (current ? { ...current, ...patch } : current));
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <AuthContext.Provider
      value={{ user, loading, sessionError, refresh, patchUser, ensureSession }}
    >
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
  const { user, loading, sessionError, refresh, ensureSession } = useAuth();
  const { t } = useI18n();
  const [ensuring, setEnsuring] = useState(false);

  // Summary visits skip local session; claim one when entering protected routes.
  useEffect(() => {
    if (loading || user || sessionError || ensuring) return;
    setEnsuring(true);
    void ensureSession()
      .catch(() => undefined)
      .finally(() => setEnsuring(false));
  }, [ensuring, ensureSession, loading, sessionError, user]);

  if (loading || ensuring || !user) {
    if (!loading && !ensuring && sessionError) {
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
