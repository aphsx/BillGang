"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CalendarDays, MoreVertical, Receipt, Users } from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { MascotLoading } from "@/components/mascot-loading";
import { useHomeTab } from "@/components/app-frame";
import type { Bill } from "@/lib/types";

function BillThumbnail({ imageUrl }: { imageUrl?: string | null }) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 text-blue-600">
      {imageUrl && !imageFailed ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          className="h-full w-full object-cover"
          src={imageUrl}
          alt=""
          onError={() => setImageFailed(true)}
        />
      ) : (
        <Receipt size={20} />
      )}
    </div>
  );
}

function Dashboard() {
  const { t, locale, formatDate, formatMembers } = useI18n();
  const { tab } = useHomeTab();
  const [bills, setBills] = useState<Bill[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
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
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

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
    <main className="mx-auto flex min-h-[calc(100dvh-116px)] w-full max-w-md flex-col px-4 pb-24 pt-2">
      {error && (
        <div
          className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          role="alert"
        >
          {error}
        </div>
      )}

      {loading ? (
        <MascotLoading fullScreen={false} />
      ) : visible.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center shadow-2xs">
          <div className="mb-3 grid h-12 w-12 place-items-center rounded-xl bg-slate-100 text-slate-400">
            <Receipt size={22} />
          </div>
          <p className="m-0 text-sm font-semibold text-slate-900">
            {tab === "active"
              ? locale === "th"
                ? "ยังไม่มีบิลที่กำลังดำเนินการ"
                : "No active bills yet"
              : locale === "th"
                ? "ยังไม่มีบิลที่เคลียร์แล้ว"
                : "No settled bills yet"}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {tab === "active" ? t("home.createFirstBillDesc") : t("home.noBillsHere")}
          </p>
        </div>
      ) : (
        <ul className="m-0 grid list-none gap-2.5 p-0">
          {visible.map((bill) => {
            const menuOpen = menuOpenId === bill.id;
            const settled = bill.status === "settled";
            return (
              <li
                key={bill.id}
                className="relative w-full"
                style={{ zIndex: menuOpen ? 50 : 1 }}
              >
                <article className="w-full rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs transition-colors hover:border-slate-300">
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/bills/${bill.id}/summary`}
                      className="flex min-w-0 flex-1 items-center gap-3 text-inherit no-underline"
                    >
                      <BillThumbnail imageUrl={bill.receipt_image_url} />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="flex items-center gap-2">
                          <h2 className="m-0 truncate text-sm font-semibold text-slate-900">
                            {bill.name}
                          </h2>
                        </div>
                        <div className="mt-1 flex flex-nowrap items-center gap-x-3 overflow-hidden text-xs text-slate-500">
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

                    <div className="relative flex shrink-0 items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          settled
                            ? "bg-slate-100 text-slate-600"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {settled ? t("home.settled") : t("home.active")}
                      </span>
                      <button
                        type="button"
                        className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                        aria-label={t("summary.billActions")}
                        onClick={() => setMenuOpenId(menuOpen ? null : bill.id)}
                      >
                        <MoreVertical size={17} />
                      </button>

                      {menuOpen && (
                        <>
                          <div
                            className="fixed inset-0 z-40"
                            onClick={() => setMenuOpenId(null)}
                          />
                          <div className="absolute right-0 top-9 z-50 grid min-w-40 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                            <Link
                              className="rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 no-underline hover:bg-slate-50"
                              href={`/bills/${bill.id}/items`}
                              onClick={() => setMenuOpenId(null)}
                            >
                              {t("home.editBill")}
                            </Link>
                            <Link
                              className="rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 no-underline hover:bg-slate-50"
                              href={`/bills/${bill.id}/assign`}
                              onClick={() => setMenuOpenId(null)}
                            >
                              {locale === "th" ? "แบ่งรายการ" : "Assign items"}
                            </Link>
                            <Link
                              className="rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 no-underline hover:bg-slate-50"
                              href={`/bills/${bill.id}/invite`}
                              onClick={() => setMenuOpenId(null)}
                            >
                              {t("summary.inviteFriends")}
                            </Link>
                            <div className="my-1 border-t border-slate-100" />
                            <button
                              type="button"
                              className="cursor-pointer rounded-lg px-3 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                              onClick={() => void removeBill(bill.id)}
                            >
                              {t("home.deleteBill")}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

export default function HomePage() {
  return <Dashboard />;
}
