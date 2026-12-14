"use client";

import React from "react";
import { Loader2 } from "lucide-react";

interface MascotLoadingProps {
  /** Full screen viewport height or fit within container */
  fullScreen?: boolean;
  /** Kept for backward compatibility with existing callers */
  clip?: string;
  className?: string;
}

export function MascotLoading({
  fullScreen = true,
  className = "",
}: MascotLoadingProps) {
  if (fullScreen) {
    return (
      <div
        className={`flex min-h-[100dvh] w-full flex-col items-center justify-center gap-3 bg-slate-50 px-4 ${className}`}
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-7 w-7 animate-spin text-blue-600" aria-hidden="true" />
        <span className="text-sm font-medium text-slate-500">Loading…</span>
      </div>
    );
  }

  return (
    <div
      className={`flex min-h-40 w-full flex-col items-center justify-center gap-2.5 py-10 ${className}`}
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-6 w-6 animate-spin text-blue-600" aria-hidden="true" />
      <span className="text-sm text-slate-500">Loading…</span>
    </div>
  );
}
