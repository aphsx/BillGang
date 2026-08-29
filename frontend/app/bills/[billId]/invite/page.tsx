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
  if (!details) return <div className="screen-center"><span className="spinner" /></div>;
  return <main className="page"><BillNav bill={details.bill} title="Invite" backHref={`/bills/${billId}/summary`} /><section className="screen-intro"><div className="hero-illustration hero-illustration-large"><Link2 size={72} /><span><Link2 size={24} /></span></div><h1>Invite Friends</h1><p className="muted">Share this code with your friends to split the bill together.</p></section>{error && <ErrorMessage>{error}</ErrorMessage>}<section className="card form-card invite-card">{code ? <div className="grid"><div className="code">{code}</div><Button variant="ghost" onClick={() => void copy(code)}>{copied ? <Check size={17} /> : <Copy size={17} />} {copied ? "Copied" : "Copy Code"}</Button>{deepLink && <div className="notice"><strong>Deep link</strong><br />{deepLink}</div>}<Button variant="primary" onClick={() => void generate()}><RefreshCw size={16} /> Generate a fresh code</Button><div className="or-divider"><span>or</span></div><Link className="button button-ghost button-large" href={`/bills/${billId}/summary`}><ArrowLeft size={18} /> Back to Summary</Link></div> : <Button className="button-large" onClick={() => void generate()}>Generate invite code</Button>}<p className="footer-note">Invite codes are short-lived and only work for this bill.</p></section></main>;
}
export default function InvitePage() { return <Protected><InviteContent /></Protected>; }
