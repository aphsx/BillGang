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
import { ArrowLeft, Check, Plus, QrCode, Receipt } from "lucide-react";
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

/** Summary page marks shared / non-member viewers so the shell skips assign back-nav and stepper. */
export function SummaryViewOnly({ active }: { active: boolean }) {
  const setViewOnly = useContext(SummaryViewOnlyContext);
  useLayoutEffect(() => {
    if (!setViewOnly) return;
    setViewOnly(active);
    return () => setViewOnly(false);
  }, [active, setViewOnly]);
  return null;
}

/** Mount page-specific header actions without replacing the header. */
export function HeaderActions({ children }: { children: ReactNode }) {
  const setActions = useContext(HeaderActionsContext);
  useLayoutEffect(() => {
    if (!setActions) return;
    setActions(children);
    return () => setActions(null);
  }, [children, setActions]);
  return null;
}

type BillStep = "items" | "assign" | "summary";

type Shell =
  | { kind: "home"; protect: true }
  | {
      kind: "back";
      href: string;
      protect: boolean;
      summary?: boolean;
      billId?: string;
      step?: BillStep;
    };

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
  if (page === "ocr") return { kind: "back", href: `/bills/${billId}/items`, protect: true, billId };
  if (page === "items") return { kind: "back", href: "/", protect: true, billId, step: "items" };
  if (page === "assign") {
    return { kind: "back", href: `/bills/${billId}/items`, protect: true, billId, step: "assign" };
  }
  if (page === "invite" || page === "paid") {
    return { kind: "back", href: `/bills/${billId}/summary`, protect: true, billId };
  }
  return {
    kind: "back",
    href: `/bills/${billId}/assign`,
    protect: false,
    summary: true,
    billId,
    step: "summary",
  };
}

function LangButton() {
  const { locale, setLocale } = useI18n();
  return (
    <button
      type="button"
      onClick={() => setLocale(locale === "th" ? "en" : "th")}
      className="inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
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
      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white pl-1 pr-2.5 text-xs font-medium text-slate-700 no-underline transition-colors hover:bg-slate-50"
      aria-label={t("profile.title")}
      title={user.display_name || t("profile.title")}
    >
      <span className="grid h-6 w-6 shrink-0 place-items-center overflow-hidden rounded-full bg-blue-50 text-[11px] font-semibold text-blue-700">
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

function TopBar({
  left,
  actions,
}: {
  left: ReactNode;
  actions: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-14 w-full max-w-md items-center justify-between gap-3 px-4">
        {left}
        <nav className="flex items-center gap-2" aria-label="main">
          <LangButton />
          {actions}
        </nav>
      </div>
    </header>
  );
}

function ShellLeft({ shell, viewOnly }: { shell: Shell; viewOnly: boolean }) {
  const { t } = useI18n();

  if (shell.kind === "home") {
    return (
      <Link href="/" className="inline-flex items-center gap-2 text-slate-900 no-underline">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-white">
          <Receipt size={17} strokeWidth={2.2} />
        </span>
        <span className="text-base font-bold tracking-tight">BillGang</span>
      </Link>
    );
  }

  const href = shell.summary && viewOnly ? "/" : shell.href;
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 rounded-lg py-1 pr-2 text-sm font-medium text-slate-700 no-underline transition-colors hover:text-slate-900"
    >
      <ArrowLeft size={16} />
      <span>{t("common.back")}</span>
    </Link>
  );
}

function BillStepper({ billId, current }: { billId: string; current: BillStep }) {
  const { locale } = useI18n();
  const steps: { id: BillStep; label: string; href: string }[] = [
    {
      id: "items",
      label: locale === "th" ? "รายการ" : "Items",
      href: `/bills/${billId}/items`,
    },
    {
      id: "assign",
      label: locale === "th" ? "แบ่งคน" : "Assign",
      href: `/bills/${billId}/assign`,
    },
    {
      id: "summary",
      label: locale === "th" ? "สรุปยอด" : "Summary",
      href: `/bills/${billId}/summary`,
    },
  ];
  const currentIndex = steps.findIndex((s) => s.id === current);

  return (
    <div className="sticky top-14 z-30 border-b border-slate-200 bg-white">
      <nav
        className="mx-auto grid w-full max-w-md grid-cols-3 gap-1 px-4 py-2"
        aria-label="Bill workflow steps"
      >
        {steps.map((step, index) => {
          const isCurrent = index === currentIndex;
          const isDone = index < currentIndex;
          return (
            <Link
              key={step.id}
              href={step.href}
              aria-current={isCurrent ? "step" : undefined}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold no-underline transition-colors ${
                isCurrent
                  ? "bg-blue-50 text-blue-700"
                  : isDone
                    ? "text-slate-700 hover:bg-slate-50"
                    : "text-slate-400 hover:bg-slate-50 hover:text-slate-600"
              }`}
            >
              <span
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
                  isCurrent
                    ? "bg-blue-600 text-white"
                    : isDone
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-slate-100 text-slate-500"
                }`}
              >
                {isDone ? <Check size={12} strokeWidth={2.5} /> : index + 1}
              </span>
              <span className="truncate">{step.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function HomeBillTabs() {
  const { t } = useI18n();
  const { tab, setTab } = useHomeTab();

  return (
    <div className="sticky top-14 z-30 bg-slate-50/95 backdrop-blur-xs">
      <div className="mx-auto w-full max-w-md px-4 pb-2 pt-3">
        <div className="grid grid-cols-2 rounded-xl bg-slate-200/75 p-1" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "active"}
            className={`cursor-pointer rounded-lg py-2 text-sm font-semibold transition-all ${
              tab === "active"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
            onClick={() => setTab("active")}
          >
            {t("home.active")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "settled"}
            className={`cursor-pointer rounded-lg py-2 text-sm font-semibold transition-all ${
              tab === "settled"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
            onClick={() => setTab("settled")}
          >
            {t("home.settled")}
          </button>
        </div>
      </div>
    </div>
  );
}

function HomeBottomBar() {
  const { t, locale } = useI18n();
  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex w-full max-w-md items-center gap-2.5 px-4 py-3">
        <Link
          href="/join"
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 no-underline transition-colors hover:bg-slate-50"
        >
          <QrCode size={16} />
          <span>{locale === "th" ? "เข้าร่วม" : "Join"}</span>
        </Link>
        <Link
          href="/bills/new"
          className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white no-underline shadow-xs transition-colors hover:bg-blue-700"
        >
          <Plus size={17} strokeWidth={2.3} />
          <span>{t("home.createNewBill")}</span>
        </Link>
      </div>
    </div>
  );
}

export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const shell = resolveShell(pathname);
  const [actions, setActions] = useState<ReactNode>(null);
  const [homeTab, setHomeTab] = useState<HomeTab>("active");
  const [summaryViewOnly, setSummaryViewOnly] = useState(false);

  const showStepper =
    shell?.kind === "back" && shell.billId && shell.step && !(shell.summary && summaryViewOnly);

  const framed = shell ? (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar
        left={<ShellLeft shell={shell} viewOnly={summaryViewOnly} />}
        actions={
          <>
            {shell.kind === "home" ? <HomeProfileLink /> : null}
            {actions}
          </>
        }
      />
      {shell.kind === "home" ? <HomeBillTabs /> : null}
      {showStepper && shell.billId && shell.step ? (
        <BillStepper billId={shell.billId} current={shell.step} />
      ) : null}
      {shell.protect ? (
        <Protected fallback={<MascotLoading fullScreen={false} />}>{children}</Protected>
      ) : (
        children
      )}
      {shell.kind === "home" ? <HomeBottomBar /> : null}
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
