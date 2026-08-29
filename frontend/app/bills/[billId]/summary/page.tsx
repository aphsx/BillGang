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
  if (!details || !debts) return <div className="screen-center"><span className="spinner" /></div>;
  const subtotal = details.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const extras = subtotal * (details.bill.vat_pct + details.bill.service_charge_pct) / 100;
  const personName = (id: string) => details.members.find((member) => member.user_id === id)?.user.display_name || "Member";
  return <main className="page"><BillNav bill={details.bill} title="Bill Summary" />{error && <ErrorMessage>{error}</ErrorMessage>}<div className="wide-layout"><div className="grid"><Card><div className="section-head"><div><h2>Bill summary</h2><p className="muted">The fairest way to settle up.</p></div><span className="pill pill-green"><CheckCircle2 size={14} /> {details.bill.status}</span></div><div className="summary-line"><span>Items subtotal</span><strong>{money(subtotal)}</strong></div><div className="summary-line"><span>VAT ({details.bill.vat_pct}%)</span><strong>{money(subtotal * details.bill.vat_pct / 100)}</strong></div><div className="summary-line"><span>Service charge ({details.bill.service_charge_pct}%)</span><strong>{money(subtotal * details.bill.service_charge_pct / 100)}</strong></div><div className="summary-line summary-total-line"><span>Total</span><strong>{money(subtotal + extras)}</strong></div></Card><Card><div className="section-head"><div><h2>Suggested transfers</h2><p className="muted">Optimized to keep payments to a minimum.</p></div></div>{debts.transfers.length === 0 ? <div className="notice">Everyone is settled up.</div> : <div className="member-list">{debts.transfers.map((transfer, index) => { const payment = payments.find((item) => item.from_user_id === transfer.from_user_id && item.to_user_id === transfer.to_user_id && item.status !== "confirmed"); return <div className="member-row" key={`${transfer.from_user_id}-${transfer.to_user_id}-${index}`}><span className="member"><Avatar user={details.members.find((member) => member.user_id === transfer.from_user_id)?.user} /><span><strong>{personName(transfer.from_user_id)}</strong><small className="muted" style={{ display: "block" }}>pays {personName(transfer.to_user_id)}</small></span></span>{payment ? <span className="pill pill-blue">Payment pending</span> : <Link className="button button-primary" href={`/bills/${billId}/paid?from=${transfer.from_user_id}&to=${transfer.to_user_id}&amount=${transfer.amount}`}>{money(transfer.amount)} <ArrowRight size={16} /></Link>}</div>; })}</div>}</Card></div><Card><div className="eyebrow"><UserCheck size={14} /> Payer</div><h2>{details.bill.paid_by ? personName(details.bill.paid_by) : "Not selected"}</h2><p className="muted">The payer can be updated here before settling.</p>{!details.bill.paid_by && <Button variant="ghost" onClick={() => void choosePayer()}><CreditCard size={16} /> Set me as payer</Button>}<div style={{ marginTop: 28 }}><h3>People</h3><div className="member-list">{details.members.map((member) => <div className="member-row" key={member.user_id}><span className="member"><Avatar size="small" user={member.user} />{member.user.display_name || member.user.email}</span><strong>{money(debts.per_person[member.user_id]?.owed || 0)}</strong></div>)}</div></div></Card></div></main>;
}
export default function SummaryPage() { return <Protected><SummaryContent /></Protected>; }
