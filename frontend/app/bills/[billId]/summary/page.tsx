"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, CreditCard, ExternalLink, UserCheck } from "lucide-react";
import { useParams } from "next/navigation";
import { Protected, useAuth } from "@/lib/auth";
import { api, getToken, money } from "@/lib/api";
import { billLineTotals } from "@/lib/billmath";
import type { BillDetails, DebtSummary, Payment } from "@/lib/types";
import { BillNav } from "@/components/bill-nav";
import { Avatar, Button, Card, ErrorMessage } from "@/components/ui";

function SummaryContent() {
  const { billId } = useParams<{ billId: string }>();
  const { user } = useAuth();
  const [details, setDetails] = useState<BillDetails | null>(null);
  const [debts, setDebts] = useState<DebtSummary | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [bill, debt, paymentResult] = await Promise.all([
        api.bill(billId),
        api.debts(billId),
        api.payments(billId),
      ]);
      setDetails(bill);
      setDebts(debt);
      setPayments(paymentResult.payments);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load summary");
    }
  }, [billId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const socket = new WebSocket(`${process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:3000"}/ws/bills/${billId}?token=${encodeURIComponent(token)}`);
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data) as { type?: string };
      if (message.type !== "sync") void load();
    };
    return () => socket.close();
  }, [billId, load]);

  async function choosePayer() {
    if (!user) return;
    try {
      await api.payer(billId, user.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not set payer");
    }
  }

  if (!details || !debts) return <div className="grid min-h-screen place-items-center"><span className="h-7 w-7 animate-spin rounded-2xl border-2 border-soft border-t-blue" /></div>;

  const subtotal = details.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const { vat, service } = billLineTotals(subtotal, details.bill.vat_pct, details.bill.service_charge_pct);
  const unassignedCount = details.items.filter(
    (item) => !details.assigns.some((assign) => (assign.bill_item_id || assign.item_id) === item.id)
      && !(item.item_assigns && item.item_assigns.length > 0),
  ).length;
  const payerId = details.bill.paid_by || details.bill.created_by;
  const personName = (id: string) => details.members.find((member) => member.user_id === id)?.user.display_name || "Member";
  const personUser = (id: string) => details.members.find((member) => member.user_id === id)?.user;
  const paymentFor = (fromUserId: string) => payments.find((payment) => payment.from_user_id === fromUserId);
  const assignedItems = (userId: string) => details.items
    .filter((item) => details.assigns.some((assign) => assign.user_id === userId && (assign.bill_item_id || assign.item_id) === item.id))
    .map((item) => `${item.name} x${item.quantity}`);

  return <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8"><BillNav bill={details.bill} title="Bill Summary" />{error && <ErrorMessage>{error}</ErrorMessage>}{unassignedCount > 0 && <div className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800" data-testid="unassigned-warning">{unassignedCount} item{unassignedCount === 1 ? " is" : "s are"} not assigned yet, so they are not included in who owes what.</div>}<div className="grid items-start gap-4">{details.bill.status === "settled" && <div className="flex items-center gap-3 rounded-2xl border border-green/30 bg-emerald-50 px-4 py-4 text-sm font-bold text-success"><CheckCircle2 size={22} /> This bill is fully settled.</div>}<Card><div className="mb-4 flex flex-wrap items-center justify-between gap-4"><div><h2>Bill summary</h2><p className="text-muted">The fairest way to settle up.</p></div><span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-success"><CheckCircle2 size={14} /> {details.bill.status}</span></div><div className="mb-4 grid gap-2 border-b border-line pb-4"><div className="flex items-center justify-between"><h3>Items</h3><span className="text-xs text-muted">{details.items.length} item{details.items.length === 1 ? "" : "s"}</span></div>{details.items.length === 0 ? <p className="text-sm text-muted">No items added yet.</p> : details.items.map((item) => <div className="flex items-center justify-between gap-3 text-sm" key={item.id}><span className="min-w-0 break-words">{item.name} <span className="text-muted">x{item.quantity}</span></span><strong>{money(item.quantity * item.unit_price)}</strong></div>)}</div><div className="flex justify-between py-2 text-sm text-muted"><span>Items subtotal</span><strong className="text-ink">{money(subtotal)}</strong></div><div className="flex justify-between py-2 text-sm text-muted"><span>VAT ({details.bill.vat_pct}%)</span><strong className="text-ink">{money(vat)}</strong></div><div className="flex justify-between py-2 text-sm text-muted"><span>Service charge ({details.bill.service_charge_pct}%)</span><strong className="text-ink">{money(service)}</strong></div><div className="mt-2 flex justify-between border-t border-line pt-4 text-base font-bold text-ink"><span>Total</span><strong className="text-blue">{money(subtotal + vat + service)}</strong></div></Card><Card><div className="mb-4 flex flex-wrap items-center justify-between gap-4"><div><h2>Suggested transfers</h2><p className="text-muted">Optimized to keep payments to a minimum.</p></div></div>{debts.transfers.length === 0 ? <div className="rounded-xl bg-soft px-4 py-3 text-sm text-slate-500">Everyone is settled up.</div> : <div className="grid gap-3">{debts.transfers.map((transfer, index) => { const payment = payments.find((item) => item.from_user_id === transfer.from_user_id && item.to_user_id === transfer.to_user_id); const isMine = transfer.from_user_id === user?.id; return <div className="flex items-center justify-between gap-3 border-b border-line py-3" key={`${transfer.from_user_id}-${transfer.to_user_id}-${index}`}><span className="flex min-w-0 items-center gap-3"><Avatar user={personUser(transfer.from_user_id)} /><span><strong>{personName(transfer.from_user_id)}</strong><small className="block text-muted">pays {personName(transfer.to_user_id)}</small></span></span>{payment?.status === "confirmed" ? <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-success">Paid</span> : payment ? <span className="inline-flex items-center rounded-full bg-soft px-3 py-1 text-xs font-bold text-blue">Payment pending</span> : isMine ? <Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-blue px-4 font-bold text-white" href={`/bills/${billId}/paid?from=${transfer.from_user_id}&to=${transfer.to_user_id}&amount=${transfer.amount}`}>{money(transfer.amount)} <ArrowRight size={16} /></Link> : <span className="text-sm font-bold text-muted">{money(transfer.amount)}</span>}</div>; })}</div>}</Card><Card><div className="mb-3 text-xs font-bold uppercase tracking-wide text-blue"><UserCheck size={14} /> Payer</div><h2>{personName(payerId)}</h2><p className="text-muted">The payer can be updated here before settling.</p>{!details.bill.paid_by && <Button variant="ghost" onClick={() => void choosePayer()}><CreditCard size={16} /> Set me as payer</Button>}<div className="mt-7"><div className="mb-3 flex items-center justify-between"><h3>People</h3><span className="text-xs text-muted">Payment status</span></div><div className="grid gap-3">{debts.per_person.map((person) => { const payment = paymentFor(person.user_id); const isPayer = person.user_id === payerId; const status = isPayer || payment?.status === "confirmed" ? "Paid" : payment ? "Payment pending" : "Pending"; const itemsForPerson = assignedItems(person.user_id); return <div className="border-b border-line py-3" key={person.user_id}><div className="flex items-center justify-between gap-3"><span className="flex min-w-0 items-center gap-3"><Avatar size="small" user={person.user || personUser(person.user_id)} />{person.user?.display_name || person.user?.email || personName(person.user_id)}</span><strong>{money(person.owed)}</strong></div><div className="mt-2 flex items-center justify-between gap-3 pl-10 text-xs"><span className={status === "Paid" ? "font-bold text-success" : status === "Payment pending" ? "font-bold text-blue" : "text-muted"}>{status}</span>{payment?.slip_url && <a className="inline-flex items-center gap-1 font-bold text-blue" href={payment.slip_url} target="_blank" rel="noreferrer">View slip <ExternalLink size={13} /></a>}</div>{itemsForPerson.length > 0 && <div className="mt-2 pl-10 text-xs text-muted">{itemsForPerson.join(", ")}</div>}</div>; })}</div></div></Card></div></main>;
}

export default function SummaryPage() { return <Protected><SummaryContent /></Protected>; }
