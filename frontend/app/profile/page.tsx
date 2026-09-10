"use client";

import { useEffect, useState } from "react";
import { Globe, LogOut, Save } from "lucide-react";
import { Protected, useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { Avatar, Button, ErrorMessage, Input, ScreenAppBar } from "@/components/ui";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useI18n } from "@/lib/i18n";

function ProfileContent() {
  const { user, signOut, refresh } = useAuth();
  const { t } = useI18n();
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
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
      <ScreenAppBar title={t("profile.title")} showLanguageSwitcher={false} />
      <section className="mx-auto my-4 w-full rounded-2xl border border-line bg-white p-5 shadow-sm">
        <div className="mb-6 text-center">
          <div className="flex justify-center">
            <Avatar size="large" user={user || undefined} />
          </div>
          <h2 className="mt-4 text-xl font-bold">{t("profile.yourProfile")}</h2>
          <p className="text-sm text-muted">{user?.email}</p>
        </div>

        {/* Language Selection Card */}
        <div className="mb-6 rounded-2xl border border-line bg-slate-50/70 p-3.5">
          <div className="mb-2.5 flex items-center gap-2">
            <Globe size={16} className="text-blue" />
            <div>
              <div className="text-xs font-bold text-ink">{t("profile.language")}</div>
              <div className="text-[11px] text-muted">{t("profile.languageDesc")}</div>
            </div>
          </div>
          <LanguageSwitcher variant="select" />
        </div>

        <form onSubmit={submit}>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          {message && (
            <div className="mb-4 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-700">
              {message}
            </div>
          )}

          <div className="mb-4 grid gap-1.5">
            <label className="text-xs font-bold text-muted" htmlFor="name">
              {t("profile.displayName")}
            </label>
            <Input
              id="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="mb-4 grid gap-1.5">
            <label className="text-xs font-bold text-muted" htmlFor="promptpay">
              {t("profile.promptpayNumber")}
            </label>
            <Input
              id="promptpay"
              value={promptpay}
              onChange={(e) => setPromptpay(e.target.value)}
              placeholder={t("profile.promptpayPlaceholder")}
            />
          </div>

          <div className="mb-6 grid gap-1.5">
            <label className="text-xs font-bold text-muted" htmlFor="avatar">
              {t("profile.avatarImage")}
            </label>
            <Input
              id="avatar"
              type="file"
              accept="image/*"
              onChange={(e) => setAvatar(e.target.files?.[0] || null)}
            />
          </div>

          <Button type="submit" className="min-h-14 w-full" loading={saving}>
            <Save size={17} /> {saving ? t("common.saving") : t("profile.saveProfile")}
          </Button>
        </form>

        <Button
          variant="danger"
          className="mt-3 min-h-14 w-full"
          onClick={() => {
            signOut();
            window.location.href = "/login";
          }}
        >
          <LogOut size={17} /> {t("profile.signOut")}
        </Button>
      </section>
    </main>
  );
}

export default function ProfilePage() {
  return (
    <Protected>
      <ProfileContent />
    </Protected>
  );
}
