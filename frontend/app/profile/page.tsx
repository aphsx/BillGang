"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { Avatar } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

function ProfileContent() {
  const { user, patchUser, refresh } = useAuth();
  const { t } = useI18n();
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

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const nextName = name.trim();
    const nextPromptpay = promptpay.trim();
    const avatarFile = avatar;
    setError("");
    patchUser({
      display_name: nextName || null,
      promptpay_number: nextPromptpay || null,
    });
    setAvatar(null);
    setEditing(false);
    setMessage(t("profile.profileUpdated"));

    const form = new FormData();
    form.append("display_name", nextName);
    form.append("promptpay_number", nextPromptpay);
    if (avatarFile) form.append("avatar_file", avatarFile);
    setSaving(true);
    void api
      .updateProfile(form)
      .then(() => refresh())
      .catch((err) => {
        setError(err instanceof Error ? err.message : t("common.error"));
        setMessage("");
      })
      .finally(() => setSaving(false));
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-col px-4 py-6 pb-10">
      <section className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-5 text-center">
          <div className="flex justify-center">
            <Avatar size="large" user={user || undefined} />
          </div>
          <h1 className="mt-3 text-lg font-bold text-slate-900">
            {user?.display_name || "—"}
          </h1>
          {user?.email && !user.email.endsWith("@billgang.local") ? (
            <p className="mt-0.5 truncate text-xs text-slate-500">{user.email}</p>
          ) : null}
        </div>

        {error && (
          <div
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            role="alert"
          >
            {error}
          </div>
        )}
        {message && (
          <div
            className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700"
            role="status"
          >
            {message}
          </div>
        )}

        {!editing ? (
          <>
            <dl className="m-0 mb-5 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/75 px-3.5">
              <div className="flex items-center justify-between gap-3 py-3 text-sm">
                <dt className="text-slate-500">{t("profile.displayName")}</dt>
                <dd className="m-0 font-medium text-slate-900">{user?.display_name || "—"}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3 text-sm">
                <dt className="text-slate-500">{t("profile.promptpayNumber")}</dt>
                <dd className="m-0 font-medium tabular-nums text-slate-900">
                  {user?.promptpay_number || "—"}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
              onClick={startEdit}
            >
              {t("common.edit")}
            </button>
          </>
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            <div>
              <label
                htmlFor="name"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                {t("profile.displayName")}
              </label>
              <input
                id="name"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <label
                htmlFor="promptpay"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                {t("profile.promptpayNumber")}
              </label>
              <input
                id="promptpay"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
                value={promptpay}
                onChange={(e) => setPromptpay(e.target.value)}
                placeholder={t("profile.promptpayPlaceholder")}
              />
            </div>

            <div>
              <label
                htmlFor="avatar"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                {t("profile.avatarImage")}
              </label>
              <input
                id="avatar"
                className="block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-200/80 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
                type="file"
                accept="image/*"
                onChange={(e) => setAvatar(e.target.files?.[0] || null)}
              />
            </div>

            <div className="mt-1 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                disabled={saving}
                onClick={cancelEdit}
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                disabled={saving}
              >
                {saving ? t("common.saving") : t("profile.saveProfile")}
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}

export default function ProfilePage() {
  return <ProfileContent />;
}
