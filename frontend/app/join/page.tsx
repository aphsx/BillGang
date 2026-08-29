"use client";

import { useState } from "react";
import { QrCode, ScanLine, UsersRound } from "lucide-react";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import { Button, ErrorMessage, Input, ScreenAppBar } from "@/components/ui";

function JoinContent() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [joining, setJoining] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(""); setJoining(true);
    try { const result = await api.join(code.trim().toUpperCase()); window.location.href = `/bills/${result.bill.id}/assign`; }
    catch (err) { setError(err instanceof Error ? err.message : "Could not join this bill"); setJoining(false); }
  }
  return <main className="page"><ScreenAppBar title="Join Bill" /><section className="screen-intro"><div className="hero-illustration hero-illustration-large"><QrCode size={72} /><span><UsersRound size={24} /></span></div><h1>Join a Bill</h1><p className="muted">Enter the invite code or scan the QR code from your friend.</p></section><section className="join-card"><form onSubmit={submit}>{error && <ErrorMessage>{error}</ErrorMessage>}<Input className="code-input" id="code" required minLength={4} maxLength={80} value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABC12345" /><Button className="button-large" loading={joining}>Join Bill</Button></form><div className="or-divider"><span>or</span></div><Button variant="ghost" className="button-large"><ScanLine size={20} /> Scan QR Code</Button><div className="notice"><ScanLine size={16} /> QR scanning is available on mobile. For now, paste the invite code or deep link here.</div></section></main>;
}
export default function JoinPage() { return <Protected><JoinContent /></Protected>; }
