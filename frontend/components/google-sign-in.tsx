"use client";

import { useEffect, useRef, useState } from "react";

const GOOGLE_SCRIPT_ID = "google-identity-services";
const GOOGLE_SCRIPT_SRC = "https://accounts.google.com/gsi/client";

type GoogleSignInProps = {
  onCredential: (credential: string) => Promise<void>;
};

export function GoogleSignIn({ onCredential }: GoogleSignInProps) {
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

  useEffect(() => {
    if (!clientId || !ready || !buttonRef.current || !window.google) return;

    buttonRef.current.replaceChildren();
    const buttonWidth = Math.min(400, buttonRef.current.clientWidth || 400);
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (response) => {
        setError("");
        void onCredential(response.credential);
      },
      ux_mode: "popup",
    });
    window.google.accounts.id.renderButton(buttonRef.current, {
      theme: "outline",
      size: "large",
      width: buttonWidth,
      text: "continue_with",
    });
  }, [clientId, onCredential, ready]);

  if (!clientId) return <p className="mb-3 text-center text-[13px] text-muted">{error || "Google Sign-In is not configured"}</p>;
  if (error) return <p className="mb-3 text-center text-[13px] text-muted">{error}</p>;

  return (
    <div className="grid min-h-10 justify-items-center">
      {!ready && <p className="mb-3 text-center text-[13px] text-muted">Loading Google Sign-In...</p>}
      <div ref={buttonRef} />
    </div>
  );
}
