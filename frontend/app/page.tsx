"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Protected, useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { Bill } from "@/lib/types";

function Dashboard() {
  const { user } = useAuth();
  const { t, formatDate, formatMembers, locale, setLocale } = useI18n();
  const [bills, setBills] = useState<Bill[]>([]);
  const [tab, setTab] = useState<"active" | "settled">("active");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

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
      setMenuOpenId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("home.deleteBillFailed"));
    }
  }

  const visible = bills.filter((bill) =>
    tab === "active" ? bill.status !== "settled" : bill.status === "settled",
  );

  return (
    <div className="tp-desk min-h-screen">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col px-4 pb-24 pt-4">
        <header className="mb-5 flex items-center justify-between gap-3">
          <Link href="/" className="logo-word text-inherit" style={{ fontSize: "20px" }}>
            BILLGANG
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLocale(locale === "th" ? "en" : "th")}
              className="tp-link cursor-pointer text-xs"
              title={locale === "th" ? "English" : "ไทย"}
            >
              {locale === "th" ? "EN" : "ไทย"}
            </button>
            <Link
              href="/join"
              className="tp-link text-xs"
            >
              {t("home.joinBill")}
            </Link>
            <Link
              href="/profile"
              className="tp-link text-xs"
              aria-label={t("profile.title")}
            >
              {user?.display_name || t("profile.title")}
            </Link>
          </div>
        </header>

        <div className="mb-4 flex border-b-2 border-dashed border-[var(--rule)]">
          <button
            type="button"
            className={`flex-1 pb-2.5 text-sm font-bold transition-colors ${
              tab === "active"
                ? "border-b-2 border-[var(--accent)] text-[var(--accent)]"
                : "text-[var(--on-desk-faded)]"
            }`}
            onClick={() => setTab("active")}
          >
            {t("home.active")}
          </button>
          <button
            type="button"
            className={`flex-1 pb-2.5 text-sm font-bold transition-colors ${
              tab === "settled"
                ? "border-b-2 border-[var(--accent)] text-[var(--accent)]"
                : "text-[var(--on-desk-faded)]"
            }`}
            onClick={() => setTab("settled")}
          >
            {t("home.settled")}
          </button>
        </div>

        {error && (
          <div className="tp-alert tp-alert-error mb-3" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid min-h-48 place-items-center">
            <div
              className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--rule)] border-t-[var(--accent)]"
              aria-label="loading"
            />
          </div>
        ) : visible.length === 0 ? (
          <div
            className="tp-slip tp-tear-bot tp-center"
            style={{ padding: "28px 20px" }}
          >
            <p className="body" style={{ margin: 0 }}>
              {tab === "active" ? t("home.createFirstBillDesc") : t("home.noBillsHere")}
            </p>
          </div>
        ) : (
          <ul className="grid gap-3">
            {visible.map((bill) => {
              const menuOpen = menuOpenId === bill.id;
              return (
                <li key={bill.id} className="relative">
                  <article
                    className="tp-slip tp-tear-bot"
                    style={{ padding: "14px 16px" }}
                  >
                    <div className="flex items-start gap-3">
                      <Link
                        href={`/bills/${bill.id}/summary`}
                        className="min-w-0 flex-1 text-inherit"
                      >
                        <h2
                          className="truncate font-bold"
                          style={{ fontSize: "16px", margin: 0, lineHeight: 1.3 }}
                        >
                          {bill.name}
                        </h2>
                        <p
                          className="tp-soft mt-1"
                          style={{ fontSize: "12px", margin: 0 }}
                        >
                          {formatMembers(bill.member_count || 1)}
                          {" · "}
                          {formatDate(bill.date)}
                          {bill.receipt_total != null && (
                            <>
                              {" · "}
                              <span className="tp-num text-[var(--ink)]">
                                ฿{Number(bill.receipt_total).toLocaleString()}
                              </span>
                            </>
                          )}
                        </p>
                      </Link>

                      <button
                        type="button"
                        className="tp-link shrink-0 cursor-pointer"
                        style={{ fontSize: "13px", padding: "2px 4px" }}
                        aria-label={t("summary.billActions")}
                        onClick={() =>
                          setMenuOpenId(menuOpen ? null : bill.id)
                        }
                      >
                        ···
                      </button>
                    </div>

                    {menuOpen && (
                      <div
                        className="absolute right-3 top-12 z-20 grid min-w-36 border-2 border-[var(--ink)] bg-[var(--paper)]"
                        style={{ boxShadow: "4px 4px 0 var(--ink)" }}
                      >
                        <Link
                          className="px-3 py-2 text-left text-sm hover:bg-[var(--paper-shade)]"
                          href={`/bills/${bill.id}/items`}
                          onClick={() => setMenuOpenId(null)}
                        >
                          {t("home.editBill")}
                        </Link>
                        <Link
                          className="px-3 py-2 text-left text-sm hover:bg-[var(--paper-shade)]"
                          href={`/bills/${bill.id}/invite`}
                          onClick={() => setMenuOpenId(null)}
                        >
                          {t("summary.inviteFriends")}
                        </Link>
                        <button
                          type="button"
                          className="px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                          onClick={() => void removeBill(bill.id)}
                        >
                          {t("home.deleteBill")}
                        </button>
                      </div>
                    )}
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </div>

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
