import type { Metadata } from "next";
import Script from "next/script";
import { AuthProvider } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "BillGang | Split bills together",
  description: "Simple, fair bill splitting for every group.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <Script
        async
        src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3285688454492174"
        crossOrigin="anonymous"
        strategy="beforeInteractive"
      />
      <body className="flex min-h-screen justify-center bg-slate-200 font-sans text-ink">
        <div className="min-h-screen w-full max-w-md bg-bg shadow-lg">
          <I18nProvider>
            <AuthProvider>{children}</AuthProvider>
          </I18nProvider>
        </div>
      </body>
    </html>
  );
}
