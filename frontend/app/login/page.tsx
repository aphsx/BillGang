"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo, Button, ErrorMessage, Input } from "@/components/ui";
import { useAuth } from "@/lib/auth";

export default function LoginPage() {
  const { user, loading, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) window.location.href = "/";
  }, [loading, user]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try { await signIn(email.trim(), password); window.location.href = "/"; }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to sign in"); }
    finally { setSubmitting(false); }
  }

  return (
    <main className="auth-page">
      <section className="card auth-card">
        <div className="auth-heading"><Logo /><h1>Welcome back</h1><p className="muted">Split the bill. Keep the friendship.</p></div>
        <form onSubmit={submit}>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div className="field"><label htmlFor="email">Email address</label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" /></div>
          <div className="field"><label htmlFor="password">Password</label><Input id="password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" autoComplete="current-password" /></div>
          <Button type="submit" className="button-large" loading={submitting}>Sign in</Button>
        </form>
        <p className="auth-switch">New to BillGang? <Link href="/register">Create an account</Link></p>
      </section>
    </main>
  );
}
