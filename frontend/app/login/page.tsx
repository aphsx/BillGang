"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { GoogleSignIn } from "@/components/google-sign-in";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export default function LoginPage() {
  const { user, loading, signIn, signInWithGoogle } = useAuth();
  const { t, locale, setLocale } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [theme, setTheme] = useState<"paper" | "night">("paper");

  useEffect(() => {
    if (!loading && user) window.location.href = "/";
  }, [loading, user]);

  useEffect(() => {
    const saved = (localStorage.getItem("billgang-theme") as "paper" | "night") || "paper";
    setTheme(saved);
    document.documentElement.setAttribute("data-theme", saved);
  }, []);

  const toggleTheme = () => {
    const next = theme === "paper" ? "night" : "paper";
    setTheme(next);
    localStorage.setItem("billgang-theme", next);
    document.documentElement.setAttribute("data-theme", next);
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      window.location.href = "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.loginFailed"));
    } finally {
      setSubmitting(false);
    }
  }

  const handleGoogleCredential = useCallback(
    async (credential: string) => {
      setError("");
      setGoogleSubmitting(true);
      try {
        await signInWithGoogle(credential);
        window.location.href = "/";
      } catch (err) {
        setError(
          err instanceof Error ? err.message : t("auth.googleSignInFailed"),
        );
      } finally {
        setGoogleSubmitting(false);
      }
    },
    [signInWithGoogle, t],
  );

  return (
    <div className="tp-desk min-h-screen flex flex-col justify-between items-center p-4 sm:p-8">
      <header className="w-full max-w-[400px] flex justify-between items-center py-2">
        <Link
          href="/"
          className="logo-word text-inherit hover:opacity-80 transition-opacity"
          style={{ fontSize: "18px" }}
        >
          BILLGANG
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="tp-btn tp-btn-paper"
            title="สลับธีมโต๊ะ"
            style={{
              minHeight: "32px",
              padding: "0 10px",
              fontSize: "12px",
              boxShadow: "none",
            }}
          >
            {theme === "paper" ? "NIGHT" : "PAPER"}
          </button>
          <button
            type="button"
            onClick={() => setLocale(locale === "th" ? "en" : "th")}
            className="tp-btn tp-btn-paper"
            title="เปลี่ยนภาษา"
            style={{
              minHeight: "32px",
              padding: "0 10px",
              fontSize: "12px",
              boxShadow: "none",
            }}
          >
            {locale === "th" ? "EN" : "ไทย"}
          </button>
        </div>
      </header>

      {/* Main Clean Thermal Receipt */}
      <main className="my-auto w-full max-w-[400px]">
        <div
          className="tp-slip tp-tear-top tp-tear-bot tp-receipt"
          style={{
            padding: "32px 28px 24px",
            boxSizing: "border-box",
          }}
        >
          {/* Header */}
          <div className="receipt-title tp-center" style={{ fontSize: "20px" }}>
            SIGN IN
          </div>
          <div className="tp-center tp-faded" style={{ fontSize: "13px", marginTop: "2px" }}>
            เข้าสู่ระบบเพื่อจัดการบิล
          </div>

          <hr className="tp-dash" style={{ margin: "14px 0 16px" }} />

          {/* Error Message */}
          {error && (
            <div
              className="tp-alert tp-alert-error"
              role="alert"
              style={{ marginBottom: "16px" }}
            >
              {error}
            </div>
          )}

          {/* Form */}
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div>
              <label
                htmlFor="email"
                className="label block tp-faded"
                style={{ fontSize: "12px", marginBottom: "6px" }}
              >
                อีเมล (EMAIL)
              </label>
              <input
                id="email"
                type="email"
                disabled
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                autoComplete="email"
                className="tp-input"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="label block tp-faded"
                style={{ fontSize: "12px", marginBottom: "6px" }}
              >
                รหัสผ่าน (PASSWORD)
              </label>
              <input
                id="password"
                type="password"
                disabled
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className="tp-input"
              />
            </div>

            <div style={{ marginTop: "8px" }}>
              <button
                type="submit"
                disabled
                className="tp-btn tp-btn-paper"
                style={{
                  width: "100%",
                  justifyContent: "center",
                  minHeight: "48px",
                  fontSize: "15px",
                  border: "2px solid var(--ink)",
                  background: "var(--paper)",
                  color: "var(--ink)",
                  boxShadow: "none",
                }}
              >
                เข้าสู่ระบบ
              </button>
            </div>
          </form>

          {/* Divider */}
          <div style={{ margin: "16px 0 14px" }}>
            <hr className="tp-dash" />
            <div
              className="tp-center tp-faded"
              style={{ fontSize: "12px", marginTop: "4px" }}
            >
              หรือเข้าสู่ระบบด้วย
            </div>
          </div>

          {/* Google Sign In */}
          {googleSubmitting && (
            <p
              className="tp-center tp-faded"
              style={{ fontSize: "13px", margin: "4px 0" }}
            >
              กำลังเข้าสู่ระบบผ่าน Google...
            </p>
          )}
          <div className="w-full flex justify-center">
            <GoogleSignIn
              onCredential={handleGoogleCredential}
              loading={googleSubmitting}
            />
          </div>

          <hr className="tp-dash" style={{ margin: "20px 0 14px" }} />

          {/* Register Link */}
          <div className="tp-center" style={{ fontSize: "14px" }}>
            <span className="tp-soft">ยังไม่มีบัญชี?</span>{" "}
            <Link href="/register" className="tp-link tp-accent">
              <b>สมัครสมาชิก</b>
            </Link>
          </div>

          {/* Barcode */}
          <div className="flex justify-center mt-4 mb-2">
            <img
              className="tp-px"
              src="/_blob/5f05751c62c38089cf13c92d6e33257d"
              alt=""
              width="180"
              height="36"
              style={{ width: "180px", height: "36px" }}
            />
          </div>

          {/* Footer Note */}
          <div
            className="tp-center tp-faded"
            style={{ fontSize: "11px", letterSpacing: "0.08em" }}
          >
            THANK YOU · จ่ายแฟร์ เพื่อนอยู่ครบ
          </div>
        </div>
      </main>

      {/* Subtle Bottom Footer */}
      <footer className="w-full max-w-[400px] text-center py-4 text-xs tp-faded">
        BILLGANG © 2026 · THERMAL PRINT EDITION
      </footer>
    </div>
  );
}
