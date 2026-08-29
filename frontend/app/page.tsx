"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, CircleDollarSign, LogOut, Plus, Receipt, Trash2, Users } from "lucide-react";
import { Avatar, Card, EmptyState, ErrorMessage, Logo } from "@/components/ui";
import { Protected, useAuth } from "@/lib/auth";
import { api, money, shortDate } from "@/lib/api";
import type { Bill } from "@/lib/types";

function Dashboard() {
  const { user, signOut } = useAuth();
  const [bills, setBills] = useState<Bill[]>([]);
  const [stats, setStats] = useState({ total_paid: 0, total_received: 0, bills_count: 0 });
  const [tab, setTab] = useState<"active" | "settled">("active");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true); setError("");
    try {
      const [billResult, statResult] = await Promise.all([api.bills(), api.stats().catch(() => ({ total_paid: 0, total_received: 0, bills_count: 0, bills_owned: 0 }))]);
      setBills(billResult.bills); setStats(statResult);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load bills"); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function removeBill(id: string) {
    if (!window.confirm("Delete this bill? This cannot be undone.")) return;
    try { await api.deleteBill(id); setBills((current) => current.filter((bill) => bill.id !== id)); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not delete bill"); }
  }
  const visible = bills.filter((bill) => tab === "active" ? bill.status !== "settled" : bill.status === "settled");

  return <div className="app-shell">
    <header className="topbar"><Logo /><div className="topbar-actions"><span className="muted">Hi, {user?.display_name || "there"}</span><Link href="/profile"><Avatar user={user || undefined} /></Link><button className="icon-button" title="Sign out" onClick={signOut}><LogOut size={17} /></button></div></header>
    <main className="page">
      <div className="hero"><div><div className="eyebrow">Your workspace</div><h1>Good to see you, {user?.display_name?.split(" ")[0] || "friend"}.</h1><p className="muted">Keep every shared expense simple and fair.</p></div><Link className="button button-primary" href="/bills/new"><Plus size={18} /> New bill</Link></div>
      <div className="grid grid-3">
        <Card><div className="stat"><div><div className="stat-label">Bills tracked</div><div className="stat-value">{stats.bills_count}</div></div><div className="stat-icon"><Receipt size={20} /></div></div></Card>
        <Card><div className="stat"><div><div className="stat-label">You paid</div><div className="stat-value">{money(stats.total_paid)}</div></div><div className="stat-icon"><CircleDollarSign size={20} /></div></div></Card>
        <Card><div className="stat"><div><div className="stat-label">You received</div><div className="stat-value">{money(stats.total_received)}</div></div><div className="stat-icon"><Users size={20} /></div></div></Card>
      </div>
      <div className="tabs"><button className={`tab ${tab === "active" ? "tab-active" : ""}`} onClick={() => setTab("active")}>Active bills</button><button className={`tab ${tab === "settled" ? "tab-active" : ""}`} onClick={() => setTab("settled")}>Settled</button></div>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {loading ? <div className="screen-center" style={{ minHeight: 260 }}><span className="spinner" /></div> : visible.length === 0 ? <EmptyState title={tab === "active" ? "No active bills yet" : "Nothing settled yet"} text={tab === "active" ? "Create a bill or join one with your friends." : "Completed bills will appear here."} href={tab === "active" ? "/bills/new" : undefined} action="Create your first bill" /> :
        <div className="bill-grid">{visible.map((bill) => <Card className="bill-card" key={bill.id}><div className="row-between"><span className={`pill ${bill.status === "settled" ? "pill-green" : "pill-blue"}`}>{bill.status === "settled" ? "Settled" : "In progress"}</span><button className="icon-button" title="Delete bill" onClick={() => void removeBill(bill.id)}><Trash2 size={15} /></button></div><h3>{bill.name}</h3><div className="bill-meta"><span><CalendarDays size={14} /> {shortDate(bill.date)}</span><span><Users size={14} /> {bill.member_count || 1} members</span></div><div className="bill-footer"><span className="muted">{bill.vat_pct}% VAT · {bill.service_charge_pct}% service</span><Link className="button button-ghost" href={`/bills/${bill.id}/items`}>Open</Link></div></Card>)}</div>}
      <div className="footer-note">BillGang makes group expenses easier to talk about.</div>
    </main>
  </div>;
}

export default function HomePage() { return <Protected><Dashboard /></Protected>; }
