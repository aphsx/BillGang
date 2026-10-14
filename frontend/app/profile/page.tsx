"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Protected, useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { Avatar } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

function ProfileContent() {
  const { user, signOut, refresh } = useAuth();
  const { t, locale, setLocale } = useI18n();
  const [name, setName] = useState("");
  const [promptpay, setPromptpay] = useState("");
  const [avatar, setAvatar] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(user?.display_name || "");
    setPromptpay(user?.promptpay_number || "");
  }, [user]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const form = new FormData();
      form.append("display_name", name);
      form.append("promptpay_number", promptpay);
      if (avatar) form.append("avatar_file", avatar);
      await api.updateProfile(form);
      await refresh();
      setMessage(t("profile.profileUpdated"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="tp-desk min-h-screen">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col px-4 pb-10 pt-4">
        <header className="mb-5 flex items-center justify-between gap-3">
          <Link href="/" className="tp-link text-sm">
            ← {t("common.back")}
          </Link>
          <span className="logo-word" style={{ fontSize: "18px" }}>
            {t("profile.title")}
          </span>
          <button
            type="button"
            onClick={() => setLocale(locale === "th" ? "en" : "th")}
            className="tp-link cursor-pointer text-xs"
          >
            {locale === "th" ? "EN" : "ไทย"}
          </button>
        </header>

        <section
          className="tp-slip tp-tear-bot"
          style={{
            padding: "24px 20px",
            filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
          }}
        >
          <div className="tp-center mb-5">
            <div className="flex justify-center">
              <Avatar size="large" user={user || undefined} />
            </div>
            <h1
              className="font-bold"
              style={{ fontSize: "18px", margin: "12px 0 4px" }}
            >
              {t("profile.yourProfile")}
            </h1>
            <p className="tp-faded" style={{ fontSize: "13px", margin: 0 }}>
              {user?.email}
            </p>
          </div>

          <hr className="tp-dash" style={{ margin: "0 0 16px" }} />

          <div className="mb-4">
            <div
              className="label tp-faded mb-2"
              style={{ fontSize: "12px" }}
            >
              {t("profile.language")}
            </div>
            <div
              className="grid grid-cols-2 gap-0 border-2 border-[var(--ink)]"
              role="group"
              aria-label={t("profile.language")}
            >
              <button
                type="button"
                className="cursor-pointer"
                style={{
                  minHeight: "40px",
                  border: 0,
                  background: locale === "th" ? "var(--ink)" : "var(--paper)",
                  color: locale === "th" ? "var(--paper)" : "var(--ink-faded)",
                  fontWeight: 700,
                  fontSize: "14px",
                  fontFamily: "var(--font-sans)",
                }}
                onClick={() => setLocale("th")}
              >
                ไทย
              </button>
              <button
                type="button"
                className="cursor-pointer"
                style={{
                  minHeight: "40px",
                  border: 0,
                  background: locale === "en" ? "var(--ink)" : "var(--paper)",
                  color: locale === "en" ? "var(--paper)" : "var(--ink-faded)",
                  fontWeight: 700,
                  fontSize: "14px",
                  fontFamily: "var(--font-sans)",
                }}
                onClick={() => setLocale("en")}
              >
                EN
              </button>
            </div>
          </div>

          <form onSubmit={submit} className="flex flex-col gap-4">
            {error && (
              <div className="tp-alert tp-alert-error" role="alert">
                {error}
              </div>
            )}
            {message && (
              <div className="tp-alert" role="status">
                {message}
              </div>
            )}

            <div>
              <label
                htmlFor="name"
                className="label block tp-faded"
                style={{ fontSize: "12px", marginBottom: "6px" }}
              >
                {t("profile.displayName")}
              </label>
              <input
                id="name"
                className="tp-input"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <label
                htmlFor="promptpay"
                className="label block tp-faded"
                style={{ fontSize: "12px", marginBottom: "6px" }}
              >
                {t("profile.promptpayNumber")}
              </label>
              <input
                id="promptpay"
                className="tp-input"
                value={promptpay}
                onChange={(e) => setPromptpay(e.target.value)}
                placeholder={t("profile.promptpayPlaceholder")}
              />
            </div>

            <div>
              <label
                htmlFor="avatar"
                className="label block tp-faded"
                style={{ fontSize: "12px", marginBottom: "6px" }}
              >
                {t("profile.avatarImage")}
              </label>
              <input
                id="avatar"
                className="tp-input"
                type="file"
                accept="image/*"
                onChange={(e) => setAvatar(e.target.files?.[0] || null)}
              />
            </div>

            <button
              type="submit"
              className="tp-btn w-full"
              disabled={saving}
              style={{
                minHeight: "48px",
                justifyContent: "center",
                fontSize: "15px",
                marginTop: "4px",
              }}
            >
              {saving ? t("common.saving") : t("profile.saveProfile")}
            </button>
          </form>

          <hr className="tp-dash" style={{ margin: "18px 0 14px" }} />

          <button
            type="button"
            className="tp-btn tp-btn-paper w-full"
            style={{
              minHeight: "48px",
              justifyContent: "center",
              fontSize: "15px",
              border: "2px solid var(--ink)",
              boxShadow: "none",
            }}
            onClick={() => {
              signOut();
              window.location.href = "/login";
            }}
          >
            {t("profile.signOut")}
          </button>
        </section>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Protected>
      <ProfileContent />
    </Protected>
  );
}
