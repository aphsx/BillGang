"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, CreditCard, UserCheck } from "lucide-react";
import { useParams } from "next/navigation";
import { Protected, useAuth } from "@/lib/auth";
import { api, money } from "@/lib/api";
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
  const load = async () => {
    try { const [bill, debt, paymentResult] = await Promise.all([api.bill(billId), api.debts(billId), api.payments(billId)]); setDetails(bill); setDebts(debt); setPayments(paymentResult.payments); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not load summary"); }
  };
  useEffect(() => { void load(); }, [billId]);
  async function choosePayer() {
    if (!user) return;
    try { const result = await api.payer(billId, user.id); setDetails((current) => current && { ...current, bill: result.bill }); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not set payer"); }
  }
  if (!details || !debts) return <div className="grid min-h-[70vh] place-items-center"><span className="h-7 w-7 animate-spin rounded-full border-[3px] border-soft border-t-blue" /></div>;
  const subtotal = details.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const extras = subtotal * (details.bill.vat_pct + details.bill.service_charge_pct) / 100;
  const personName = (id: string) => details.members.find((member) => member.user_id === id)?.user.display_name || "Member";
  return <main className="mx-auto min-h-screen w-full max-w-xl bg-bg px-5 pb-8"><BillNav bill={details.bill} title="Bill Summary" />{error && <ErrorMessage>{error}</ErrorMessage>}<div className="grid items-start gap-4"><div className="grid gap-4"><Card><div className="mb-[18px] flex flex-wrap items-center justify-between gap-[15px]"><div><h2>Bill summary</h2><p className="text-muted">The fairest way to settle up.</p></div><span className="inline-flex items-center gap-1 rounded-full bg-[#e8faf4] px-2.5 py-1 text-xs font-bold text-success"><CheckCircle2 size={14} /> {details.bill.status}</span></div><div className="flex justify-between py-2 text-sm text-muted"><span>Items subtotal</span><strong className="text-ink">{money(subtotal)}</strong></div><div className="flex justify-between py-2 text-sm text-muted"><span>VAT ({details.bill.vat_pct}%)</span><strong className="text-ink">{money(subtotal * details.bill.vat_pct / 100)}</strong></div><div className="flex justify-between py-2 text-sm text-muted"><span>Service charge ({details.bill.service_charge_pct}%)</span><strong className="text-ink">{money(subtotal * details.bill.service_charge_pct / 100)}</strong></div><div className="mt-2 flex justify-between border-t border-line pt-3.5 text-base font-bold text-ink"><span>Total</span><strong className="text-blue">{money(subtotal + extras)}</strong></div></Card><Card><div className="mb-[18px] flex flex-wrap items-center justify-between gap-[15px]"><div><h2>Suggested transfers</h2><p className="text-muted">Optimized to keep payments to a minimum.</p></div></div>{debts.transfers.length === 0 ? <div className="rounded-xl bg-soft px-4 py-3 text-[13px] text-[#626b82]">Everyone is settled up.</div> : <div className="grid gap-2.5">{debts.transfers.map((transfer, index) => { const payment = payments.find((item) => item.from_user_id === transfer.from_user_id && item.to_user_id === transfer.to_user_id && item.status !== "confirmed"); return <div className="flex items-center justify-between gap-2.5 border-b border-line py-2.5" key={`${transfer.from_user_id}-${transfer.to_user_id}-${index}`}><span className="flex min-w-0 items-center gap-2.5"><Avatar user={details.members.find((member) => member.user_id === transfer.from_user_id)?.user} /><span><strong>{personName(transfer.from_user_id)}</strong><small className="block text-muted">pays {personName(transfer.to_user_id)}</small></span></span>{payment ? <span className="inline-flex items-center rounded-full bg-soft px-2.5 py-1 text-xs font-bold text-blue">Payment pending</span> : <Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] bg-blue px-[17px] font-bold text-white" href={`/bills/${billId}/paid?from=${transfer.from_user_id}&to=${transfer.to_user_id}&amount=${transfer.amount}`}>{money(transfer.amount)} <ArrowRight size={16} /></Link>}</div>; })}</div>}</Card></div><Card><div className="mb-2.5 text-xs font-bold uppercase tracking-wide text-blue"><UserCheck size={14} /> Payer</div><h2>{details.bill.paid_by ? personName(details.bill.paid_by) : "Not selected"}</h2><p className="text-muted">The payer can be updated here before settling.</p>{!details.bill.paid_by && <Button variant="ghost" onClick={() => void choosePayer()}><CreditCard size={16} /> Set me as payer</Button>}<div className="mt-7"><h3>People</h3><div className="grid gap-2.5">{details.members.map((member) => <div className="flex items-center justify-between gap-2.5 border-b border-line py-2.5" key={member.user_id}><span className="flex items-center gap-2.5"><Avatar size="small" user={member.user} />{member.user.display_name || member.user.email}</span><strong>{money(debts.per_person[member.user_id]?.owed || 0)}</strong></div>)}</div></div></Card></div></main>;
}
export default function SummaryPage() { return <Protected><SummaryContent /></Protected>; }
