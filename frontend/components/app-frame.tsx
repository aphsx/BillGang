"use client";

import Link from "next/link";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { usePathname } from "next/navigation";
import { Protected, useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { shortName } from "@/components/ui";
import { MascotLoading } from "@/components/mascot-loading";

const HeaderActionsContext = createContext<Dispatch<SetStateAction<ReactNode>> | null>(null);

/** Mount page-specific printer-bar actions (e.g. Items "Done") without replacing the bar. */
export function HeaderActions({ children }: { children: ReactNode }) {
  const setActions = useContext(HeaderActionsContext);
  useLayoutEffect(() => {
    if (!setActions) return;
    setActions(children);
    return () => setActions(null);
  }, [children, setActions]);
  return null;
}

const paperBtn = {
  minHeight: "32px",
  padding: "0 10px",
  fontSize: "12px",
  boxShadow: "none",
} as const;

const backLinkStyle = {
  color: "var(--on-slot)",
  fontFamily: "var(--font-mono)",
  fontSize: "14px",
  textDecoration: "none",
} as const;

type Shell =
  | { kind: "home"; protect: true }
  | { kind: "back"; href: string; protect: boolean; summary?: boolean };

function resolveShell(pathname: string): Shell | null {
  if (pathname === "/") return { kind: "home", protect: true };
  if (pathname === "/profile" || pathname === "/bills/new") {
    return { kind: "back", href: "/", protect: true };
  }
  const billMatch = pathname.match(/^\/bills\/([^/]+)\/(items|assign|summary|invite|paid)$/);
  if (!billMatch) return null;
  const billId = billMatch[1];
  const page = billMatch[2];
  if (page === "items") return { kind: "back", href: "/", protect: true };
  if (page === "assign") return { kind: "back", href: `/bills/${billId}/items`, protect: true };
  if (page === "invite" || page === "paid") {
    return { kind: "back", href: `/bills/${billId}/summary`, protect: true };
  }
  return { kind: "back", href: `/bills/${billId}/assign`, protect: false, summary: true };
}

function LangButton() {
  const { locale, setLocale } = useI18n();
  return (
    <button
      type="button"
      onClick={() => setLocale(locale === "th" ? "en" : "th")}
      className="tp-btn tp-btn-paper"
      style={paperBtn}
      title={locale === "th" ? "English" : "ไทย"}
    >
      {locale === "th" ? "EN" : "ไทย"}
    </button>
  );
}

function HomeProfileLink() {
  const { user } = useAuth();
  const { t } = useI18n();
  if (!user) return null;
  return (
    <Link
      href="/profile"
      className="tp-btn tp-btn-paper"
      aria-label={t("profile.title")}
      title={user.display_name || t("profile.title")}
      style={{
        minHeight: "32px",
        padding: "0 8px 0 4px",
        gap: "6px",
        fontSize: "12px",
        boxShadow: "none",
      }}
    >
      <span
        className="grid h-6 w-6 shrink-0 place-items-center overflow-hidden font-bold"
        style={{
          border: "2px solid var(--ink)",
          background: "var(--paper-shade)",
          color: "var(--ink)",
          fontSize: "11px",
          lineHeight: 1,
        }}
      >
        {user.avatar_url ? (
          <img src={user.avatar_url} alt="" className="h-full w-full object-cover" />
        ) : (
          shortName(user).slice(0, 1).toUpperCase()
        )}
      </span>
      <span className="max-w-20 truncate">{user.display_name?.split(/\s+/)[0] || t("profile.title")}</span>
    </Link>
  );
}

function PrinterBar({
  left,
  actions,
}: {
  left: ReactNode;
  actions: ReactNode;
}) {
  return (
    <header className="tp-printer sticky top-0 z-40 w-full">
      <div
        className="tp-printer-in mx-auto w-full max-w-md"
        style={{ padding: "12px 16px 14px", minHeight: 58 }}
      >
        {left}
        <nav className="tp-nav" style={{ gap: "8px" }} aria-label="main">
          <LangButton />
          {actions}
        </nav>
      </div>
    </header>
  );
}

function ShellLeft({ shell }: { shell: Shell }) {
  const { user, loading } = useAuth();
  const { t, locale } = useI18n();

  if (shell.kind === "home") {
    return (
      <Link href="/" className="tp-brand" style={{ gap: "8px", color: "var(--on-slot)" }}>
        <span
          className="tp-sprite tp-clip-idle-wave"
          style={{
            ["--s" as string]: 0.4,
            filter: "brightness(0) invert(1)",
          }}
          aria-hidden="true"
        />
        <span className="logo-word" style={{ fontSize: "18px" }}>
          BILLGANG
        </span>
      </Link>
    );
  }

  if (shell.summary && !loading && !user) {
    return (
      <span className="tp-brand" style={{ color: "var(--on-slot)", fontFamily: "var(--font-mono)", fontSize: "14px" }}>
        BILLGANG · {locale === "th" ? "ดูอย่างเดียว" : "View only"}
      </span>
    );
  }

  return (
    <Link href={shell.href} className="tp-brand" style={backLinkStyle}>
      ← {t("common.back")}
    </Link>
  );
}

export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const shell = resolveShell(pathname);
  const [actions, setActions] = useState<ReactNode>(null);

  const framed = shell ? (
    <div className="tp-desk min-h-screen">
      <PrinterBar
        left={<ShellLeft shell={shell} />}
        actions={
          <>
            {shell.kind === "home" ? <HomeProfileLink /> : null}
            {actions}
          </>
        }
      />
      {shell.protect ? (
        <Protected fallback={<MascotLoading fullScreen={false} />}>{children}</Protected>
      ) : (
        children
      )}
    </div>
  ) : (
    children
  );

  return (
    <HeaderActionsContext.Provider value={setActions}>{framed}</HeaderActionsContext.Provider>
  );
}
