"use client";

import { useEffect, useState } from "react";
import { LogOut, Save } from "lucide-react";
import { Protected, useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { Avatar, Button, ErrorMessage, Input, ScreenAppBar } from "@/components/ui";

function ProfileContent() {
  const { user, signOut, refresh } = useAuth();
  const [name, setName] = useState("");
  const [promptpay, setPromptpay] = useState("");
  const [avatar, setAvatar] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { setName(user?.display_name || ""); setPromptpay(user?.promptpay_number || ""); }, [user]);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    try { const form = new FormData(); form.append("display_name", name); form.append("promptpay_number", promptpay); if (avatar) form.append("avatar_file", avatar); await api.updateProfile(form); await refresh(); setMessage("Profile updated."); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not update profile"); }
    finally { setSaving(false); }
  }
  return <main className="mx-auto min-h-screen w-full max-w-xl bg-bg px-5 pb-8"><ScreenAppBar title="Profile" /><section className="mx-auto my-4 w-full rounded-2xl border border-line bg-white p-5 shadow-[0_4px_16px_rgba(44,50,70,0.03)]"><div className="mb-[30px] text-center"><Avatar size="normal" user={user || undefined} /><h2 className="mt-4">Your profile</h2><p className="text-muted">{user?.email}</p></div><form onSubmit={submit}>{error && <ErrorMessage>{error}</ErrorMessage>}{message && <div className="mb-4 rounded-xl bg-[#e9faf4] px-3 py-2.5 text-[13px] text-success">{message}</div>}<div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="name">Display name</label><Input id="name" required value={name} onChange={(e) => setName(e.target.value)} /></div><div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="promptpay">PromptPay number</label><Input id="promptpay" value={promptpay} onChange={(e) => setPromptpay(e.target.value)} placeholder="08XXXXXXXX" /></div><div className="mb-4 grid gap-1.5"><label className="text-xs font-bold text-muted" htmlFor="avatar">Avatar image</label><Input id="avatar" type="file" accept="image/*" onChange={(e) => setAvatar(e.target.files?.[0] || null)} /></div><Button type="submit" className="min-h-[52px] w-full" loading={saving}><Save size={17} /> Save profile</Button></form><Button variant="danger" className="mt-3 min-h-[52px] w-full" onClick={() => { signOut(); window.location.href = "/login"; }}><LogOut size={17} /> Sign out</Button></section></main>;
}
export default function ProfilePage() { return <Protected><ProfileContent /></Protected>; }
