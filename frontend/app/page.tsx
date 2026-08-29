"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, MoreVertical, Plus, Receipt, Users } from "lucide-react";
import { Avatar, Card, EmptyState, ErrorMessage, Logo } from "@/components/ui";
import { Protected, useAuth } from "@/lib/auth";
import { api, shortDate } from "@/lib/api";
import type { Bill } from "@/lib/types";

function Dashboard() {
  const { user } = useAuth();
  const [bills, setBills] = useState<Bill[]>([]);
  const [tab, setTab] = useState<"active" | "settled">("active");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [showActions, setShowActions] = useState<string | false>(false);

  async function load() {
    setLoading(true); setError("");
    try {
      const billResult = await api.bills();
      setBills(billResult.bills);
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
    <header className="topbar"><Logo /><div className="topbar-actions"><Link href="/profile" aria-label="Profile"><Avatar user={user || undefined} /></Link></div></header>
    <main className="page home-page">
      <div className="tabs home-tabs"><button className={`tab ${tab === "active" ? "tab-active" : ""}`} onClick={() => setTab("active")}>Active</button><button className={`tab ${tab === "settled" ? "tab-active" : ""}`} onClick={() => setTab("settled")}>Settled</button></div>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {loading ? <div className="screen-center" style={{ minHeight: 260 }}><span className="spinner" /></div> : visible.length === 0 ? <EmptyState title="No bills here" text="" href={tab === "active" ? "/bills/new" : undefined} action="Create your first bill" /> :
        <div className="bill-grid">{visible.map((bill) => <Card className="bill-card" key={bill.id}><div className="row-between"><div className="bill-icon"><Receipt size={22} /></div><div className="bill-card-actions"><span className={`bill-status-dot ${bill.status === "settled" ? "bill-status-dot-settled" : ""}`} /><button className="icon-button" title="Bill actions" onClick={() => setShowActions(showActions === bill.id ? false : bill.id)}><MoreVertical size={18} /></button>{showActions === bill.id && <div className="bill-menu"><Link href={`/bills/${bill.id}/items`}>Edit Bill</Link><button onClick={() => void removeBill(bill.id)}>Delete Bill</button></div>}</div></div><Link href={`/bills/${bill.id}/summary`}><h3>{bill.name}</h3></Link><div className="bill-meta"><span><Users size={14} /> {bill.member_count || 1} people</span><span><CalendarDays size={14} /> {shortDate(bill.date)}</span></div></Card>)}</div>}
    </main>
    <button className="fab" aria-label="Create or join a bill" onClick={() => setShowActions(showActions === "new" ? false : "new")}><Plus size={26} /></button>
    {showActions === "new" && <div className="bottom-sheet-backdrop" onClick={() => setShowActions(false)}><div className="bottom-sheet" onClick={(event) => event.stopPropagation()}><div className="sheet-handle" /><h2>What would you like to do?</h2><Link className="sheet-option" href="/bills/new"><span className="sheet-option-icon"><Plus size={24} /></span><span><strong>Create New Bill</strong><span>Start a new bill and invite friends</span></span></Link><Link className="sheet-option" href="/join"><span className="sheet-option-icon"><Users size={24} /></span><span><strong>Join a Bill</strong><span>Use invite code or scan QR code</span></span></Link></div></div>}
  </div>;
}

export default function HomePage() { return <Protected><Dashboard /></Protected>; }
