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

type HomeTab = "active" | "settled";

const HomeTabContext = createContext<{
  tab: HomeTab;
  setTab: (tab: HomeTab) => void;
}>({ tab: "active", setTab: () => {} });

export function useHomeTab() {
  return useContext(HomeTabContext);
}

const SummaryViewOnlyContext = createContext<Dispatch<SetStateAction<boolean>> | null>(null);

/** Summary page marks shared / non-member viewers so the shell skips assign back-nav. */
export function SummaryViewOnly({ active }: { active: boolean }) {
  const setViewOnly = useContext(SummaryViewOnlyContext);
  useLayoutEffect(() => {
    if (!setViewOnly) return;
    setViewOnly(active);
    return () => setViewOnly(false);
  }, [active, setViewOnly]);
  return null;
}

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
  if (pathname === "/profile" || pathname === "/bills/new" || pathname === "/join") {
    return { kind: "back", href: "/", protect: true };
  }
  if (pathname === "/bills/new/scan" || pathname === "/bills/new/manual") {
    return { kind: "back", href: "/bills/new", protect: true };
  }
  const billMatch = pathname.match(/^\/bills\/([^/]+)\/(items|assign|summary|invite|paid|ocr)$/);
  if (!billMatch) return null;
  const billId = billMatch[1];
  const page = billMatch[2];
  if (page === "ocr") return { kind: "back", href: `/bills/${billId}/items`, protect: true };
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
          /* eslint-disable-next-line @next/next/no-img-element */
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

function ShellLeft({
  shell,
  summaryViewOnly,
}: {
  shell: Shell;
  summaryViewOnly: boolean;
}) {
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

  // Shared summary viewers are auto-logged-in as a local guest, so !user never fires.
  // Use viewOnly from the summary page instead of sending them back to /assign (Forbidden).
  if (shell.summary && summaryViewOnly) {
    return (
      <Link href="/" className="tp-brand" style={backLinkStyle}>
        BILLGANG · {locale === "th" ? "ดูอย่างเดียว" : "View only"}
      </Link>
    );
  }

  return (
    <Link href={shell.href} className="tp-brand" style={backLinkStyle}>
      ← {t("common.back")}
    </Link>
  );
}

function HomeBillTabs() {
  const { t } = useI18n();
  const { tab, setTab } = useHomeTab();
  const tabStyle = {
    padding: "12px 10px",
    fontWeight: 700,
    fontSize: "14px",
    lineHeight: 1.2,
    filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
  } as const;

  return (
    <div className="sticky z-30" style={{ top: 58 }}>
      <div className="tp-desk px-4 pb-3 pt-4">
        <div className="mx-auto grid w-full max-w-md grid-cols-2 gap-3">
          <button
            type="button"
            className={`tp-slip tp-tear-bot w-full cursor-pointer text-center ${
              tab === "active" ? "" : "opacity-55"
            }`}
            style={{
              ...tabStyle,
              color: tab === "active" ? "var(--accent)" : "var(--ink-faded)",
            }}
            onClick={() => setTab("active")}
          >
            {t("home.active")}
          </button>
          <button
            type="button"
            className={`tp-slip tp-tear-bot w-full cursor-pointer text-center ${
              tab === "settled" ? "" : "opacity-55"
            }`}
            style={{
              ...tabStyle,
              color: tab === "settled" ? "var(--accent)" : "var(--ink-faded)",
            }}
            onClick={() => setTab("settled")}
          >
            {t("home.settled")}
          </button>
        </div>
      </div>
    </div>
  );
}

function CreateBillFab() {
  const { t } = useI18n();
  return (
    <Link
      href="/bills/new"
      className="tp-btn fixed bottom-6 left-1/2 z-30 w-[min(100%-2rem,28rem)] -translate-x-1/2"
      style={{
        minHeight: "48px",
        justifyContent: "center",
        fontSize: "15px",
      }}
    >
      {t("home.createNewBill")}
    </Link>
  );
}

export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const shell = resolveShell(pathname);
  const [actions, setActions] = useState<ReactNode>(null);
  const [homeTab, setHomeTab] = useState<HomeTab>("active");
  const [summaryViewOnly, setSummaryViewOnly] = useState(false);

  const framed = shell ? (
    <div className="tp-desk min-h-screen">
      <PrinterBar
        left={<ShellLeft shell={shell} summaryViewOnly={summaryViewOnly} />}
        actions={
          <>
            {shell.kind === "home" ? <HomeProfileLink /> : null}
            {actions}
          </>
        }
      />
      {shell.kind === "home" ? <HomeBillTabs /> : null}
      {shell.protect ? (
        <Protected fallback={<MascotLoading fullScreen={false} />}>{children}</Protected>
      ) : (
        children
      )}
      {shell.kind === "home" ? <CreateBillFab /> : null}
    </div>
  ) : (
    children
  );

  return (
    <HeaderActionsContext.Provider value={setActions}>
      <SummaryViewOnlyContext.Provider value={setSummaryViewOnly}>
        <HomeTabContext.Provider value={{ tab: homeTab, setTab: setHomeTab }}>
          {framed}
        </HomeTabContext.Provider>
      </SummaryViewOnlyContext.Provider>
    </HeaderActionsContext.Provider>
  );
}
