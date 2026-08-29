"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Check, Link2 } from "lucide-react";
import { useParams } from "next/navigation";
import { Protected } from "@/lib/auth";
import { api, getToken, money } from "@/lib/api";
import type { BillDetails } from "@/lib/types";
import { BillNav } from "@/components/bill-nav";
import { Avatar, Button, Card, ErrorMessage } from "@/components/ui";

function AssignContent() {
  const { billId } = useParams<{ billId: string }>();
  const [details, setDetails] = useState<BillDetails | null>(null);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [openItemId, setOpenItemId] = useState("");
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const [payerOpen, setPayerOpen] = useState(false);

  const load = async () => {
    try {
      setDetails(await api.bill(billId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load assignment");
    }
  };

  useEffect(() => {
    void load();
  }, [billId]);

  useEffect(() => {
    if (!selectedUserId && details?.members.length) {
      setSelectedUserId(details.members[0].user_id);
    }
  }, [details, selectedUserId]);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const socket = new WebSocket(
      `${process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:3000"}/ws/bills/${billId}?token=${encodeURIComponent(token)}`,
    );
    socket.onopen = () => setConnected(true);
    socket.onclose = () => setConnected(false);
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data) as { type?: string };
      if (message.type !== "sync") void load();
    };
    return () => socket.close();
  }, [billId]);

  const assignmentFor = (itemId: string) => {
    const fromAssigns = details?.assigns.filter(
      (assign) => (assign.bill_item_id || assign.item_id) === itemId,
    ) ?? [];
    const fromItem = details?.items.find((item) => item.id === itemId)?.item_assigns ?? [];
    return new Set([...fromAssigns, ...fromItem].map((assign) => assign.user_id));
  };

  async function toggle(itemId: string, userId: string) {
    setError("");
    const assigned = assignmentFor(itemId).has(userId);
    try {
      if (assigned) await api.unassign(billId, itemId, userId);
      else await api.assign(billId, itemId, userId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update assignment");
    }
  }

  async function setPayer(userId: string) {
    try {
      const result = await api.payer(billId, userId);
      setDetails((current) => current && { ...current, bill: result.bill });
      setPayerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update payer");
    }
  }

  const total = useMemo(
    () => details?.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0) || 0,
    [details],
  );
  const selectedMember = details?.members.find((member) => member.user_id === selectedUserId);
  const selectedName = selectedMember?.user.display_name || selectedMember?.user.email || "this person";

  if (!details) {
    return (
      <div className="grid min-h-screen place-items-center">
        <span className="h-7 w-7 animate-spin rounded-2xl border-2 border-soft border-t-blue" />
      </div>
    );
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
      <BillNav bill={details.bill} title="Assign" backHref={`/bills/${billId}/items`} />
      <button
        className="my-3 flex w-full items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-left text-ink"
        data-testid="payer-toggle"
        onClick={() => setPayerOpen(!payerOpen)}
      >
        <span className="grid h-10 w-10 place-items-center rounded-full bg-amber-100 text-xl">🧾</span>
        <span className="grid flex-1 gap-1">
          <small className="text-xs text-muted">Paid by</small>
          <strong>
            {details.members.find((member) => member.user_id === details.bill.paid_by)?.user.display_name || "Tap to select"}
          </strong>
        </span>
        <span className="text-muted">›</span>
      </button>
      {payerOpen && (
        <div className="mb-3 grid gap-1.5 rounded-2xl border border-line bg-white p-4" data-testid="payer-list">
          <strong className="mb-1.5">Who paid the bill?</strong>
          {details.members.map((member) => (
            <button
              className="flex items-center gap-2.5 border-0 bg-transparent py-2 text-left text-ink"
              data-testid={`payer-${member.user_id}`}
              key={member.user_id}
              onClick={() => void setPayer(member.user_id)}
            >
              <Avatar size="small" user={member.user} />
              <span className="flex-1">{member.user.display_name || member.user.email}</span>
              {details.bill.paid_by === member.user_id && <Check size={18} />}
            </button>
          ))}
        </div>
      )}
      <div className="mb-3 rounded-2xl border border-line bg-white px-4 py-3">
        <span className="mb-2 block text-xs font-bold text-muted">Assign to</span>
        <div className="flex gap-3 overflow-x-auto">
          {details.members.map((member) => {
            const selected = selectedUserId === member.user_id;
            return (
              <button
                type="button"
                key={member.user_id}
                data-testid={`assign-person-${member.user_id}`}
                aria-pressed={selected}
                onClick={() => setSelectedUserId(member.user_id)}
                className={`grid flex-none justify-items-center gap-1.5 border-0 bg-transparent p-0 text-xs ${
                  selected ? "font-bold text-blue" : "text-muted"
                }`}
              >
                <span className={selected ? "rounded-full ring-2 ring-blue ring-offset-2" : ""}>
                  <Avatar size="small" user={member.user} />
                </span>
                <span>{member.user.display_name || member.user.email}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-sm text-muted">
          Tap items below to assign them to <strong className="text-ink">{selectedName}</strong>. Open Assign on an item to split it across several people.
        </p>
      </div>
      <div className="mb-3 rounded-xl bg-soft px-4 py-3 text-sm text-slate-500">
        <strong>{connected ? "Live collaboration is on" : "Live collaboration is reconnecting"}</strong>
        {" "}— everyone in this bill can see assignments as they happen.
      </div>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2>Who had what?</h2>
            <p className="text-muted">{money(total)} across {details.items.length} items.</p>
          </div>
          <Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-blue bg-transparent px-4 font-bold text-blue" href={`/bills/${billId}/invite`}>
            <Link2 size={16} /> Invite
          </Link>
        </div>
        <div className="grid gap-3">
          {details.items.length === 0 ? (
            <p className="text-sm text-muted">Add items first, then assign them person by person.</p>
          ) : details.items.map((item) => {
            const assigned = assignmentFor(item.id);
            const selectedHasItem = Boolean(selectedUserId && assigned.has(selectedUserId));
            return (
              <div
                className={`grid min-w-0 grid-cols-2 items-center gap-3 rounded-2xl border p-4 ${
                  selectedHasItem ? "border-green/40 bg-emerald-50" : "border-line bg-white"
                }`}
                data-testid={`assign-item-${item.id}`}
                data-assigned={selectedHasItem ? "true" : "false"}
                key={item.id}
              >
                <button
                  type="button"
                  className="min-w-0 border-0 bg-transparent p-0 text-left"
                  onClick={() => selectedUserId && void toggle(item.id, selectedUserId)}
                >
                  <strong className="break-words">{item.name}</strong>
                  <div className="text-muted">x{item.quantity} · {money(item.unit_price)}</div>
                </button>
                <div className="flex justify-end gap-1">
                  {[...assigned].map((id) => (
                    <Avatar key={id} size="small" user={details.members.find((member) => member.user_id === id)?.user} />
                  ))}
                </div>
                <Button
                  variant="ghost"
                  data-testid={`assign-expand-${item.id}`}
                  onClick={() => setOpenItemId(openItemId === item.id ? "" : item.id)}
                >
                  {openItemId === item.id ? "Close" : "Assign"}
                </Button>
                {openItemId === item.id && (
                  <div className="col-span-2 grid gap-3" data-testid={`assign-members-${item.id}`}>
                    {details.members.map((member) => (
                      <button
                        className="flex items-center justify-between gap-3 border-0 border-b border-line bg-transparent py-2.5 text-left"
                        data-testid={`assign-member-${item.id}-${member.user_id}`}
                        key={member.user_id}
                        onClick={() => void toggle(item.id, member.user_id)}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <Avatar size="small" user={member.user} />
                          {member.user.display_name || member.user.email}
                        </span>
                        {assigned.has(member.user_id) && <Check className="text-green" size={18} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>
      <div className="sticky bottom-0 z-10 grid grid-cols-2 gap-3 bg-white px-5 pb-6 pt-4 shadow-md">
        <Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-blue bg-transparent px-4 font-bold text-blue" href={`/bills/${billId}/invite`}>
          <Link2 size={17} /> Invite
        </Link>
        <Link className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-blue px-4 font-bold text-white" href={`/bills/${billId}/summary`}>
          View Summary
        </Link>
      </div>
    </main>
  );
}

export default function AssignPage() {
  return (
    <Protected>
      <AssignContent />
    </Protected>
  );
}
