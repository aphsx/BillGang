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

  return <div className="min-h-screen w-full bg-bg">
    <header className="flex h-16 items-center justify-between bg-bg px-5"><Logo /><div className="flex items-center gap-2.5"><Link href="/profile" aria-label="Profile"><Avatar user={user || undefined} /></Link></div></header>
    <main className="mx-auto min-h-screen w-full max-w-xl bg-bg px-5 pb-8">
      <div className="-mx-5 mb-4 flex gap-7 border-b border-line px-5"><button className={`relative inline-flex items-center gap-1.5 border-0 bg-transparent pb-3 font-bold text-muted ${tab === "active" ? "text-blue after:absolute after:-bottom-px after:left-0 after:right-0 after:h-[3px] after:bg-blue" : ""}`} onClick={() => setTab("active")}>Active</button><button className={`relative inline-flex items-center gap-1.5 border-0 bg-transparent pb-3 font-bold text-muted ${tab === "settled" ? "text-blue after:absolute after:-bottom-px after:left-0 after:right-0 after:h-[3px] after:bg-blue" : ""}`} onClick={() => setTab("settled")}>Settled</button></div>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {loading ? <div className="grid min-h-[260px] place-items-center"><span className="h-7 w-7 animate-spin rounded-full border-[3px] border-soft border-t-blue" /></div> : visible.length === 0 ? <EmptyState title="No bills here" text="" href={tab === "active" ? "/bills/new" : undefined} action="Create your first bill" /> :
        <div className="grid gap-2.5">{visible.map((bill) => <Card className="flex min-h-0 flex-col p-4" key={bill.id}><div className="flex items-center justify-between gap-3"><div className="grid h-[46px] w-[46px] place-items-center rounded-[14px] bg-soft text-blue"><Receipt size={22} /></div><div className="relative flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${bill.status === "settled" ? "bg-[#b9bfcd]" : "bg-green"}`} /><button className="grid h-8 w-8 place-items-center rounded-[9px] border border-line bg-white text-muted" title="Bill actions" onClick={() => setShowActions(showActions === bill.id ? false : bill.id)}><MoreVertical size={18} /></button>{showActions === bill.id && <div className="absolute right-0 top-[38px] z-[2] grid min-w-[130px] rounded-[10px] border border-line bg-white p-1 shadow-[0_6px_18px_rgba(44,50,70,0.1)]"><Link className="px-2.5 py-2 text-left text-[13px]" href={`/bills/${bill.id}/items`}>Edit Bill</Link><button className="px-2.5 py-2 text-left text-[13px] text-red" onClick={() => void removeBill(bill.id)}>Delete Bill</button></div>}</div></div><Link href={`/bills/${bill.id}/summary`}><h3 className="my-3 mb-1.5">{bill.name}</h3></Link><div className="flex flex-wrap gap-3.5 text-xs text-muted"><span className="inline-flex items-center gap-1"><Users size={14} /> {bill.member_count || 1} people</span><span className="inline-flex items-center gap-1"><CalendarDays size={14} /> {shortDate(bill.date)}</span></div></Card>)}</div>}
    </main>
    <button className="fixed bottom-6 right-5 grid h-14 w-14 place-items-center rounded-full border-0 bg-blue text-white shadow-[0_6px_16px_rgba(78,84,200,0.31)]" aria-label="Create or join a bill" onClick={() => setShowActions(showActions === "new" ? false : "new")}><Plus size={26} /></button>
    {showActions === "new" && <div className="fixed inset-0 z-10 bg-[#18203d]/35" onClick={() => setShowActions(false)}><div className="absolute inset-x-0 bottom-0 mx-auto w-full max-w-xl rounded-t-[24px] bg-white p-6" onClick={(event) => event.stopPropagation()}><div className="mx-auto mb-5 h-1 w-10 rounded-sm bg-[#c9cedb]" /><h2>What would you like to do?</h2><Link className="mt-3 flex w-full items-center gap-3.5 rounded-2xl border border-blue/15 bg-white p-3.5 text-left" href="/bills/new"><span className="grid h-12 w-12 place-items-center rounded-[14px] bg-blue/10 text-blue"><Plus size={24} /></span><span><strong className="block">Create New Bill</strong><span className="mt-0.5 block text-[13px] text-muted">Start a new bill and invite friends</span></span></Link><Link className="mt-3 flex w-full items-center gap-3.5 rounded-2xl border border-blue/15 bg-white p-3.5 text-left" href="/join"><span className="grid h-12 w-12 place-items-center rounded-[14px] bg-blue/10 text-blue"><Users size={24} /></span><span><strong className="block">Join a Bill</strong><span className="mt-0.5 block text-[13px] text-muted">Use invite code or scan QR code</span></span></Link></div></div>}
  </div>;
}

export default function HomePage() { return <Protected><Dashboard /></Protected>; }
