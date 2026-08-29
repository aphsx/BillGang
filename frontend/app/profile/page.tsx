"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, LogOut, Save } from "lucide-react";
import { Protected, useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { Avatar, Button, ErrorMessage, Input } from "@/components/ui";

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
  return <main className="page"><Link className="muted" href="/"><ArrowLeft size={16} /> Back to bills</Link><section className="card form-card"><div className="auth-heading"><Avatar size="normal" user={user || undefined} /><h2 style={{ marginTop: 16 }}>Your profile</h2><p className="muted">{user?.email}</p></div><form onSubmit={submit}>{error && <ErrorMessage>{error}</ErrorMessage>}{message && <div className="success-message">{message}</div>}<div className="field"><label htmlFor="name">Display name</label><Input id="name" required value={name} onChange={(e) => setName(e.target.value)} /></div><div className="field"><label htmlFor="promptpay">PromptPay number</label><Input id="promptpay" value={promptpay} onChange={(e) => setPromptpay(e.target.value)} placeholder="08XXXXXXXX" /></div><div className="field"><label htmlFor="avatar">Avatar image</label><Input id="avatar" type="file" accept="image/*" onChange={(e) => setAvatar(e.target.files?.[0] || null)} /></div><Button type="submit" className="button-large" loading={saving}><Save size={17} /> Save profile</Button></form><Button variant="danger" className="button-large" style={{ marginTop: 12 }} onClick={() => { signOut(); window.location.href = "/login"; }}><LogOut size={17} /> Sign out</Button></section></main>;
}
export default function ProfilePage() { return <Protected><ProfileContent /></Protected>; }
