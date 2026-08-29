"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Link2, RefreshCw } from "lucide-react";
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
  useEffect(() => { void api.bill(billId).then(setDetails).catch((err) => setError(err.message)); }, [billId]);
  async function generate() {
    try { const result = await api.invite(billId); setCode(result.invite_code); setDeepLink(result.deep_link); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not create invite"); }
  }
  async function copy(value: string) { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1800); }
  if (!details) return <div className="screen-center"><span className="spinner" /></div>;
  return <main className="page"><BillNav bill={details.bill} />{error && <ErrorMessage>{error}</ErrorMessage>}<section className="card form-card" style={{ width: "min(580px,100%)" }}><div className="auth-heading"><div className="stat-icon" style={{ margin: "0 auto 18px" }}><Link2 /></div><h2>Bring your group together</h2><p className="muted">Share one code and everyone can join this bill.</p></div>{code ? <div className="grid"><div className="code">{code}</div><Button variant="ghost" onClick={() => void copy(code)}>{copied ? <Check size={17} /> : <Copy size={17} />} {copied ? "Copied" : "Copy invite code"}</Button>{deepLink && <div className="notice"><strong>Deep link</strong><br />{deepLink}</div>}<Button variant="primary" onClick={() => void generate()}><RefreshCw size={16} /> Generate a fresh code</Button></div> : <Button className="button-large" onClick={() => void generate()}>Generate invite code</Button>}<p className="footer-note">Invite codes are short-lived and only work for this bill.</p></section></main>;
}
export default function InvitePage() { return <Protected><InviteContent /></Protected>; }
