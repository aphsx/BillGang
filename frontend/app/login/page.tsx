"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Logo, Button, ErrorMessage, Input } from "@/components/ui";
import { GoogleSignIn } from "@/components/google-sign-in";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export default function LoginPage() {
  const { user, loading, signIn, signInWithGoogle } = useAuth();
  const { t } = useI18n();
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
    try {
      await signIn(email.trim(), password);
      window.location.href = "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.loginFailed"));
    } finally {
      setSubmitting(false);
    }
  }

  const handleGoogleCredential = useCallback(
    async (credential: string) => {
      setError("");
      setGoogleSubmitting(true);
      try {
        await signInWithGoogle(credential);
        window.location.href = "/";
      } catch (err) {
        setError(
          err instanceof Error ? err.message : t("auth.googleSignInFailed"),
        );
      } finally {
        setGoogleSubmitting(false);
      }
    },
    [signInWithGoogle, t],
  );

  return (
    <main className="relative grid min-h-screen w-full place-items-center bg-bg p-6">
      <div className="absolute right-5 top-5">
        <LanguageSwitcher />
      </div>
      <section className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Logo />
          <h1 className="mt-3 text-3xl font-bold">{t("auth.welcomeBack")}</h1>
          <p className="mt-1 text-muted">{t("auth.tagline")}</p>
        </div>
        <form onSubmit={submit}>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div className="mb-4 grid gap-1.5">
            <label className="text-xs font-bold text-muted" htmlFor="email">
              {t("auth.email")}
            </label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("auth.emailPlaceholder")}
              autoComplete="email"
            />
          </div>
          <div className="mb-4 grid gap-1.5">
            <label className="text-xs font-bold text-muted" htmlFor="password">
              {t("auth.password")}
            </label>
            <Input
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t("auth.passwordPlaceholder")}
              autoComplete="current-password"
            />
          </div>
          <Button type="submit" className="min-h-14 w-full" loading={submitting}>
            {submitting ? t("auth.signingIn") : t("auth.signIn")}
          </Button>
        </form>
        <div className="my-5 flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
          <span>{t("common.or")}</span>
        </div>
        {googleSubmitting && (
          <p className="mb-3 text-center text-sm text-muted">
            {t("auth.signingInWithGoogle")}
          </p>
        )}
        <GoogleSignIn onCredential={handleGoogleCredential} loading={googleSubmitting} />
        <p className="my-5 text-center text-sm text-muted">
          {t("auth.newToBillGang")}{" "}
          <Link className="font-bold text-blue" href="/register">
            {t("auth.createAccount")}
          </Link>
        </p>
      </section>
    </main>
  );
}
