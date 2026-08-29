"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ScanLine } from "lucide-react";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import { Button, ErrorMessage, Input } from "@/components/ui";

function JoinContent() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [joining, setJoining] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(""); setJoining(true);
    try { const result = await api.join(code.trim().toUpperCase()); window.location.href = `/bills/${result.bill.id}/assign`; }
    catch (err) { setError(err instanceof Error ? err.message : "Could not join this bill"); setJoining(false); }
  }
  return <main className="page"><Link className="muted" href="/"><ArrowLeft size={16} /> Back to bills</Link><section className="card form-card"><div className="eyebrow">Join a group</div><h1>Enter an invite code</h1><p className="muted">Ask the bill owner for the 8-character code or paste a BillGang invite link.</p><form onSubmit={submit}>{error && <ErrorMessage>{error}</ErrorMessage>}<div className="field"><label htmlFor="code">Invite code</label><Input id="code" required minLength={4} maxLength={80} value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABC12345" /></div><Button className="button-large" loading={joining}>Join bill</Button></form><div className="notice" style={{ marginTop: 18 }}><ScanLine size={16} /> QR scanning is available on mobile. For now, paste the invite code or deep link here.</div></section></main>;
}
export default function JoinPage() { return <Protected><JoinContent /></Protected>; }
