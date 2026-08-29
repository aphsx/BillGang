import Link from "next/link";
import { ArrowLeft, ClipboardList, Link2, ScanLine, Users, WalletCards } from "lucide-react";
import type { Bill } from "@/lib/types";

export function BillNav({ bill }: { bill: Bill }) {
  return <><Link className="muted" href="/"><ArrowLeft size={16} /> All bills</Link><div className="hero" style={{ marginTop: 24 }}><div><div className="eyebrow">Shared bill</div><h1>{bill.name}</h1><p className="muted">{new Date(bill.date).toLocaleDateString("en-GB", { dateStyle: "long" })}</p></div><span className={`pill ${bill.status === "settled" ? "pill-green" : "pill-blue"}`}>{bill.status === "settled" ? "Settled" : "In progress"}</span></div><nav className="tabs" style={{ marginTop: 18 }}><Link className="tab" href={`/bills/${bill.id}/items`}><ClipboardList size={15} /> Items</Link><Link className="tab" href={`/bills/${bill.id}/assign`}><Users size={15} /> Assign</Link><Link className="tab" href={`/bills/${bill.id}/summary`}><WalletCards size={15} /> Summary</Link><Link className="tab" href={`/bills/${bill.id}/invite`}><Link2 size={15} /> Invite</Link><Link className="tab" href={`/bills/${bill.id}/ocr`}><ScanLine size={15} /> Receipt OCR</Link></nav></>;
}
