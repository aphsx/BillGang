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
  return (
    <button type={buttonProps.type || "button"} className={`button button-${variant} ${className}`.trim()} disabled={loading || buttonProps.disabled} {...buttonProps}>
      {loading ? <LoaderCircle className="spin" size={17} /> : children}
    </button>
  );
}

export function Input({ className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`input ${className}`.trim()} {...props} />;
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
  return <Link className="brand" href="/">BillGang</Link>;
}

export function Avatar({ user, size = "normal" }: { user?: { display_name?: string | null; avatar_url?: string | null }; size?: "small" | "normal" }) {
  const name = user?.display_name || "Member";
  return user?.avatar_url ? <img className={`avatar avatar-${size}`} src={user.avatar_url} alt={name} /> : <span className={`avatar avatar-${size}`}>{name.slice(0, 1).toUpperCase()}</span>;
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
    <header className="screen-appbar" aria-label={billName}>
      <Link className="screen-back" href={backHref} aria-label="Go back"><ArrowLeft size={21} /></Link>
      <h1>{title}</h1>
      <span className="screen-action">{action || ""}</span>
    </header>
  );
}
