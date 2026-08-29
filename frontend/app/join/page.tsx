"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { QrCode, ScanLine, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import { Button, ErrorMessage, Input, ScreenAppBar } from "@/components/ui";

function extractCode(value: string) {
  const match = value.trim().match(/[A-Z]{3}\d{5}/i);
  return match?.[0].toUpperCase() || "";
}

function JoinContent() {
  const router = useRouter();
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
      setError(err instanceof Error ? err.message : "Could not join this bill");
      setJoining(false);
    }
  }, [router]);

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
        setError("Could not access the camera. Check browser permissions and try again.");
        setScanning(false);
      }
    });

    return () => {
      active = false;
      scannerRef.current = null;
      void scanner.stop().catch(() => undefined).then(() => scanner.clear());
    };
  }, [joinByCode, scanning]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const inviteCode = extractCode(code);
    if (!inviteCode) {
      setError("Enter a valid invite code or deep link.");
      return;
    }
    await joinByCode(inviteCode);
  }

  return <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8"><ScreenAppBar title="Join Bill" /><section className="pt-4 text-center"><div className="relative mx-auto grid h-40 w-40 place-items-center rounded-full bg-soft text-blue"><QrCode size={72} /><span className="absolute -bottom-1 -right-1 grid h-10 w-10 place-items-center rounded-full bg-blue text-white shadow-md"><UsersRound size={24} /></span></div><h1 className="my-6 mb-2 text-3xl font-bold leading-tight">Join a Bill</h1><p className="mb-7 text-base text-muted">Enter the invite code or scan the QR code from your friend.</p></section><section className="mt-0">{scanning ? <div className="grid gap-4"><div id="qr-reader" className="overflow-hidden rounded-2xl border border-line bg-black" /><p className="text-center text-sm text-muted">Point your camera at the invite QR code.</p><Button variant="ghost" className="min-h-14 w-full" onClick={() => setScanning(false)}>Cancel scan</Button></div> : <><form onSubmit={submit} className="grid gap-4">{error && <ErrorMessage>{error}</ErrorMessage>}<Input className="h-16 rounded-2xl border-line bg-white text-center text-xl font-bold tracking-widest text-blue" id="code" required minLength={4} maxLength={80} value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABC12345" /><Button type="submit" className="min-h-14 w-full" loading={joining}>Join Bill</Button></form><div className="my-6 flex items-center gap-4 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line"><span>or</span></div><Button variant="ghost" className="min-h-14 w-full" onClick={() => { setError(""); setScanning(true); }}><ScanLine size={20} /> Scan QR Code</Button><div className="mt-5 flex items-center gap-2 rounded-xl bg-soft px-4 py-3 text-sm text-slate-500"><ScanLine size={16} /> Camera access is required to scan an invite QR code.</div></>}</section></main>;
}
export default function JoinPage() { return <Protected><JoinContent /></Protected>; }
