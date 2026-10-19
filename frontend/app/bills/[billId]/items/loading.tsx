"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import { MascotLoading } from "@/components/mascot-loading";
import { AddItemBar, ScanReceiptButton } from "@/components/static-chrome";

export default function Loading() {
  const { billId } = useParams<{ billId: string }>();
  const [form, setForm] = useState({ name: "", quantity: "1", price: "" });

  return (
    <>
      <div className="mx-auto w-full max-w-md px-4 pb-72 pt-4">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
            <div className="receipt-title truncate" style={{ fontWeight: 700 }}>
              &nbsp;
            </div>
            <ScanReceiptButton billId={billId} />
          </div>
        </div>
        <MascotLoading fullScreen={false} />
      </div>
      <AddItemBar
        name={form.name}
        quantity={form.quantity}
        price={form.price}
        onName={(name) => setForm((current) => ({ ...current, name }))}
        onQuantity={(quantity) => setForm((current) => ({ ...current, quantity }))}
        onPrice={(price) => setForm((current) => ({ ...current, price }))}
        onSubmit={(event) => event.preventDefault()}
      />
    </>
  );
}
