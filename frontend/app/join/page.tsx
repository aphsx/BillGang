"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { QrCode, ScanLine, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Button, ErrorMessage, Input, ScreenAppBar } from "@/components/ui";

function extractCode(value: string) {
  const match = value.trim().match(/[A-Z]{3}\d{5}/i);
  return match?.[0].toUpperCase() || "";
}

function JoinContent() {
  const router = useRouter();
  const { t } = useI18n();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [joining, setJoining] = useState(false);
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const joinByCode = useCallback(async (inviteCode: string) => {
    setError("");
    setJoining(true);
    try {
      const result = await api.join(inviteCode);
      router.push(`/bills/${result.bill.id}/assign`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error"));
      setJoining(false);
    }
  }, [router, t]);

  useEffect(() => {
    if (!scanning) return;

    let active = true;
    const scanner = new Html5Qrcode("qr-reader");
    scannerRef.current = scanner;
    void scanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 250, height: 250 } },
      (decodedText) => {
        const detectedCode = extractCode(decodedText);
        if (!active || !detectedCode) return;
        active = false;
        setCode(detectedCode);
        setScanning(false);
        void joinByCode(detectedCode);
      },
      () => {},
    ).catch(() => {
      if (active) {
        setError(t("common.error"));
        setScanning(false);
      }
    });

    return () => {
      active = false;
      scannerRef.current = null;
      void scanner.stop().catch(() => undefined).then(() => scanner.clear());
    };
  }, [joinByCode, scanning, t]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const inviteCode = extractCode(code);
    if (!inviteCode) {
      setError(t("join.enterCodePlaceholder"));
      return;
    }
    await joinByCode(inviteCode);
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
      <ScreenAppBar title={t("join.title")} showLanguageSwitcher={true} />
      <section className="pt-4 text-center">
        <div className="relative mx-auto grid h-40 w-40 place-items-center rounded-full bg-soft text-blue">
          <QrCode size={72} />
          <span className="absolute -bottom-1 -right-1 grid h-10 w-10 place-items-center rounded-full bg-blue text-white shadow-md">
            <UsersRound size={24} />
          </span>
        </div>
        <h1 className="my-6 mb-2 text-3xl font-bold leading-tight">{t("join.title")}</h1>
        <p className="mb-7 text-base text-muted">{t("invite.shareDescription")}</p>
      </section>
      <section className="mt-0">
        {scanning ? (
          <div className="grid gap-4">
            <div id="qr-reader" className="overflow-hidden rounded-2xl border border-line bg-black" />
            <p className="text-center text-sm text-muted">{t("invite.scanQrCodeDesc")}</p>
            <Button variant="ghost" className="min-h-14 w-full" onClick={() => setScanning(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        ) : (
          <>
            <form onSubmit={submit} className="grid gap-4">
              {error && <ErrorMessage>{error}</ErrorMessage>}
              <Input
                className="h-16 rounded-2xl border-line bg-white text-center text-xl font-bold tracking-widest text-blue"
                id="code"
                required
                minLength={4}
                maxLength={80}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="ABC12345"
              />
              <Button type="submit" className="min-h-14 w-full" loading={joining}>
                {joining ? t("join.joining") : t("join.joinButton")}
              </Button>
            </form>
            <div className="my-6 flex items-center gap-4 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
              <span>{t("common.or")}</span>
            </div>
            <Button
              variant="ghost"
              className="min-h-14 w-full"
              onClick={() => {
                setError("");
                setScanning(true);
              }}
            >
              <ScanLine size={20} /> {t("invite.scanQrCode")}
            </Button>
          </>
        )}
      </section>
    </main>
  );
}

export default function JoinPage() {
  return (
    <Protected>
      <JoinContent />
    </Protected>
  );
}
