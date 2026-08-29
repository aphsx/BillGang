import type { Metadata } from "next";
import { AuthProvider } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "BillGang | Split bills together",
  description: "Simple, fair bill splitting for every group.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="flex min-h-screen justify-center bg-slate-200 font-sans text-ink">
        <div className="min-h-screen w-full max-w-md bg-bg shadow-lg">
          <AuthProvider>{children}</AuthProvider>
        </div>
      </body>
    </html>
  );
}
