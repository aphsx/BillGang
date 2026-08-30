"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Check, Link2, Plus, X } from "lucide-react";
import { useParams } from "next/navigation";
import { Protected } from "@/lib/auth";
import { api, money } from "@/lib/api";
import type { BillDetails } from "@/lib/types";
import { BillNav } from "@/components/bill-nav";
import { Avatar, AvatarStack, Card, ErrorMessage, Input, shortName } from "@/components/ui";

function assignedIds(details: BillDetails, itemId: string) {
  const ids = new Set<string>();
  for (const assign of details.assigns) {
    if ((assign.bill_item_id || assign.item_id) === itemId) ids.add(assign.user_id);
  }
  for (const assign of details.items.find((item) => item.id === itemId)?.item_assigns ?? []) {
    ids.add(assign.user_id);
  }
  return ids;
}

function toggleLocal(details: BillDetails, itemId: string, userId: string, removing: boolean): BillDetails {
  return {
    ...details,
    assigns: removing
      ? details.assigns.filter((assign) => !((assign.bill_item_id || assign.item_id) === itemId && assign.user_id === userId))
      : [...details.assigns, { bill_item_id: itemId, user_id: userId }],
    items: details.items.map((item) => {
      if (item.id !== itemId) return item;
      const item_assigns = removing
        ? (item.item_assigns || []).filter((assign) => assign.user_id !== userId)
        : [...(item.item_assigns || []), { user_id: userId }];
      return { ...item, item_assigns };
    }),
  };
}

function fullName(user: { display_name?: string | null; email?: string | null }) {
  return user.display_name || user.email || "Member";
}

function AssignContent() {
  const { billId } = useParams<{ billId: string }>();
  const [details, setDetails] = useState<BillDetails | null>(null);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [error, setError] = useState("");
  const [payerOpen, setPayerOpen] = useState(false);
  const [addPersonOpen, setAddPersonOpen] = useState(false);
  const [personName, setPersonName] = useState("");
  const [addingPerson, setAddingPerson] = useState(false);
  const [assigningAll, setAssigningAll] = useState(false);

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
      setSelectedUserId(
        details.members.find((member) => member.user_id === details.bill.created_by)?.user_id ||
          details.members[0].user_id,
      );
    }
  }, [details, selectedUserId]);

  async function toggleItem(itemId: string) {
    if (!details || !selectedUserId) return;
    const removing = assignedIds(details, itemId).has(selectedUserId);
    const snapshot = details;
    setDetails(toggleLocal(details, itemId, selectedUserId, removing));
    setError("");
    try {
      if (removing) await api.unassign(billId, itemId, selectedUserId);
      else await api.assign(billId, itemId, selectedUserId);
    } catch (err) {
      setDetails(snapshot);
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

  async function addPerson(event: React.FormEvent) {
    event.preventDefault();
    setAddingPerson(true);
    setError("");
    try {
      const result = await api.addMember(billId, personName.trim() || undefined);
      setDetails((current) => current && { ...current, members: [...current.members, result.member] });
      setSelectedUserId(result.member.user_id);
      setPersonName("");
      setAddPersonOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add person");
    } finally {
      setAddingPerson(false);
    }
  }

  async function assignAllToOwner() {
    if (!details || details.members.length !== 1 || assigningAll) return;
    const ownerId = details.bill.created_by;
    const unassigned = details.items.filter((item) => assignedIds(details, item.id).size === 0);
    if (unassigned.length === 0) return;

    setAssigningAll(true);
    setError("");
    setDetails((current) =>
      current
        ? unassigned.reduce((next, item) => toggleLocal(next, item.id, ownerId, false), current)
        : current,
    );
    try {
      await Promise.all(unassigned.map((item) => api.assign(billId, item.id, ownerId)));
    } catch (err) {
      await load();
      setError(err instanceof Error ? err.message : "Could not assign items");
    } finally {
      setAssigningAll(false);
    }
  }

  const total = useMemo(
    () => details?.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0) || 0,
    [details],
  );
  const selectedMember = details?.members.find((member) => member.user_id === selectedUserId);
  const payer = details?.members.find((member) => member.user_id === details.bill.paid_by);
  const orderedMembers = details
    ? [...details.members].sort((a, b) => {
        if (a.user_id === details.bill.created_by) return -1;
        if (b.user_id === details.bill.created_by) return 1;
        return 0;
      })
    : [];
  const unassignedCount =
    details?.items.filter((item) => assignedIds(details, item.id).size === 0).length || 0;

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
          <strong>{payer ? shortName(payer.user) : "Tap to select"}</strong>
        </span>
        <span className="text-muted">›</span>
      </button>
      {payerOpen && (
        <div className="mb-3 grid gap-1.5 rounded-2xl border border-line bg-white p-4" data-testid="payer-list">
          <strong className="mb-1.5">Who paid the bill?</strong>
          {orderedMembers.map((member) => (
            <button
              className="flex items-center gap-2.5 border-0 bg-transparent py-2 text-left text-ink"
              data-testid={`payer-${member.user_id}`}
              key={member.user_id}
              onClick={() => void setPayer(member.user_id)}
            >
              <Avatar size="small" user={member.user} />
              <span className="flex-1">{shortName(member.user)}</span>
              {details.bill.paid_by === member.user_id && <Check size={18} />}
            </button>
          ))}
        </div>
      )}
      <div className="mb-3 min-w-0 overflow-hidden rounded-2xl border border-line bg-white px-4 py-3">
        <span className="mb-2 block text-xs font-bold text-muted">Assign to</span>
        <div className="flex min-w-0 flex-wrap items-start justify-start gap-x-2 gap-y-1">
          {orderedMembers.map((member) => {
            const selected = selectedUserId === member.user_id;
            return (
              <button
                type="button"
                key={member.user_id}
                data-testid={`assign-person-${member.user_id}`}
                aria-pressed={selected}
                onClick={() => setSelectedUserId(member.user_id)}
                className={`grid w-14 flex-none justify-items-center gap-1.5 border-0 bg-transparent p-0 text-xs ${
                  member.user_id === details.bill.created_by ? "order-1" : "order-2"
                } ${
                  selected ? "font-bold text-blue" : "text-muted"
                }`}
              >
                <span className={`grid h-8 w-8 place-items-center rounded-full ${selected ? "ring-2 ring-blue ring-offset-1" : ""}`}>
                  <Avatar size="tiny" className="h-6 w-6 text-xs" user={member.user} />
                </span>
                <span className="text-center text-[11px] leading-tight">{shortName(member.user)}</span>
              </button>
            );
          })}
          <button
            type="button"
            className="order-1 grid w-14 flex-none justify-items-center gap-1.5 border-0 bg-transparent p-0 text-xs text-blue"
            data-testid="add-person"
            onClick={() => setAddPersonOpen(true)}
          >
            <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-dashed border-blue">
              <Plus size={17} />
            </span>
            <span className="text-center text-[11px] leading-tight">Add person</span>
          </button>
        </div>
        {selectedMember && (
          <p className="mt-3 text-sm text-muted">
            Tap items below to assign them to <strong className="text-ink">{fullName(selectedMember.user)}</strong>.
          </p>
        )}
      </div>
      {addPersonOpen && (
        <div className="fixed inset-0 z-40 grid place-items-end bg-black/45 px-4 pb-5" role="dialog" aria-modal="true">
          <form className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl" onSubmit={addPerson}>
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2>Add person</h2>
                <p className="mt-1 text-sm text-muted">Add someone locally without sending an invite.</p>
              </div>
              <button
                type="button"
                className="grid h-10 w-10 place-items-center rounded-full border-0 bg-soft text-muted"
                aria-label="Close add person"
                onClick={() => setAddPersonOpen(false)}
              >
                <X size={19} />
              </button>
            </div>
            <label className="grid gap-1.5 text-xs font-bold text-muted" htmlFor="person-name">
              Person name <span className="font-normal">(optional)</span>
              <Input
                id="person-name"
                autoFocus
                value={personName}
                onChange={(event) => setPersonName(event.target.value)}
                placeholder="e.g. Alice"
                maxLength={255}
              />
            </label>
            <p className="mt-3 text-xs text-muted">
              Leave blank to create the next profile automatically, such as A, B, or C.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                className="min-h-12 rounded-2xl border border-line bg-white px-4 font-bold text-muted"
                onClick={() => setAddPersonOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-12 rounded-2xl border-0 bg-blue px-4 font-bold text-white disabled:opacity-50"
                disabled={addingPerson}
              >
                {addingPerson ? "Adding..." : "Add person"}
              </button>
            </div>
          </form>
        </div>
      )}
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
        {orderedMembers.length === 1 && unassignedCount > 0 && (
          <div className="mb-4 flex items-center gap-3 rounded-2xl border border-blue/20 bg-blue/5 px-4 py-3">
            <Avatar size="small" user={orderedMembers[0].user} />
            <p className="flex-1 text-sm text-muted">
              Calculating for <strong className="text-ink">{shortName(orderedMembers[0].user)}</strong>? Assign all items to yourself.
            </p>
            <button
              type="button"
              className="rounded-xl border border-blue bg-transparent px-3 py-2 text-xs font-bold text-blue disabled:opacity-50"
              onClick={() => void assignAllToOwner()}
              disabled={assigningAll}
            >
              {assigningAll ? "..." : "Assign all"}
            </button>
          </div>
        )}
        <div className="grid gap-3">
          {details.items.length === 0 ? (
            <p className="text-sm text-muted">Add items first, then assign them person by person.</p>
          ) : details.items.map((item) => {
            const assigned = assignedIds(details, item.id);
            const selectedHasItem = Boolean(selectedUserId && assigned.has(selectedUserId));
            const stackedUsers = details.members
              .filter((member) => assigned.has(member.user_id))
              .map((member) => member.user);
            return (
              <button
                type="button"
                className={`flex w-full min-w-0 items-center gap-3 rounded-2xl border p-4 text-left text-ink ${
                  selectedHasItem ? "border-green/40 bg-emerald-50" : "border-line bg-white"
                }`}
                data-testid={`assign-item-${item.id}`}
                data-assigned={selectedHasItem ? "true" : "false"}
                key={item.id}
                onClick={() => void toggleItem(item.id)}
              >
                <span className="min-w-0 flex-1">
                  <strong className="block break-words">{item.name}</strong>
                  <span className="text-muted">x{item.quantity} · {money(item.unit_price)}</span>
                </span>
                <AvatarStack users={stackedUsers} />
              </button>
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
