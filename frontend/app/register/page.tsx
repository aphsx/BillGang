"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Logo, Button, ErrorMessage, Input } from "@/components/ui";
import { GoogleSignIn } from "@/components/google-sign-in";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export default function RegisterPage() {
  const router = useRouter();
  const { user, loading, signInWithGoogle, signUp } = useAuth();
  const { t } = useI18n();
  const [form, setForm] = useState({
    email: "",
    password: "",
    confirm: "",
    display_name: "",
    promptpay_number: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: event.target.value });

  useEffect(() => {
    if (!loading && user) router.push("/");
  }, [loading, user, router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (form.password !== form.confirm) {
      setError(t("common.error"));
      return;
    }
    setSubmitting(true);
    try {
      await signUp({
        email: form.email.trim(),
        password: form.password,
        password_confirm: form.confirm,
        display_name: form.display_name.trim(),
        promptpay_number: form.promptpay_number.trim() || null,
      });
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.registerFailed"));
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
        router.push("/");
      } catch (err) {
        setError(
          err instanceof Error ? err.message : t("auth.googleSignInFailed"),
        );
      } finally {
        setGoogleSubmitting(false);
      }
    },
    [router, signInWithGoogle, t],
  );

  return (
    <main className="relative grid min-h-screen w-full place-items-center bg-bg p-6">
      <div className="absolute right-5 top-5">
        <LanguageSwitcher />
      </div>
      <section className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Logo />
          <h1 className="mt-3 text-3xl font-bold">{t("auth.createAccount")}</h1>
          <p className="mt-1 text-muted">{t("auth.tagline")}</p>
        </div>
        <form onSubmit={submit}>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <div className="mb-4 grid gap-1.5">
            <label className="text-xs font-bold text-muted" htmlFor="display_name">
              {t("auth.fullName")}
            </label>
            <Input
              id="display_name"
              required
              value={form.display_name}
              onChange={update("display_name")}
              placeholder={t("auth.fullNamePlaceholder")}
            />
          </div>
          <div className="mb-4 grid gap-1.5">
            <label className="text-xs font-bold text-muted" htmlFor="email">
              {t("auth.email")}
            </label>
            <Input
              id="email"
              type="email"
              required
              value={form.email}
              onChange={update("email")}
              placeholder={t("auth.emailPlaceholder")}
            />
          </div>
          <div className="mb-4 grid gap-1.5">
            <label className="text-xs font-bold text-muted" htmlFor="promptpay_number">
              {t("profile.promptpayNumber")}{" "}
              <span className="text-muted">(Optional)</span>
            </label>
            <Input
              id="promptpay_number"
              value={form.promptpay_number}
              onChange={update("promptpay_number")}
              placeholder={t("profile.promptpayPlaceholder")}
            />
          </div>
          <div className="grid grid-cols-2 gap-3.5">
            <div className="mb-4 grid gap-1.5">
              <label className="text-xs font-bold text-muted" htmlFor="password">
                {t("auth.password")}
              </label>
              <Input
                id="password"
                type="password"
                minLength={8}
                required
                value={form.password}
                onChange={update("password")}
                autoComplete="new-password"
              />
            </div>
            <div className="mb-4 grid gap-1.5">
              <label className="text-xs font-bold text-muted" htmlFor="confirm">
                {t("auth.password")}
              </label>
              <Input
                id="confirm"
                type="password"
                minLength={8}
                required
                value={form.confirm}
                onChange={update("confirm")}
                autoComplete="new-password"
              />
            </div>
          </div>
          <Button type="submit" className="min-h-14 w-full" loading={submitting}>
            {submitting ? t("auth.creatingAccount") : t("auth.createAccount")}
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
          {t("auth.alreadyHaveAccount")}{" "}
          <Link className="font-bold text-blue" href="/login">
            {t("auth.signInHere")}
          </Link>
        </p>
      </section>
    </main>
  );
}
