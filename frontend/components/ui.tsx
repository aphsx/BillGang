"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, CircleAlert, LoaderCircle, Receipt } from "lucide-react";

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
      ? "bg-[#fff0f0] text-red"
      : "bg-blue text-white hover:bg-blue-dark";
  return (
    <button type={buttonProps.type || "button"} className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] border-0 px-[17px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${variantClass} ${className}`.trim()} disabled={loading || buttonProps.disabled} {...buttonProps}>
      {loading ? <LoaderCircle className="animate-spin" size={17} /> : children}
    </button>
  );
}

export function Input({ className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`w-full rounded-xl border border-line bg-input px-3.5 py-[13px] text-ink outline-none focus:border-blue focus:ring-2 focus:ring-blue/15 ${className}`.trim()} {...props} />;
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-white p-5 shadow-[0_4px_16px_rgba(44,50,70,0.03)] ${className}`.trim()}>{children}</section>;
}

export function ErrorMessage({ children }: { children: React.ReactNode }) {
  return <div className="mb-4 flex items-center gap-2 rounded-xl border border-red/25 bg-[#fff0f0] px-3 py-2.5 text-[13px] text-red"><CircleAlert size={17} />{children}</div>;
}

export function EmptyState({ title, text, href, action }: { title: string; text: string; href?: string; action?: string }) {
  return (
    <div className="p-12 px-5 text-center">
      <div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-[14px] bg-soft text-blue"><Receipt size={26} /></div>
      <h3>{title}</h3>
      {text && <p className="mb-[22px] text-muted">{text}</p>}
      {href && <Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] bg-blue px-[17px] font-bold text-white" href={href}>{action || "Get started"} <ArrowRight size={17} /></Link>}
    </div>
  );
}

export function Logo() {
  return <Link className="inline-flex items-center text-xl font-bold text-blue" href="/">BillGang</Link>;
}

export function Avatar({ user, size = "normal" }: { user?: { display_name?: string | null; avatar_url?: string | null }; size?: "small" | "normal" }) {
  const name = user?.display_name || "Member";
  const sizeClass = size === "small" ? "h-7 w-7 text-[11px]" : "h-[38px] w-[38px]";
  const commonClass = `grid flex-none place-items-center rounded-full bg-[#dce1ff] font-bold text-blue object-cover ${sizeClass}`;
  return user?.avatar_url ? <img className={commonClass} src={user.avatar_url} alt={name} /> : <span className={commonClass}>{name.slice(0, 1).toUpperCase()}</span>;
}

export function ScreenAppBar({
  title,
  backHref = "/",
  action,
  billName,
}: {
  title: string;
  backHref?: string;
  action?: React.ReactNode;
  billName?: string;
}) {
  return (
    <header className="flex h-16 items-center justify-start gap-2.5 bg-bg px-5" aria-label={billName}>
      <Link className="flex w-11 items-center gap-1 text-blue" href={backHref} aria-label="Go back"><ArrowLeft size={21} /></Link>
      <h1 className="mb-0 flex-1 text-center text-lg">{title}</h1>
      <span className="min-w-11 text-right font-bold text-blue">{action || ""}</span>
    </header>
  );
}
