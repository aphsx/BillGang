"use client";

import Link from "next/link";
import { Camera, Plus, Receipt, Users } from "lucide-react";
import { Protected } from "@/lib/auth";
import { ScreenAppBar } from "@/components/ui";

function NewBillPageContent() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
      <ScreenAppBar title="Create Bill" />
      <section className="pt-8 text-center">
        <div className="mx-auto grid h-28 w-28 place-items-center rounded-full bg-soft text-blue">
          <Receipt size={52} />
        </div>
        <h1 className="mt-6 text-3xl font-bold">New Bill</h1>
        <p className="mt-2 text-muted">Start from a receipt or enter the bill yourself.</p>
      </section>

      <section className="mt-8 grid gap-3">
        <Link
          className="flex items-center gap-4 rounded-2xl border border-blue bg-blue p-5 text-white shadow-sm transition-colors hover:bg-blue-dark"
          href="/bills/new/scan"
        >
          <span className="grid h-14 w-14 flex-none place-items-center rounded-2xl bg-white/15">
            <Camera size={28} />
          </span>
          <span className="flex-1">
            <strong className="block text-lg">Scan a receipt</strong>
            <span className="mt-1 block text-sm text-white/80">
              Read items and prices automatically.
            </span>
          </span>
          <span className="text-2xl">›</span>
        </Link>

        <Link
          className="flex items-center gap-4 rounded-2xl border border-line bg-white p-5 text-ink shadow-sm transition-colors hover:border-blue"
          href="/bills/new/manual"
        >
          <span className="grid h-14 w-14 flex-none place-items-center rounded-2xl bg-soft text-blue">
            <Plus size={28} />
          </span>
          <span className="flex-1">
            <strong className="block text-lg">Create manually</strong>
            <span className="mt-1 block text-sm text-muted">Add the bill details yourself.</span>
          </span>
          <span className="text-2xl text-blue">›</span>
        </Link>
      </section>

      <div className="mt-8 flex items-start gap-3 rounded-2xl bg-white px-4 py-4 text-sm text-muted">
        <Users className="mt-0.5 flex-none text-blue" size={18} />
        <p>After creating the bill, invite friends and assign each item to the people who had it.</p>
      </div>
    </main>
  );
}

export default function NewBillPage() {
  return (
    <Protected>
      <NewBillPageContent />
    </Protected>
  );
}
