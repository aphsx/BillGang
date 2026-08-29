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
  return <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8"><ScreenAppBar title="Join Bill" /><section className="pt-4 text-center"><div className="relative mx-auto grid h-40 w-40 place-items-center rounded-full bg-soft text-blue"><QrCode size={72} /><span className="absolute -bottom-1 -right-1 grid h-10 w-10 place-items-center rounded-full bg-blue text-white shadow-md"><UsersRound size={24} /></span></div><h1 className="my-6 mb-2 text-3xl font-bold leading-tight">Join a Bill</h1><p className="mb-7 text-base text-muted">Enter the invite code or scan the QR code from your friend.</p></section><section className="mt-0"><form onSubmit={submit} className="grid gap-4">{error && <ErrorMessage>{error}</ErrorMessage>}<Input className="h-16 rounded-2xl border-line bg-white text-center text-xl font-bold tracking-widest text-blue" id="code" required minLength={4} maxLength={80} value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABC12345" /><Button className="min-h-14 w-full" loading={joining}>Join Bill</Button></form><div className="my-6 flex items-center gap-4 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line"><span>or</span></div><Button variant="ghost" className="min-h-14 w-full"><ScanLine size={20} /> Scan QR Code</Button><div className="mt-5 flex items-center gap-2 rounded-xl bg-soft px-4 py-3 text-sm text-slate-500"><ScanLine size={16} /> QR scanning is available on mobile. For now, paste the invite code or deep link here.</div></section></main>;
}
export default function JoinPage() { return <Protected><JoinContent /></Protected>; }
