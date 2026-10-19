"use client";

import { MascotLoading } from "@/components/mascot-loading";
import { ScreenAppBar } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

export default function Loading() {
  const { t } = useI18n();
  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
      <ScreenAppBar title={t("manualBill.title")} showLanguageSwitcher={true} />
      <MascotLoading fullScreen={false} />
    </main>
  );
}
