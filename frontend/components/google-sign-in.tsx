"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";

const GOOGLE_SCRIPT_ID = "google-identity-services";
const GOOGLE_SCRIPT_SRC = "https://accounts.google.com/gsi/client";

type GoogleSignInProps = {
  onCredential: (credential: string) => Promise<void>;
  loading?: boolean;
};

export function GoogleSignIn({ onCredential, loading = false }: GoogleSignInProps) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!clientId) {
      setError("Google Sign-In is not configured");
      return;
    }

    if (window.google) {
      setReady(true);
      return;
    }

    let active = true;
    let script = document.getElementById(GOOGLE_SCRIPT_ID) as HTMLScriptElement | null;

    const handleLoad = () => {
      if (active) setReady(true);
    };
    const handleError = () => {
      if (active) setError("Unable to load Google Sign-In");
    };

    if (!script) {
      script = document.createElement("script");
      script.id = GOOGLE_SCRIPT_ID;
      script.src = GOOGLE_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", handleLoad);
    script.addEventListener("error", handleError);

    return () => {
      active = false;
      script?.removeEventListener("load", handleLoad);
      script?.removeEventListener("error", handleError);
    };
  }, [clientId]);

  const initializedRef = useRef(false);

  useEffect(() => {
    if (!clientId || !ready || !buttonRef.current || !window.google) return;

    if (!initializedRef.current) {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          setError("");
          void onCredential(response.credential);
        },
        ux_mode: "popup",
      });
      initializedRef.current = true;
    }

    buttonRef.current.replaceChildren();
    const buttonWidth = Math.min(400, buttonRef.current.clientWidth || 400);
    window.google.accounts.id.renderButton(buttonRef.current, {
      theme: "filled_black",
      size: "large",
      width: buttonWidth,
      text: "signin_with",
    });
  }, [clientId, onCredential, ready]);

  if (!clientId) return <p className="mb-3 text-center text-sm text-muted">{error || "Google Sign-In is not configured"}</p>;
  if (error) return <p className="mb-3 text-center text-sm text-muted">{error}</p>;

  return (
    <div className="relative grid w-full justify-items-center">
      {!ready && <p className="mb-3 text-center text-sm text-muted">Loading Google Sign-In...</p>}
      <button type="button" className="inline-flex min-h-12 w-full max-w-sm items-center justify-center gap-3 border-2 border-[var(--ink)] bg-[var(--ink)] px-4 font-bold text-[var(--paper)]" disabled={!ready || loading}>
        {loading ? <LoaderCircle className="animate-spin" size={20} /> : <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M21.35 12.27c0-.78-.07-1.54-.24-2.27H12v4.3h5.24c-.23 1.48-1.69 2.74-3.49 3.58v3h2.82c1.65-1.52 2.78-3.76 2.78-6.61Z" />
          <path fill="#34A853" d="M12 21.99c2.43 0 4.47-.8 5.96-2.17l-2.82-3c-.78.52-1.78.83-3.14.83-2.4 0-4.43-1.62-5.16-3.8H3.92v3.09A9 9 0 0 0 12 21.99Z" />
          <path fill="#FBBC05" d="M6.84 13.85c-.18-.52-.28-1.08-.28-1.65s.1-1.13.28-1.65V7.46H3.92A9 9 0 0 0 3 12.2c0 1.45.35 2.81.92 4.02l2.92-2.37Z" />
          <path fill="#EA4335" d="M12 5.2c1.32 0 2.5.45 3.43 1.34l2.58-2.58C16.46 2.52 14.43 1.5 12 1.5a9 9 0 0 0-8.08 4.74l2.92 2.37C7.57 6.82 9.6 5.2 12 5.2Z" />
        </svg>}
        {loading ? "Signing in with Google..." : "Sign in with Google"}
      </button>
      <div className={`absolute inset-0 z-10 w-full max-w-sm opacity-0 ${loading ? "pointer-events-none" : ""}`} ref={buttonRef} />
    </div>
  );
}
