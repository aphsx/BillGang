"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, MoreVertical, Receipt, Users } from "lucide-react";
import { shortName } from "@/components/ui";
import { Protected, useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { Bill } from "@/lib/types";

function BillThumbnail({ imageUrl }: { imageUrl?: string | null }) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div
      className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden"
      style={{ background: "var(--paper-shade)", color: "var(--accent)" }}
    >
      {imageUrl && !imageFailed ? (
        <img
          className="h-full w-full object-cover"
          src={imageUrl}
          alt=""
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
      <div className="sticky top-0 z-40">
        <header className="tp-printer w-full">
          <div
            className="tp-printer-in mx-auto w-full max-w-md"
            style={{ padding: "12px 16px 14px" }}
          >
            <Link
              href="/"
              className="tp-brand"
              style={{ gap: "8px", color: "var(--on-slot)" }}
            >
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
            <nav className="tp-nav" style={{ gap: "8px" }} aria-label="main">
              <button
                type="button"
                onClick={() => setLocale(locale === "th" ? "en" : "th")}
                className="tp-btn tp-btn-paper"
                style={{
                  minHeight: "32px",
                  padding: "0 10px",
                  fontSize: "12px",
                  boxShadow: "none",
                }}
                title={locale === "th" ? "English" : "ไทย"}
              >
                {locale === "th" ? "EN" : "ไทย"}
              </button>
              <Link
                href="/profile"
                className="tp-btn tp-btn-paper"
                aria-label={t("profile.title")}
                title={user?.display_name || t("profile.title")}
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
                  {user?.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    shortName(user || undefined).slice(0, 1).toUpperCase()
                  )}
                </span>
                <span className="max-w-20 truncate">
                  {user?.display_name?.split(/\s+/)[0] || t("profile.title")}
                </span>
              </Link>
            </nav>
          </div>
        </header>

        <div className="tp-desk px-4 pb-3 pt-4">
          <div className="mx-auto grid w-full max-w-md grid-cols-2 gap-3">
            <button
              type="button"
              className={`tp-slip tp-tear-bot w-full cursor-pointer text-center ${
                tab === "active" ? "" : "opacity-55"
              }`}
              style={{
                padding: "12px 10px",
                fontWeight: 700,
                fontSize: "14px",
                lineHeight: 1.2,
                color: tab === "active" ? "var(--accent)" : "var(--ink-faded)",
                filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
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
                padding: "12px 10px",
                fontWeight: 700,
                fontSize: "14px",
                lineHeight: 1.2,
                color: tab === "settled" ? "var(--accent)" : "var(--ink-faded)",
                filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
              }}
              onClick={() => setTab("settled")}
            >
              {t("home.settled")}
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col px-4 pb-24 pt-4">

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
          <ul className="m-0 grid list-none gap-5 p-0">
            {visible.map((bill) => {
              const menuOpen = menuOpenId === bill.id;
              return (
                <li
                  key={bill.id}
                  className="relative w-full"
                  style={{ zIndex: menuOpen ? 50 : 1 }}
                >
                  <article
                    className="tp-slip tp-tear-bot w-full"
                    style={{
                      padding: "12px 14px",
                      filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
                    }}
                  >
                    <div className="flex min-h-12 items-center gap-3">
                      <Link
                        href={`/bills/${bill.id}/summary`}
                        className="flex min-w-0 flex-1 items-center gap-3 text-inherit no-underline"
                      >
                        <BillThumbnail imageUrl={bill.receipt_image_url} />
                        <div className="min-w-0 flex-1 overflow-hidden">
                          <h2
                            className="truncate font-bold"
                            style={{
                              fontSize: "15px",
                              margin: "0 0 2px",
                              lineHeight: 1.25,
                            }}
                          >
                            {bill.name}
                          </h2>
                          <div
                            className="flex flex-nowrap items-center gap-x-3 overflow-hidden tp-soft"
                            style={{ fontSize: "12px", whiteSpace: "nowrap" }}
                          >
                            <span className="inline-flex shrink-0 items-center gap-1">
                              <Users size={13} />
                              {formatMembers(bill.member_count || 1)}
                            </span>
                            <span className="inline-flex min-w-0 items-center gap-1 truncate">
                              <CalendarDays size={13} className="shrink-0" />
                              {formatDate(bill.date)}
                            </span>
                          </div>
                        </div>
                      </Link>

                      <div className="relative flex shrink-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            background:
                              bill.status === "settled"
                                ? "var(--rule)"
                                : "#3fa66b",
                          }}
                          title={
                            bill.status === "settled"
                              ? t("home.settled")
                              : t("home.active")
                          }
                        />
                        <button
                          type="button"
                          className="grid h-8 w-8 shrink-0 place-items-center cursor-pointer border-2 border-[var(--ink)] bg-[var(--paper)] text-[var(--ink-faded)]"
                          aria-label={t("summary.billActions")}
                          onClick={() =>
                            setMenuOpenId(menuOpen ? null : bill.id)
                          }
                        >
                          <MoreVertical size={18} />
                        </button>

                        {menuOpen && (
                          <div
                            className="absolute right-0 top-10 z-50 grid min-w-36 border-2 border-[var(--ink)] bg-[var(--paper)] p-1"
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
                      </div>
                    </div>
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
