"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, CircleAlert, LoaderCircle, Receipt } from "lucide-react";
import { LanguageSwitcher } from "@/components/language-switcher";

export function Button({
  children,
  variant = "primary",
  loading = false,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger"; loading?: boolean }) {
  const { className = "", ...buttonProps } = props;
  const variantClass = variant === "ghost"
    ? "border border-blue bg-transparent text-blue"
    : variant === "danger"
      ? "bg-red-50 text-red"
      : "bg-blue text-white hover:bg-blue-dark";
  return (
    <button type={buttonProps.type || "button"} className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-0 px-4 font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variantClass} ${className}`.trim()} disabled={loading || buttonProps.disabled} {...buttonProps}>
      {loading ? <LoaderCircle className="animate-spin" size={17} /> : children}
    </button>
  );
}

export function Input({ className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`w-full rounded-xl border border-line bg-input px-4 py-3 text-ink outline-none focus:border-blue focus:ring-2 focus:ring-blue/15 ${className}`.trim()} {...props} />;
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-white p-5 shadow-sm ${className}`.trim()}>{children}</section>;
}

export function ErrorMessage({ children }: { children: React.ReactNode }) {
  return <div className="mb-4 flex items-center gap-2 rounded-xl border border-red/25 bg-red-50 px-3 py-2.5 text-sm text-red"><CircleAlert size={17} />{children}</div>;
}

export function EmptyState({ title, text, href, action }: { title?: string; text: string; href?: string; action?: string }) {
  return (
    <div className="p-12 px-5 text-center">
      <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-soft text-blue"><Receipt size={26} /></div>
      {title && <h3>{title}</h3>}
      {text && <p className="mb-6 text-muted">{text}</p>}
      {href && <Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-blue px-4 font-bold text-white" href={href}>{action || "Get started"} <ArrowRight size={17} /></Link>}
    </div>
  );
}

export function Logo() {
  return <Link className="inline-flex items-center text-xl font-bold text-blue" href="/">BillGang</Link>;
}

function readableEmail(email?: string | null) {
  if (!email || email.endsWith("@billgang.local")) return "";
  return email;
}

export function personName(
  user?: { display_name?: string | null; email?: string | null } | null,
  fallback = "Member",
) {
  return (user?.display_name || readableEmail(user?.email) || fallback).trim();
}

export function shortName(user?: { display_name?: string | null; email?: string | null }) {
  const raw = personName(user);
  return (raw.split(/\s+/)[0] || raw).slice(0, 3);
}

/** Complete display name (shortName truncates to 3 chars, meant for avatars/tight chips). */
export function fullName(user?: { display_name?: string | null; email?: string | null }) {
  const email = readableEmail(user?.email);
  return (user?.display_name || email.split("@")[0] || "Member").trim();
}

export function Avatar({
  user,
  size = "normal",
  className = "",
}: {
  user?: { display_name?: string | null; email?: string | null; avatar_url?: string | null };
  size?: "tiny" | "small" | "normal" | "large";
  className?: string;
}) {
  const name = personName(user);
  const initials = shortName(user);
  const sizeClass = size === "tiny" ? "h-5 w-5 text-[10px]" : size === "small" ? "h-7 w-7 text-xs" : size === "large" ? "h-24 w-24 text-3xl" : "h-10 w-10";
  const commonClass = `grid flex-none shrink-0 place-items-center overflow-hidden rounded-full bg-indigo-100 font-bold text-blue object-cover ${sizeClass} ${className}`.trim();
  return user?.avatar_url
    // eslint-disable-next-line @next/next/no-img-element
    ? <img className={commonClass} src={user.avatar_url} alt={name} />
    : <span className={commonClass}>{initials.slice(0, 1).toUpperCase()}</span>;
}

/** Compact assigned-person faces that stay within the row. */
export function AvatarStack({
  users,
  max = 5,
}: {
  users: { display_name?: string | null; email?: string | null; avatar_url?: string | null }[];
  max?: number;
}) {
  if (users.length === 0) return null;
  const shown = users.slice(0, max);
  const extra = users.length - shown.length;
  return (
    <div className="flex shrink-0 items-center gap-1" aria-label="Assigned people">
      {shown.map((user, index) => (
        <Avatar
          key={`${user.display_name || user.email || "m"}-${index}`}
          size="tiny"
          user={user}
          className="ring-2 ring-white"
        />
      ))}
      {extra > 0 && (
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-slate-100 px-1 text-[10px] font-bold text-muted ring-2 ring-white">
          +{extra}
        </span>
      )}
    </div>
  );
}

export function downloadSvg(id: string, filename: string) {
  const svg = document.getElementById(id);
  if (!(svg instanceof SVGSVGElement)) return;
  const source = new XMLSerializer().serializeToString(svg);
  const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function ScreenAppBar({
  title,
  backHref = "/",
  action,
  billName,
  showLanguageSwitcher = false,
}: {
  title: string;
  backHref?: string;
  action?: React.ReactNode;
  billName?: string;
  showLanguageSwitcher?: boolean;
}) {
  return (
    <header className="flex h-16 items-center justify-start gap-3 bg-bg px-5" aria-label={billName}>
      <Link className="flex w-11 items-center gap-1 text-blue" href={backHref} aria-label="Go back"><ArrowLeft size={20} /></Link>
      <h1 className="mb-0 flex-1 text-center text-lg">{title}</h1>
      <div className="min-w-11 text-right font-bold text-blue">
        {action ? (
          action
        ) : showLanguageSwitcher ? (
          <LanguageSwitcher variant="pill" />
        ) : null}
      </div>
    </header>
  );
}
