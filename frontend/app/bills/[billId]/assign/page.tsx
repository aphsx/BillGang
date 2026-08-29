"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Check, Link2, Users } from "lucide-react";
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
  const total = useMemo(() => details?.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0) || 0, [details]);
  if (!details) return <div className="screen-center"><span className="spinner" /></div>;
  return <main className="page"><BillNav bill={details.bill} /><div className="notice" style={{ marginBottom: 20 }}><strong>{connected ? "Live collaboration is on" : "Live collaboration is reconnecting"}</strong> — everyone in this bill can see assignments as they happen.</div>{error && <ErrorMessage>{error}</ErrorMessage>}<div className="wide-layout"><Card><div className="section-head"><div><h2>Who had what?</h2><p className="muted">{money(total)} across {details.items.length} items.</p></div><Link className="button button-ghost" href={`/bills/${billId}/invite`}><Link2 size={16} /> Invite</Link></div><div className="item-list">{details.items.map((item) => { const assigned = assignmentFor(item.id); return <div className="item-row" key={item.id}><div><strong>{item.name}</strong><div className="muted">{item.quantity} × {money(item.unit_price)}</div></div><div className="avatar-stack">{[...assigned].map((id) => <Avatar key={id} size="small" user={details.members.find((member) => member.user_id === id)?.user} />)}</div><Button variant="ghost" onClick={() => setSelected(selected === item.id ? "" : item.id)}>{selected === item.id ? "Close" : "Assign"}</Button>{selected === item.id && <div style={{ gridColumn: "1 / -1" }} className="member-list">{details.members.map((member) => <button className="member-row" style={{ background: "none", border: 0, textAlign: "left" }} key={member.user_id} onClick={() => void toggle(item.id, member.user_id)}><span className="member"><Avatar size="small" user={member.user} />{member.user.display_name || member.user.email}</span>{assigned.has(member.user_id) && <Check color="var(--green)" size={18} />}</button>)}</div>}</div>; })}</div></Card><Card><div className="eyebrow"><Users size={14} /> Members</div><div className="member-list">{details.members.map((member) => <div className="member-row" key={member.user_id}><span className="member"><Avatar user={member.user} /> <span><strong>{member.user.display_name || member.user.email}</strong><small className="muted" style={{ display: "block" }}>{member.role}</small></span></span></div>)}</div><Link className="button button-primary button-large" style={{ marginTop: 18 }} href={`/bills/${billId}/summary`}>View summary</Link></Card></div></main>;
}
export default function AssignPage() { return <Protected><AssignContent /></Protected>; }
