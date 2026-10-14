"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Protected, useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { Bill } from "@/lib/types";

function ThermalDashboard() {
  const { user } = useAuth();
  const { t, formatDate, formatMembers, locale, setLocale } = useI18n();
  const [bills, setBills] = useState<Bill[]>([]);
  const [tab, setTab] = useState<"active" | "settled">("active");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<"paper" | "night">("paper");
  const [showNewModal, setShowNewModal] = useState(false);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  useEffect(() => {
    const saved = (localStorage.getItem("billgang-theme") as "paper" | "night") || "paper";
    setTheme(saved);
    document.documentElement.setAttribute("data-theme", saved);
  }, []);

  const toggleTheme = () => {
    const next = theme === "paper" ? "night" : "paper";
    setTheme(next);
    localStorage.setItem("billgang-theme", next);
    document.documentElement.setAttribute("data-theme", next);
  };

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

  const activeBills = bills.filter((b) => b.status !== "settled");
  const settledBills = bills.filter((b) => b.status === "settled");
  const visible = tab === "active" ? activeBills : settledBills;

  return (
    <div className="tp-desk min-h-screen flex flex-col items-center">
      {/* 01. THE PRINTER BAR (Top Navigation) */}
      <header className="tp-printer w-full">
        <nav className="tp-printer-in" aria-label="แถบการนำทางหลัก">
          <Link href="/" className="tp-brand" aria-label="Billgang หน้าแรก">
            <img
              className="tp-px"
              src="/_blob/e4e78820dafe579cff72c34354bbfd46"
              alt="Billgang"
              width="150"
              height="36"
              style={{ width: "150px", height: "36px" }}
            />
          </Link>
          <div className="tp-nav">
            <button
              type="button"
              onClick={toggleTheme}
              className="tp-btn tp-btn-paper"
              style={{ minHeight: "36px", padding: "0 12px", fontSize: "13px" }}
              title="สลับธีมโต๊ะ"
            >
              {theme === "paper" ? "🌙 NIGHT" : "☀️ PAPER"}
            </button>
            <button
              type="button"
              onClick={() => setLocale(locale === "th" ? "en" : "th")}
              className="tp-btn tp-btn-paper"
              style={{ minHeight: "36px", padding: "0 12px", fontSize: "13px" }}
              title="เปลี่ยนภาษา"
            >
              {locale === "th" ? "EN" : "ไทย"}
            </button>
            <Link
              href="/profile"
              className="tp-btn tp-btn-paper"
              style={{ minHeight: "36px", padding: "0 12px", fontSize: "13px", display: "inline-flex", gap: "6px" }}
            >
              <img
                className="tp-head"
                src="/_blob/a1eb87b83e354904e6d06ed5a6e32cbe"
                alt=""
                width="20"
                height="20"
                style={{ width: "20px", height: "20px" }}
              />
              <span>{user?.display_name || "บัญชีของฉัน"}</span>
            </Link>
            <span
              className="tp-led"
              aria-hidden="true"
              title="สถานะเครื่องพิมพ์: พร้อมใช้งาน"
            />
          </div>
        </nav>
        <div className="tp-slot-gap" aria-hidden="true" />
      </header>

      {/* 02. DESK WORKSPACE */}
      <main className="w-full max-w-[860px] px-4 py-8 flex flex-col gap-8">
        
        {/* HERO RECEIPT: Quick Action & Overview */}
        <section className="tp-slip tp-tear-top tp-tear-bot tp-receipt" style={{ padding: "28px 28px 24px" }}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="logo-word" style={{ fontSize: "22px" }}>BILLGANG</div>
              <div className="tp-faded meta" style={{ fontSize: "12px", letterSpacing: "0.14em" }}>
                TERMINAL · {user?.display_name ? `คุณ ${user.display_name}` : "DESK OWNER"}
              </div>
            </div>
            
            {/* Action Buttons on Desk */}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="tp-btn"
                style={{ minHeight: "44px", padding: "0 20px", fontSize: "15px" }}
              >
                + สร้างบิลใหม่ (NEW BILL)
              </button>
              <Link
                href="/join"
                className="tp-btn tp-btn-paper"
                style={{
                  minHeight: "44px",
                  padding: "0 18px",
                  fontSize: "15px",
                  border: "2px solid var(--ink)",
                  boxShadow: "none",
                }}
              >
                เข้าร่วมบิลเพื่อน (JOIN)
              </Link>
            </div>
          </div>

          <hr className="tp-dash" style={{ margin: "16px 0 14px" }} />

          {/* Quick Stats Banner */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-1">
            <div className="tp-flow" style={{ gap: "2px" }}>
              <span className="label tp-faded" style={{ fontSize: "11px" }}>บิลที่กำลังหาร (ACTIVE)</span>
              <span className="amount-xl" style={{ fontSize: "32px", color: "var(--accent)" }}>
                {activeBills.length}
              </span>
            </div>
            <div className="tp-flow" style={{ gap: "2px" }}>
              <span className="label tp-faded" style={{ fontSize: "11px" }}>บิลที่จ่ายครบ (SETTLED)</span>
              <span className="amount-xl" style={{ fontSize: "32px" }}>
                {settledBills.length}
              </span>
            </div>
            <div className="col-span-2 sm:col-span-1 tp-flow" style={{ gap: "2px" }}>
              <span className="label tp-faded" style={{ fontSize: "11px" }}>สถานะโต๊ะ (SYSTEM)</span>
              <span className="label tp-accent" style={{ fontSize: "13px", marginTop: "8px" }}>
                ● READY TO SPLIT
              </span>
            </div>
          </div>
        </section>

        {/* 03. BILL LIST SECTION */}
        <section className="tp-flow" style={{ gap: "16px" }}>
          {/* Tabs Filter */}
          <div className="flex items-center justify-between border-b-2 border-dashed border-[var(--rule)] pb-3">
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setTab("active")}
                className={`label cursor-pointer pb-1 transition-none ${
                  tab === "active"
                    ? "border-b-2 border-[var(--accent)] text-[var(--accent)] font-bold"
                    : "text-[var(--on-desk-faded)] hover:text-[var(--on-desk)]"
                }`}
                style={{ fontSize: "14px", letterSpacing: "0.1em" }}
              >
                บิลที่ยังไม่เสร็จ ({activeBills.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("settled")}
                className={`label cursor-pointer pb-1 transition-none ${
                  tab === "settled"
                    ? "border-b-2 border-[var(--accent)] text-[var(--accent)] font-bold"
                    : "text-[var(--on-desk-faded)] hover:text-[var(--on-desk)]"
                }`}
                style={{ fontSize: "14px", letterSpacing: "0.1em" }}
              >
                ประวัติจ่ายแล้ว ({settledBills.length})
              </button>
            </div>

            <span className="meta tp-faded hidden sm:inline" style={{ fontSize: "12px" }}>
              {visible.length} SLIPS ON DESK
            </span>
          </div>

          {error && (
            <div className="tp-alert tp-alert-error" role="alert">
              <span className="font-bold">[ข้อผิดพลาด]:</span> {error}
            </div>
          )}

          {/* Loading State */}
          {loading ? (
            <div className="tp-slip tp-tear-bot flex flex-col items-center justify-center py-16 gap-3">
              <div className="tp-sprite tp-clip-calculating" role="img" aria-label="กำลังโหลดรายการบิล" />
              <div className="meta tp-faded">กำลังอ่านข้อมูลใบเสร็จบนโต๊ะ...</div>
            </div>
          ) : visible.length === 0 ? (
            /* Empty State */
            <div className="tp-slip tp-tear-top tp-tear-bot tp-receipt flex flex-col items-center text-center py-12 px-6 gap-3">
              <div
                className="tp-sprite tp-clip-idle-think"
                role="img"
                aria-label="เพนกวินบิลยังว่าง"
              />
              <h2 className="h3" style={{ fontSize: "20px", margin: "4px 0" }}>
                {tab === "active" ? "ยังไม่มีบิลที่เปิดอยู่บนโต๊ะ" : "ยังไม่มีประวัติบิลที่ชำระครบ"}
              </h2>
              <p className="body tp-soft" style={{ maxWidth: "340px", fontSize: "14px", margin: 0 }}>
                {tab === "active"
                  ? "ถ่ายรูปใบเสร็จเพื่อเริ่มหารตามที่กินจริง หรือชวนเพื่อนมาช่วยกันเลือกเมนูได้เลย"
                  : "เมื่อเพื่อนทุกคนชำระเงินครบ บิลจะถูกย้ายมาเก็บที่นี่โดยอัตโนมัติ"}
              </p>
              {tab === "active" && (
                <button
                  type="button"
                  onClick={() => setShowNewModal(true)}
                  className="tp-btn mt-3"
                  style={{ minHeight: "44px", padding: "0 22px", fontSize: "15px" }}
                >
                  + เริ่มสร้างบิลแรกของคุณ
                </button>
              )}
            </div>
          ) : (
            /* Bill Cards Grid (Thermal Slips) */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {visible.map((bill) => {
                const isSettled = bill.status === "settled";
                const isMenuOpen = menuOpenId === bill.id;

                return (
                  <article
                    key={bill.id}
                    className="tp-slip tp-tear-bot tp-receipt flex flex-col justify-between"
                    style={{
                      padding: "24px 24px 18px",
                      position: "relative",
                      minHeight: "190px",
                    }}
                  >
                    <div>
                      {/* Slip Card Top Row */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="meta tp-faded" style={{ fontSize: "11px", letterSpacing: "0.12em" }}>
                            RECEIPT #{bill.id.slice(0, 6).toUpperCase()}
                          </div>
                          <Link
                            href={`/bills/${bill.id}/summary`}
                            className="hover:underline"
                          >
                            <h3
                              className="font-bold truncate mt-1 text-[var(--ink)]"
                              style={{ fontSize: "18px", lineHeight: "1.3" }}
                              title={bill.name}
                            >
                              {bill.name}
                            </h3>
                          </Link>
                        </div>

                        {/* Status Stamp / Tag */}
                        {isSettled ? (
                          <img
                            className="tp-stamp"
                            src="/_blob/66cc532f2036c1f98d69331df612406c"
                            alt="จ่ายแล้ว"
                            width="68"
                            height="35"
                            style={{ width: "68px", height: "35px" }}
                          />
                        ) : (
                          <img
                            className="tp-stamp"
                            src="/_blob/8f408d699ceaf5f7f62d3e5311f9b718"
                            alt="รอจ่าย"
                            width="88"
                            height="30"
                            style={{ width: "88px", height: "30px" }}
                          />
                        )}
                      </div>

                      <hr className="tp-dash" style={{ margin: "12px 0 10px" }} />

                      {/* Details row */}
                      <div className="flex flex-wrap items-center justify-between text-xs font-mono tp-soft gap-2">
                        <div className="flex items-center gap-3">
                          <span className="flex items-center gap-1">
                            <img
                              className="tp-head"
                              src="/_blob/f175a00c5e4c1279a8ae1eaa69b62a4b"
                              alt=""
                              width="16"
                              height="16"
                              style={{ width: "16px", height: "16px" }}
                            />
                            <b>{formatMembers(bill.member_count || 1)}</b>
                          </span>
                          <span>·</span>
                          <span>{formatDate(bill.date)}</span>
                        </div>

                        {bill.receipt_total != null && (
                          <div className="tp-num font-bold text-[var(--ink)]" style={{ fontSize: "14px" }}>
                            ฿{Number(bill.receipt_total).toLocaleString()}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Card Actions Footer */}
                    <div className="mt-4 pt-3 border-t border-dashed border-[var(--rule)] flex items-center justify-between">
                      <Link
                        href={`/bills/${bill.id}/summary`}
                        className="tp-link tp-accent"
                        style={{ fontSize: "13px" }}
                      >
                        ดูรายละเอียดใบเสร็จ →
                      </Link>

                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setMenuOpenId(isMenuOpen ? null : bill.id)}
                          className="tp-link cursor-pointer"
                          style={{ fontSize: "13px", color: "var(--ink-faded)" }}
                          title="จัดการบิล"
                        >
                          [ตัวเลือก]
                        </button>

                        {isMenuOpen && (
                          <div
                            className="absolute right-0 bottom-7 z-20 tp-slip"
                            style={{
                              padding: "6px",
                              minWidth: "140px",
                              boxShadow: "4px 4px 0 var(--ink)",
                              border: "2px solid var(--ink)",
                              background: "var(--paper)",
                            }}
                          >
                            <Link
                              href={`/bills/${bill.id}/items`}
                              className="block px-3 py-1.5 text-xs font-mono text-[var(--ink)] hover:bg-[var(--paper-shade)]"
                              onClick={() => setMenuOpenId(null)}
                            >
                              แก้ไขรายการบิล
                            </Link>
                            <Link
                              href={`/bills/${bill.id}/invite`}
                              className="block px-3 py-1.5 text-xs font-mono text-[var(--ink)] hover:bg-[var(--paper-shade)]"
                              onClick={() => setMenuOpenId(null)}
                            >
                              ชวนเพื่อนเข้าบิล
                            </Link>
                            <hr className="tp-dash" style={{ margin: "4px 0" }} />
                            <button
                              type="button"
                              onClick={() => void removeBill(bill.id)}
                              className="w-full text-left px-3 py-1.5 text-xs font-mono text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              ลบบิลนี้
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* 04. FOOTER NOTE */}
        <footer className="text-center py-6 text-xs tp-faded flex flex-col items-center gap-2">
          <img
            className="tp-px"
            src="/_blob/5f05751c62c38089cf13c92d6e33257d"
            alt=""
            width="180"
            height="36"
            style={{ width: "180px", height: "36px" }}
          />
          <div style={{ letterSpacing: "0.12em" }}>THANK YOU · จ่ายแฟร์ เพื่อนอยู่ครบ</div>
          <div>*** END OF RECEIPT ***</div>
        </footer>
      </main>

      {/* 05. NEW BILL SELECTION MODAL (Thermal Style) */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(27, 26, 24, 0.65)" }}
          onClick={() => setShowNewModal(false)}
        >
          <div
            className="tp-slip tp-tear-top tp-tear-bot tp-receipt w-full max-w-[420px]"
            style={{ padding: "32px 28px 24px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="receipt-title tp-center" style={{ fontSize: "20px" }}>
              NEW BILL · สร้างบิลใหม่
            </div>
            <div className="tp-center tp-faded" style={{ fontSize: "12px", marginTop: "2px" }}>
              เลือกวิธีเพิ่มรายการอาหารเข้าสู่โต๊ะ
            </div>

            <hr className="tp-dash" style={{ margin: "16px 0 18px" }} />

            <div className="flex flex-col gap-4">
              {/* Option 1: Scan receipt */}
              <Link
                href="/bills/new/scan"
                className="tp-slip p-4 border-2 border-[var(--ink)] hover:bg-[var(--paper-shade)] transition-colors flex items-center gap-4 text-inherit"
                style={{ boxShadow: "none", cursor: "pointer" }}
                onClick={() => setShowNewModal(false)}
              >
                <img
                  className="tp-px"
                  src="/_blob/8066222494575c138cc70c97cbc5f143"
                  alt=""
                  width="32"
                  height="32"
                  style={{ width: "32px", height: "32px" }}
                />
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-[15px]">สแกนใบเสร็จ (AI OCR)</div>
                  <div className="text-xs tp-faded mt-0.5">ถ่ายรูปบิล อ่านชื่อเมนูและราคาให้อัตโนมัติ</div>
                </div>
              </Link>

              {/* Option 2: Manual bill */}
              <Link
                href="/bills/new/manual"
                className="tp-slip p-4 border-2 border-[var(--ink)] hover:bg-[var(--paper-shade)] transition-colors flex items-center gap-4 text-inherit"
                style={{ boxShadow: "none", cursor: "pointer" }}
                onClick={() => setShowNewModal(false)}
              >
                <div
                  className="w-8 h-8 border-2 border-[var(--ink)] flex items-center justify-center font-bold text-base"
                  style={{ background: "var(--paper)" }}
                >
                  ✎
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-[15px]">พิมพ์เมนูเอง (MANUAL)</div>
                  <div className="text-xs tp-faded mt-0.5">กรอกชื่อร้านและรายการอาหารด้วยตัวเอง</div>
                </div>
              </Link>
            </div>

            <hr className="tp-dash" style={{ margin: "20px 0 14px" }} />

            <button
              type="button"
              onClick={() => setShowNewModal(false)}
              className="tp-btn tp-btn-paper w-full"
              style={{
                minHeight: "44px",
                justifyContent: "center",
                border: "2px solid var(--ink)",
                boxShadow: "none",
              }}
            >
              ยกเลิก (CANCEL)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <Protected>
      <ThermalDashboard />
    </Protected>
  );
}
