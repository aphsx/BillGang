"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Check, Link2 } from "lucide-react";
import { useParams } from "next/navigation";
import { Protected } from "@/lib/auth";
import { api, getToken, money } from "@/lib/api";
import type { BillDetails } from "@/lib/types";
import { BillNav } from "@/components/bill-nav";
import { Avatar, Button, Card, ErrorMessage } from "@/components/ui";

function AssignContent() {
  const { billId } = useParams<{ billId: string }>();
  const [details, setDetails] = useState<BillDetails | null>(null);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const [payerOpen, setPayerOpen] = useState(false);
  const load = async () => { try { setDetails(await api.bill(billId)); } catch (err) { setError(err instanceof Error ? err.message : "Could not load assignment"); } };
  useEffect(() => { void load(); }, [billId]);
  useEffect(() => {
    const token = getToken(); if (!token) return;
    const socket = new WebSocket(`${process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:3000"}/ws/bills/${billId}?token=${encodeURIComponent(token)}`);
    socket.onopen = () => setConnected(true);
    socket.onclose = () => setConnected(false);
    socket.onmessage = (event) => { const message = JSON.parse(event.data) as { type?: string }; if (message.type !== "sync") void load(); };
    return () => socket.close();
  }, [billId]);
  const assignmentFor = (itemId: string) => new Set(details?.assigns.filter((assign) => (assign.bill_item_id || assign.item_id) === itemId).map((assign) => assign.user_id));
  async function toggle(itemId: string, userId: string) {
    setError(""); const assigned = assignmentFor(itemId).has(userId);
    try { if (assigned) await api.unassign(billId, itemId, userId); else await api.assign(billId, itemId, userId); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not update assignment"); }
  }
  async function setPayer(userId: string) {
    try {
      const result = await api.payer(billId, userId);
      setDetails((current) => current && { ...current, bill: result.bill });
      setPayerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update payer");
    }
  }
  const total = useMemo(() => details?.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0) || 0, [details]);
  if (!details) return <div className="grid min-h-[70vh] place-items-center"><span className="h-7 w-7 animate-spin rounded-full border-[3px] border-soft border-t-blue" /></div>;
  return <main className="mx-auto min-h-screen w-full max-w-xl bg-bg px-5 pb-8"><BillNav bill={details.bill} title="Assign" backHref={`/bills/${billId}/items`} /><button className="my-3 flex w-full items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-left text-ink" onClick={() => setPayerOpen(!payerOpen)}><span className="grid h-10 w-10 place-items-center rounded-full bg-[#fff3cd] text-[19px]">🧾</span><span className="grid flex-1 gap-[3px]"><small className="text-[11px] text-muted">Paid by</small><strong>{details.members.find((member) => member.user_id === details.bill.paid_by)?.user.display_name || "Tap to select"}</strong></span><span className="text-muted">›</span></button>{payerOpen && <div className="mb-3 grid gap-1.5 rounded-[14px] border border-line bg-white p-4"><strong className="mb-1.5">Who paid the bill?</strong>{details.members.map((member) => <button className="flex items-center gap-2.5 border-0 bg-transparent py-2 text-left text-ink" key={member.user_id} onClick={() => void setPayer(member.user_id)}><Avatar size="small" user={member.user} /><span className="flex-1">{member.user.display_name || member.user.email}</span>{details.bill.paid_by === member.user_id && <Check size={18} />}</button>)}</div>}<div className="mb-3 rounded-2xl border border-line bg-white px-4 py-3.5"><span className="mb-2.5 block text-xs font-bold text-muted">Assign to</span><div className="flex gap-3 overflow-x-auto">{details.members.map((member) => <button key={member.user_id} className={`grid flex-none justify-items-center gap-1.5 border-0 bg-transparent p-0 text-[11px] text-muted ${details.members[0]?.user_id === member.user_id ? "font-bold text-blue" : ""}`}><Avatar size="small" user={member.user} /><span>{member.user.display_name || member.user.email}</span></button>)}</div></div><div className="mb-3 rounded-xl bg-soft px-4 py-3 text-[13px] text-[#626b82]"><strong>{connected ? "Live collaboration is on" : "Live collaboration is reconnecting"}</strong> — everyone in this bill can see assignments as they happen.</div>{error && <ErrorMessage>{error}</ErrorMessage>}<Card><div className="mb-[18px] flex flex-wrap items-center justify-between gap-[15px]"><div><h2>Who had what?</h2><p className="text-muted">{money(total)} across {details.items.length} items.</p></div><Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] border border-blue bg-transparent px-[17px] font-bold text-blue" href={`/bills/${billId}/invite`}><Link2 size={16} /> Invite</Link></div><div className="grid gap-2.5">{details.items.map((item) => { const assigned = assignmentFor(item.id); return <div className={`grid min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 rounded-[14px] border border-line bg-white p-3.5 ${assigned.size ? "border-green/40 bg-[#e8fdf0]" : ""}`} key={item.id}><div className="min-w-0 break-words"><strong>{item.name}</strong><div className="text-muted">x{item.quantity} · {money(item.unit_price)}</div></div><div className="flex">{[...assigned].map((id) => <Avatar key={id} size="small" user={details.members.find((member) => member.user_id === id)?.user} />)}</div><Button variant="ghost" onClick={() => setSelected(selected === item.id ? "" : item.id)}>{selected === item.id ? "Close" : "Assign"}</Button>{selected === item.id && <div className="col-span-full grid gap-2.5">{details.members.map((member) => <button className="flex items-center justify-between gap-2.5 border-0 border-b border-line bg-transparent py-2.5 text-left" key={member.user_id} onClick={() => void toggle(item.id, member.user_id)}><span className="flex min-w-0 items-center gap-2.5"><Avatar size="small" user={member.user} />{member.user.display_name || member.user.email}</span>{assigned.has(member.user_id) && <Check className="text-green" size={18} />}</button>)}</div>}</div>; })}</div></Card><div className="sticky bottom-0 z-[1] grid grid-cols-[1fr_2fr] gap-3 bg-white px-5 pb-6 pt-4 shadow-[0_-4px_16px_rgba(44,50,70,0.06)]"><Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] border border-blue bg-transparent px-[17px] font-bold text-blue" href={`/bills/${billId}/invite`}><Link2 size={17} /> Invite</Link><Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] bg-blue px-[17px] font-bold text-white" href={`/bills/${billId}/summary`}>View Summary</Link></div></main>;
}
export default function AssignPage() { return <Protected><AssignContent /></Protected>; }
