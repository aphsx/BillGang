"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Logo, Button, ErrorMessage, Input } from "@/components/ui";
import { GoogleSignIn } from "@/components/google-sign-in";
import { useAuth } from "@/lib/auth";

export default function RegisterPage() {
  const { user, loading, signInWithGoogle, signUp } = useAuth();
  const [form, setForm] = useState({ email: "", password: "", confirm: "", display_name: "", promptpay_number: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: event.target.value });

  useEffect(() => { if (!loading && user) window.location.href = "/"; }, [loading, user]);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError("");
    if (form.password !== form.confirm) { setError("Passwords do not match"); return; }
    setSubmitting(true);
    try {
      await signUp({
        email: form.email.trim(),
        password: form.password,
        password_confirm: form.confirm,
        display_name: form.display_name.trim(),
        promptpay_number: form.promptpay_number.trim() || null,
      });
      window.location.href = "/";
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to create account"); }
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
        <div className="mb-8 text-center"><Logo /><h1 className="text-3xl">Start splitting fairly</h1><p className="text-muted">Create your free BillGang account.</p></div>
        <form onSubmit={submit}>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="display_name">Your name</label><Input id="display_name" required value={form.display_name} onChange={update("display_name")} placeholder="What should friends call you?" /></div>
          <div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="email">Email address</label><Input id="email" type="email" required value={form.email} onChange={update("email")} placeholder="you@example.com" /></div>
          <div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="promptpay_number">PromptPay number <span className="text-muted">(optional)</span></label><Input id="promptpay_number" value={form.promptpay_number} onChange={update("promptpay_number")} placeholder="08XXXXXXXX" /></div>
          <div className="grid grid-cols-2 gap-3.5"><div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="password">Password</label><Input id="password" type="password" minLength={8} required value={form.password} onChange={update("password")} autoComplete="new-password" /></div><div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="confirm">Confirm</label><Input id="confirm" type="password" minLength={8} required value={form.confirm} onChange={update("confirm")} autoComplete="new-password" /></div></div>
          <Button type="submit" className="min-h-14 w-full" loading={submitting}>Create account</Button>
        </form>
        <div className="my-5 flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line"><span>or</span></div>
        {googleSubmitting && <p className="mb-3 text-center text-sm text-muted">Signing in with Google...</p>}
        <GoogleSignIn onCredential={handleGoogleCredential} loading={googleSubmitting} />
        <p className="my-5 text-center text-sm text-muted">Already have an account? <Link className="font-bold text-blue" href="/login">Sign in</Link></p>
      </section>
    </main>
  );
}
