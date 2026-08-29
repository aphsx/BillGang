"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Link2, RefreshCw } from "lucide-react";
import { useParams } from "next/navigation";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import type { BillDetails } from "@/lib/types";
import { BillNav } from "@/components/bill-nav";
import { Button, ErrorMessage } from "@/components/ui";

function InviteContent() {
  const { billId } = useParams<{ billId: string }>();
  const [details, setDetails] = useState<BillDetails | null>(null);
  const [code, setCode] = useState("");
  const [deepLink, setDeepLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { void api.bill(billId).then(setDetails).catch((err) => setError(err.message)); void generate(); }, [billId]);
  async function generate() {
    try { const result = await api.invite(billId); setCode(result.invite_code); setDeepLink(result.deep_link); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not create invite"); }
  }
  async function copy(value: string) { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1800); }
  if (!details) return <div className="grid min-h-screen place-items-center"><span className="h-7 w-7 animate-spin rounded-2xl border-2 border-soft border-t-blue" /></div>;
  return <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8"><BillNav bill={details.bill} title="Invite" backHref={`/bills/${billId}/summary`} /><section className="pt-4 text-center"><div className="relative mx-auto grid h-40 w-40 place-items-center rounded-full bg-soft text-blue"><Link2 size={72} /><span className="absolute -bottom-1 -right-1 grid h-10 w-10 place-items-center rounded-full bg-blue text-white"><Link2 size={24} /></span></div><h1 className="my-6 mb-2 text-3xl font-bold leading-tight">Invite Friends</h1><p className="mb-7 text-base text-muted">Share this code with your friends to split the bill together.</p></section>{error && <ErrorMessage>{error}</ErrorMessage>}<section className="mx-auto my-4 w-full rounded-2xl border border-line bg-white p-5 shadow-sm">{code ? <div className="grid gap-4"><div className="rounded-xl bg-soft p-4 text-center text-2xl font-bold tracking-widest text-blue">{code}</div><Button variant="ghost" onClick={() => void copy(code)}>{copied ? <Check size={17} /> : <Copy size={17} />} {copied ? "Copied" : "Copy Code"}</Button>{deepLink && <div className="rounded-xl bg-soft px-4 py-3 text-sm text-slate-500"><strong>Deep link</strong><br />{deepLink}</div>}<Button onClick={() => void generate()}><RefreshCw size={16} /> Generate a fresh code</Button><div className="my-2 flex items-center gap-4 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line"><span>or</span></div><Link className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border border-blue px-4 font-bold text-blue" href={`/bills/${billId}/summary`}><ArrowLeft size={18} /> Back to Summary</Link></div> : <Button className="min-h-14 w-full" onClick={() => void generate()}>Generate invite code</Button>}<p className="mt-6 text-center text-xs text-muted">Invite codes are short-lived and only work for this bill.</p></section></main>;
}
export default function InvitePage() { return <Protected><InviteContent /></Protected>; }
