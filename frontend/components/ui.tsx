"use client";

import Link from "next/link";
import { ArrowRight, CircleAlert, LoaderCircle, Receipt, Sparkles } from "lucide-react";

export function Button({
  children,
  variant = "primary",
  loading = false,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger"; loading?: boolean }) {
  return (
    <button type={props.type || "button"} className={`button button-${variant}`} disabled={loading || props.disabled} {...props}>
      {loading ? <LoaderCircle className="spin" size={17} /> : children}
    </button>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className="input" {...props} />;
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>;
}

export function ErrorMessage({ children }: { children: React.ReactNode }) {
  return <div className="error-message"><CircleAlert size={17} />{children}</div>;
}

export function EmptyState({ title, text, href, action }: { title: string; text: string; href?: string; action?: string }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Receipt size={26} /></div>
      <h3>{title}</h3>
      <p>{text}</p>
      {href && <Link className="button button-primary" href={href}>{action || "Get started"} <ArrowRight size={17} /></Link>}
    </div>
  );
}

export function Logo() {
  return <Link className="brand" href="/"><span className="brand-mark"><Sparkles size={17} /></span><span>Bill<span className="brand-accent">Gang</span></span></Link>;
}

export function Avatar({ user, size = "normal" }: { user?: { display_name?: string | null; avatar_url?: string | null }; size?: "small" | "normal" }) {
  const name = user?.display_name || "Member";
  return user?.avatar_url ? <img className={`avatar avatar-${size}`} src={user.avatar_url} alt={name} /> : <span className={`avatar avatar-${size}`}>{name.slice(0, 1).toUpperCase()}</span>;
}
