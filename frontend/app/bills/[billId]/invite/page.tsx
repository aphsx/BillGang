"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Check, Copy, Download, Link2, RefreshCw, Share2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useParams } from "next/navigation";
import { Protected } from "@/lib/auth";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { BillDetails } from "@/lib/types";
import { BillNav } from "@/components/bill-nav";
import { Button, ErrorMessage, downloadSvg } from "@/components/ui";

function InviteContent() {
  const { billId } = useParams<{ billId: string }>();
  const { t } = useI18n();
  const [details, setDetails] = useState<BillDetails | null>(null);
  const [code, setCode] = useState("");
  const [deepLink, setDeepLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const generate = useCallback(async () => {
    try {
      const result = await api.invite(billId);
      setCode(result.invite_code);
      setDeepLink(result.deep_link);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error"));
    }
  }, [billId, t]);

  useEffect(() => {
    void api.bill(billId).then(setDetails).catch((err) => setError(err.message));
    void generate();
  }, [billId, generate]);

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(t("common.error"));
    }
  }

  async function shareInvite() {
    if (!deepLink) return;
    const share = (navigator as Navigator & {
      share?: (data: ShareData) => Promise<void>;
    }).share;
    if (share) {
      try {
        await share.call(navigator, {
          title: "Join my BillGang bill",
          text: `Join my bill with code ${code}`,
          url: deepLink,
        });
      } catch (err) {
        if (err instanceof Error && err.name !== "AbortError") setError(t("common.error"));
      }
      return;
    }
    await copy(deepLink);
  }

  if (!details) {
    return (
      <div className="grid min-h-screen place-items-center">
        <span className="h-7 w-7 animate-spin rounded-2xl border-2 border-soft border-t-blue" />
      </div>
    );
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
      <BillNav bill={details.bill} title={t("invite.title")} backHref={`/bills/${billId}/summary`} />
      <section className="pt-4 text-center">
        <div className="relative mx-auto grid h-40 w-40 place-items-center rounded-full bg-soft text-blue">
          <Link2 size={72} />
          <span className="absolute -bottom-1 -right-1 grid h-10 w-10 place-items-center rounded-full bg-blue text-white">
            <Share2 size={24} />
          </span>
        </div>
        <h1 className="my-6 mb-2 text-3xl font-bold leading-tight">{t("invite.inviteFriends")}</h1>
        <p className="mb-7 text-base text-muted">{t("invite.shareDescription")}</p>
      </section>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <section className="mx-auto my-4 w-full rounded-2xl border border-line bg-white p-5 shadow-sm">
        {code ? (
          <div className="grid gap-4">
            <div className="grid place-items-center rounded-xl border border-line bg-white p-4">
              {deepLink && (
                <QRCodeSVG
                  id="invite-qr"
                  value={deepLink}
                  size={240}
                  includeMargin
                  aria-label="Invite QR code"
                />
              )}
            </div>
            <div className="rounded-xl bg-soft p-4 text-center text-2xl font-bold tracking-widest text-blue">
              {code}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="ghost" onClick={() => void copy(code)}>
                {copied ? <Check size={17} /> : <Copy size={17} />}{" "}
                {copied ? t("common.copied") : t("invite.copyLink")}
              </Button>
              <Button variant="ghost" onClick={() => downloadSvg("invite-qr", `billgang-invite-${code}.svg`)}>
                <Download size={17} /> {t("paid.saveQr")}
              </Button>
            </div>
            {deepLink && (
              <>
                <div className="rounded-xl bg-soft px-4 py-3 text-sm text-slate-500">
                  <strong>Link</strong>
                  <br />
                  <span className="break-all">{deepLink}</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Button variant="ghost" onClick={() => void copy(deepLink)}>
                    <Copy size={17} /> {t("invite.copyLink")}
                  </Button>
                  <Button variant="ghost" onClick={() => void shareInvite()}>
                    <Share2 size={17} /> {t("summary.shareBill")}
                  </Button>
                </div>
              </>
            )}
            <Button onClick={() => void generate()}>
              <RefreshCw size={16} /> {t("common.edit")}
            </Button>
            <div className="my-2 flex items-center gap-4 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
              <span>{t("common.or")}</span>
            </div>
            <Link
              className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border border-blue px-4 font-bold text-blue hover:bg-soft transition-colors"
              href={`/bills/${billId}/summary`}
            >
              <ArrowLeft size={18} /> {t("summary.title")}
            </Link>
          </div>
        ) : (
          <Button className="min-h-14 w-full" onClick={() => void generate()}>
            {t("invite.inviteFriends")}
          </Button>
        )}
      </section>
    </main>
  );
}

export default function InvitePage() {
  return (
    <Protected>
      <InviteContent />
    </Protected>
  );
}
