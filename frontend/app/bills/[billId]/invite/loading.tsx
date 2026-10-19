"use client";

import { Link2, Share2 } from "lucide-react";
import { MascotLoading } from "@/components/mascot-loading";
import { useI18n } from "@/lib/i18n";

export default function Loading() {
  const { t } = useI18n();
  return (
    <main className="mx-auto w-full max-w-md px-5 pb-8">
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
      <MascotLoading fullScreen={false} />
    </main>
  );
}
