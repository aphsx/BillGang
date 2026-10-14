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
  const [editing, setEditing] = useState(false);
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

  function startEdit() {
    setName(user?.display_name || "");
    setPromptpay(user?.promptpay_number || "");
    setAvatar(null);
    setError("");
    setMessage("");
    setEditing(true);
  }

  function cancelEdit() {
    setName(user?.display_name || "");
    setPromptpay(user?.promptpay_number || "");
    setAvatar(null);
    setError("");
    setMessage("");
    setEditing(false);
  }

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
      setAvatar(null);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="tp-desk min-h-screen">
      <header className="tp-printer sticky top-0 z-40 w-full">
        <div
          className="tp-printer-in mx-auto w-full max-w-md"
          style={{ padding: "12px 16px 14px" }}
        >
          <Link
            href="/"
            className="tp-brand"
            style={{
              color: "var(--on-slot)",
              fontFamily: "var(--font-mono)",
              fontSize: "14px",
              textDecoration: "none",
            }}
          >
            ← {t("common.back")}
          </Link>
          <nav className="tp-nav" style={{ gap: "8px" }}>
            <button
              type="button"
              onClick={() => setLocale(locale === "th" ? "en" : "th")}
              className="tp-btn tp-btn-paper"
              style={{
                minHeight: "32px",
                padding: "0 10px",
                fontSize: "12px",
                boxShadow: "none",
              }}
            >
              {locale === "th" ? "EN" : "ไทย"}
            </button>
          </nav>
        </div>
        <div className="tp-slot-gap" aria-hidden="true" />
      </header>

      <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-6 pb-10">
        <section
          className="tp-slip tp-tear-top tp-tear-bot tp-receipt w-full"
          style={{
            padding: "28px 22px 22px",
            filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
          }}
        >
          <div className="receipt-title tp-center" style={{ fontSize: "18px" }}>
            {t("profile.title").toUpperCase()}
          </div>
          <div className="tp-center tp-faded" style={{ fontSize: "12px", marginTop: "2px" }}>
            {t("profile.yourProfile")}
          </div>

          <hr className="tp-dash" style={{ margin: "14px 0 16px" }} />

          <div className="tp-center mb-4">
            <div className="flex justify-center">
              <Avatar size="large" user={user || undefined} />
            </div>
            <p
              className="font-bold mt-3"
              style={{ fontSize: "16px", margin: "12px 0 0" }}
            >
              {user?.display_name || "—"}
            </p>
            <p className="tp-soft truncate" style={{ fontSize: "13px", margin: "4px 0 0" }}>
              {user?.email}
            </p>
          </div>

          <hr className="tp-dash" style={{ margin: "0 0 16px" }} />

          {error && (
            <div className="tp-alert tp-alert-error mb-4" role="alert">
              {error}
            </div>
          )}
          {message && (
            <div className="tp-alert mb-4" role="status">
              {message}
            </div>
          )}

          {!editing ? (
            <>
              <div className="flex flex-col gap-3 mb-4">
                <div className="tp-line">
                  <span className="tp-faded">{t("profile.displayName")}</span>
                  <span>{user?.display_name || "—"}</span>
                </div>
                <div className="tp-line">
                  <span className="tp-faded">{t("profile.promptpayNumber")}</span>
                  <span>{user?.promptpay_number || "—"}</span>
                </div>
              </div>

              <button
                type="button"
                className="tp-btn w-full"
                style={{
                  minHeight: "48px",
                  justifyContent: "center",
                  fontSize: "15px",
                }}
                onClick={startEdit}
              >
                {t("common.edit")}
              </button>
            </>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-4">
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

              <button
                type="button"
                className="tp-btn tp-btn-paper w-full"
                disabled={saving}
                style={{
                  minHeight: "44px",
                  justifyContent: "center",
                  fontSize: "14px",
                  border: "2px solid var(--ink)",
                  boxShadow: "none",
                }}
                onClick={cancelEdit}
              >
                {t("common.cancel")}
              </button>
            </form>
          )}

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
