"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, MoreVertical, Plus, Receipt, Users } from "lucide-react";
import { Avatar, Card, EmptyState, ErrorMessage, Logo } from "@/components/ui";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Protected, useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { Bill } from "@/lib/types";

function BillThumbnail({ imageUrl }: { imageUrl?: string | null }) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="grid h-12 w-12 place-items-center overflow-hidden rounded-2xl bg-soft text-blue">
      {imageUrl && !imageFailed ? (
        <img
          className="h-full w-full object-cover"
          src={imageUrl}
          alt="Receipt"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <Receipt size={22} />
      )}
    </div>
  );
}

function Dashboard() {
  const { user } = useAuth();
  const { t, formatDate, formatMembers } = useI18n();
  const [bills, setBills] = useState<Bill[]>([]);
  const [tab, setTab] = useState<"active" | "settled">("active");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [showActions, setShowActions] = useState<string | false>(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const billResult = await api.bills();
      setBills(billResult.bills);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("home.loadBillsFailed"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function removeBill(id: string) {
    if (!window.confirm(t("home.deleteBillConfirm"))) return;
    try {
      await api.deleteBill(id);
      setBills((current) => current.filter((bill) => bill.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("home.deleteBillFailed"));
    }
  }

  const visible = bills.filter((bill) =>
    tab === "active" ? bill.status !== "settled" : bill.status === "settled",
  );

  return (
    <div className="min-h-screen w-full bg-bg">
      <header className="flex h-16 items-center justify-between bg-bg px-5">
        <Logo />
        <div className="flex items-center gap-2.5">
          <LanguageSwitcher />
          <Link href="/profile" aria-label={t("profile.title")}>
            <Avatar user={user || undefined} />
          </Link>
        </div>
      </header>

      <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
        <div className="-mx-5 mb-4 flex border-b border-line px-5">
          <button
            type="button"
            className={`relative inline-flex flex-1 items-center justify-center gap-1.5 border-0 bg-transparent pb-3 font-bold text-muted transition-colors ${
              tab === "active"
                ? "text-blue after:absolute after:-bottom-px after:left-0 after:right-0 after:h-1 after:bg-blue"
                : "hover:text-ink"
            }`}
            onClick={() => setTab("active")}
          >
            {t("home.active")}
          </button>
          <button
            type="button"
            className={`relative inline-flex flex-1 items-center justify-center gap-1.5 border-0 bg-transparent pb-3 font-bold text-muted transition-colors ${
              tab === "settled"
                ? "text-blue after:absolute after:-bottom-px after:left-0 after:right-0 after:h-1 after:bg-blue"
                : "hover:text-ink"
            }`}
            onClick={() => setTab("settled")}
          >
            {t("home.settled")}
          </button>
        </div>

        {error && <ErrorMessage>{error}</ErrorMessage>}

        {loading ? (
          <div className="grid min-h-64 place-items-center">
            <span className="h-7 w-7 animate-spin rounded-full border-2 border-soft border-t-blue" />
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            title={tab === "active" ? undefined : t("home.noBillsHere")}
            text=""
            href={tab === "active" ? "/bills/new" : undefined}
            action={t("home.createFirstBill")}
          />
        ) : (
          <div className="grid gap-3">
            {visible.map((bill) => (
              <Card className="p-3.5" key={bill.id}>
                <div className="flex items-center gap-3">
                  <Link
                    className="flex min-w-0 flex-1 items-center gap-3"
                    href={`/bills/${bill.id}/summary`}
                  >
                    <BillThumbnail imageUrl={bill.receipt_image_url} />
                    <div className="min-w-0 flex-1">
                      <h3 className="mb-1 truncate text-base">{bill.name}</h3>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Users size={13} /> {formatMembers(bill.member_count || 1)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays size={13} /> {formatDate(bill.date)}
                        </span>
                      </div>
                    </div>
                  </Link>
                  <div className="relative flex shrink-0 items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        bill.status === "settled" ? "bg-slate-300" : "bg-green"
                      }`}
                      title={bill.status === "settled" ? t("home.settled") : t("home.active")}
                    />
                    <button
                      type="button"
                      className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-white text-muted transition-colors hover:text-ink"
                      title={t("summary.billActions")}
                      onClick={() =>
                        setShowActions(showActions === bill.id ? false : bill.id)
                      }
                    >
                      <MoreVertical size={18} />
                    </button>
                    {showActions === bill.id && (
                      <div className="absolute right-0 top-10 z-10 grid min-w-32 rounded-xl border border-line bg-white p-1 shadow-md">
                        <Link
                          className="px-3 py-2 text-left text-sm hover:bg-slate-50"
                          href={`/bills/${bill.id}/items`}
                        >
                          {t("home.editBill")}
                        </Link>
                        <button
                          type="button"
                          className="px-3 py-2 text-left text-sm text-red hover:bg-red-50"
                          onClick={() => void removeBill(bill.id)}
                        >
                          {t("home.deleteBill")}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-6 z-10 mx-auto flex w-full max-w-md justify-end px-5">
        <button
          type="button"
          className="grid h-14 w-14 place-items-center rounded-full border-0 bg-blue text-white shadow-lg transition-transform active:scale-95"
          aria-label={t("home.createNewBill")}
          onClick={() => setShowActions(showActions === "new" ? false : "new")}
        >
          <Plus size={26} />
        </button>
      </div>

      {showActions === "new" && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/35 backdrop-blur-xs"
          onClick={() => setShowActions(false)}
        >
          <div
            className="absolute inset-x-0 bottom-0 mx-auto w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl animate-in slide-in-from-bottom"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-5 h-1 w-10 rounded-sm bg-slate-300" />
            <h2 className="text-xl font-bold">{t("home.whatWouldYouLikeToDo")}</h2>
            <Link
              className="mt-4 flex w-full items-center gap-3.5 rounded-2xl border border-blue/15 bg-white p-4 text-left transition-colors hover:border-blue hover:bg-blue/5"
              href="/bills/new"
            >
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue/10 text-blue">
                <Plus size={24} />
              </span>
              <span>
                <strong className="block text-ink">{t("home.createNewBill")}</strong>
                <span className="mt-0.5 block text-sm text-muted">
                  {t("home.createNewBillDesc")}
                </span>
              </span>
            </Link>
            <Link
              className="mt-3 flex w-full items-center gap-3.5 rounded-2xl border border-blue/15 bg-white p-4 text-left transition-colors hover:border-blue hover:bg-blue/5"
              href="/join"
            >
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue/10 text-blue">
                <Users size={24} />
              </span>
              <span>
                <strong className="block text-ink">{t("home.joinBill")}</strong>
                <span className="mt-0.5 block text-sm text-muted">
                  {t("home.joinBillDesc")}
                </span>
              </span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <Protected>
      <Dashboard />
    </Protected>
  );
}
