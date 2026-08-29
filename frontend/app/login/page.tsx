"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Logo, Button, ErrorMessage, Input } from "@/components/ui";
import { GoogleSignIn } from "@/components/google-sign-in";
import { useAuth } from "@/lib/auth";

export default function LoginPage() {
  const { user, loading, signIn, signInWithGoogle } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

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

  const handleGoogleCredential = useCallback(async (credential: string) => {
    setError("");
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle(credential);
      window.location.href = "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in with Google");
    } finally {
      setGoogleSubmitting(false);
    }
  }, [signInWithGoogle]);

  return (
    <main className="grid min-h-screen w-full place-items-center bg-bg p-6">
      <section className="w-full max-w-md">
        <div className="mb-8 text-center"><Logo /><h1 className="text-3xl">Welcome back</h1><p className="text-muted">Split the bill. Keep the friendship.</p></div>
        <form onSubmit={submit}>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="email">Email address</label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" /></div>
          <div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="password">Password</label><Input id="password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" autoComplete="current-password" /></div>
          <Button type="submit" className="min-h-14 w-full" loading={submitting}>Sign in</Button>
        </form>
        <div className="my-5 flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line"><span>or</span></div>
        {googleSubmitting && <p className="mb-3 text-center text-sm text-muted">Signing in with Google...</p>}
        <GoogleSignIn onCredential={handleGoogleCredential} loading={googleSubmitting} />
        <p className="my-5 text-center text-sm text-muted">New to BillGang? <Link className="font-bold text-blue" href="/register">Create an account</Link></p>
      </section>
    </main>
  );
}
