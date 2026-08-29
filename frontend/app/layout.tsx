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
      <body className="min-h-screen bg-[#e6e8ef] font-sans text-ink"><AuthProvider>{children}</AuthProvider></body>
    </html>
  );
}
