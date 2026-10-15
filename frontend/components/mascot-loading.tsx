"use client";

import React from "react";

interface MascotLoadingProps {
  /** Full screen viewport height or fit within container */
  fullScreen?: boolean;
  /** Custom mascot clip: defaults to tp-clip-scanning-items or tp-clip-calculating */
  clip?: string;
  className?: string;
}

export function MascotLoading({
  fullScreen = true,
  clip = "tp-clip-scanning-items",
  className = "",
}: MascotLoadingProps) {
  if (fullScreen) {
    return (
      <div
        className={`tp-desk flex min-h-[100dvh] w-full flex-col items-center justify-center gap-4 px-4 ${className}`}
        role="status"
        aria-live="polite"
      >
        <div
          className={`tp-sprite ${clip}`}
          role="img"
          aria-label="Loading..."
        />
      </div>
    );
  }

  return (
    <div
      className={`grid min-h-48 w-full place-items-center py-8 ${className}`}
      role="status"
      aria-live="polite"
    >
      <div
        className={`tp-sprite ${clip}`}
        role="img"
        aria-label="Loading..."
      />
    </div>
  );
}
