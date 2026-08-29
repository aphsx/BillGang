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
  if (!details) return <div className="grid min-h-[70vh] place-items-center"><span className="h-7 w-7 animate-spin rounded-full border-[3px] border-soft border-t-blue" /></div>;
  return <main className="mx-auto min-h-screen w-full max-w-xl bg-bg px-5 pb-8"><BillNav bill={details.bill} title="Invite" backHref={`/bills/${billId}/summary`} /><section className="pt-4 text-center"><div className="relative mx-auto grid h-40 w-40 place-items-center rounded-full bg-soft text-blue"><Link2 size={72} /><span className="absolute -bottom-0.5 -right-0.5 grid h-10 w-10 place-items-center rounded-full bg-blue text-white"><Link2 size={24} /></span></div><h1 className="my-6 mb-2 text-[28px] font-bold leading-tight">Invite Friends</h1><p className="mb-7 text-base text-muted">Share this code with your friends to split the bill together.</p></section>{error && <ErrorMessage>{error}</ErrorMessage>}<section className="mx-auto my-4 w-full rounded-2xl border border-line bg-white p-5 shadow-[0_4px_16px_rgba(44,50,70,0.03)]">{code ? <div className="grid gap-4"><div className="rounded-xl bg-soft p-[18px] text-center text-[26px] font-bold tracking-[4px] text-blue">{code}</div><Button variant="ghost" onClick={() => void copy(code)}>{copied ? <Check size={17} /> : <Copy size={17} />} {copied ? "Copied" : "Copy Code"}</Button>{deepLink && <div className="rounded-xl bg-soft px-4 py-3 text-[13px] text-[#626b82]"><strong>Deep link</strong><br />{deepLink}</div>}<Button onClick={() => void generate()}><RefreshCw size={16} /> Generate a fresh code</Button><div className="my-2 flex items-center gap-4 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line"><span>or</span></div><Link className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[14px] border border-blue px-[17px] font-bold text-blue" href={`/bills/${billId}/summary`}><ArrowLeft size={18} /> Back to Summary</Link></div> : <Button className="min-h-[52px] w-full" onClick={() => void generate()}>Generate invite code</Button>}<p className="mt-6 text-center text-xs text-muted">Invite codes are short-lived and only work for this bill.</p></section></main>;
}
export default function InvitePage() { return <Protected><InviteContent /></Protected>; }
