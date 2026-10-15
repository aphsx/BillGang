"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { Protected } from "@/lib/auth";
import { api, money } from "@/lib/api";
import type { BillDetails, BillItem } from "@/lib/types";
import { Avatar, AvatarStack, fullName, shortName } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

/** People added on this page live only in the browser until the user continues. */
const PENDING_PREFIX = "pending-member-";
const isPendingMember = (userId?: string | null) => Boolean(userId?.startsWith(PENDING_PREFIX));

function splitEqually(quantity: number, userIds: string[]) {
  const base = Math.floor(quantity / userIds.length);
  const remainder = quantity % userIds.length;
  return Object.fromEntries(
    userIds.map((userId, index) => [userId, base + (index < remainder ? 1 : 0)]),
  );
}

function itemAllocation(item: BillItem, userIds: string[]) {
  const assignments = item.item_assigns || [];
  const hasExplicitQuantities = assignments.some(
    (assign) => assign.assigned_quantity !== null && assign.assigned_quantity !== undefined,
  );
  if (hasExplicitQuantities) {
    return Object.fromEntries(
      userIds.map((userId) => [
        userId,
        assignments.find((assign) => assign.user_id === userId)?.assigned_quantity || 0,
      ]),
    );
  }
  const assignedIds = [...new Set(assignments.map((assign) => assign.user_id))];
  return assignedIds.length > 0 ? splitEqually(item.quantity, assignedIds) : {};
}

function AssignContent() {
  const { billId } = useParams<{ billId: string }>();
  const router = useRouter();
  const { t, locale, setLocale } = useI18n();
  const [details, setDetails] = useState<BillDetails | null>(null);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [error, setError] = useState("");
  const [payerOpen, setPayerOpen] = useState(false);
  const [addPersonOpen, setAddPersonOpen] = useState(false);
  const [personName, setPersonName] = useState("");
  const [splitItem, setSplitItem] = useState<BillItem | null>(null);
  const [allocation, setAllocation] = useState<Record<string, number>>({});
  const [draftAllocations, setDraftAllocations] = useState<Record<string, Record<string, number>>>({});
  const [savingBill, setSavingBill] = useState(false);

  const load = async () => {
    try {
      const nextDetails = await api.bill(billId);
      setDetails(nextDetails);
      setDraftAllocations(
        Object.fromEntries(
          nextDetails.items.map((item) => [
            item.id,
            itemAllocation(item, nextDetails.members.map((member) => member.user_id)),
          ]),
        ),
      );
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

  async function setPayer(userId: string) {
    if (isPendingMember(userId)) {
      // Not in the DB yet: remember the choice locally, it is saved on continue.
      setDetails((current) => current && { ...current, bill: { ...current.bill, paid_by: userId } });
      setPayerOpen(false);
      return;
    }
    try {
      const result = await api.payer(billId, userId);
      setDetails((current) => current && { ...current, bill: result.bill });
      setPayerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update payer");
    }
  }

  function addPerson(event: React.FormEvent) {
    event.preventDefault();
    if (!details) return;
    const taken = new Set(
      details.members
        .map((member) => member.user.display_name?.trim().toUpperCase())
        .filter(Boolean),
    );
    const name =
      personName.trim() ||
      Array.from({ length: 26 }, (_, index) => String.fromCharCode(65 + index)).find(
        (letter) => !taken.has(letter),
      ) ||
      `Person ${details.members.length + 1}`;
    const id = `${PENDING_PREFIX}${crypto.randomUUID()}`;
    const member: BillDetails["members"][number] = {
      bill_id: billId,
      user_id: id,
      role: "guest",
      user: { id, email: "", display_name: name, avatar_url: null, promptpay_number: null },
    };
    setDetails((current) => current && { ...current, members: [...current.members, member] });
    setError("");
    setPersonName("");
    setAddPersonOpen(false);
  }

  function openSplit(item: BillItem) {
    const userIds = orderedMembers.map((member) => member.user_id);
    setSplitItem(item);
    setAllocation(draftAllocations[item.id] || itemAllocation(item, userIds));
    setError("");
  }

  function closeSplit() {
    if (splitItem) {
      setDraftAllocations((current) => ({ ...current, [splitItem.id]: allocation }));
    }
    setSplitItem(null);
  }

  function changeAllocation(userId: string, change: number) {
    if (!splitItem) return;
    const nextQuantity = Math.max(
      0,
      Math.min(splitItem.quantity, (allocation[userId] || 0) + change),
    );
    setAllocation((current) => ({ ...current, [userId]: nextQuantity }));
  }

  function saveAllocation() {
    if (!splitItem) return;
    setDraftAllocations((current) => ({ ...current, [splitItem.id]: allocation }));
    setError("");
    setSplitItem(null);
  }

  function toggleItem(item: BillItem) {
    if (!details || !selectedUserId || item.quantity !== 1) return;
    const current = draftAllocations[item.id] || itemAllocation(item, orderedMembers.map((member) => member.user_id));
    const removing = (current[selectedUserId] || 0) > 0;
    const next = removing
      ? { ...current, [selectedUserId]: 0 }
      : { ...current, [selectedUserId]: 1 };
    setError("");
    setDraftAllocations((currentAllocations) => ({ ...currentAllocations, [item.id]: next }));
  }

  async function continueToSummary() {
    if (!details || savingBill) return;
    const currentDrafts = splitItem
      ? { ...draftAllocations, [splitItem.id]: allocation }
      : draftAllocations;
    const incompleteItem = details.items.find((item) => {
      const current = currentDrafts[item.id] || {};
      return Object.values(current).reduce((sum, quantity) => sum + quantity, 0) < item.quantity;
    });
    if (incompleteItem) {
      setError(`Assign all ${incompleteItem.quantity} units of ${incompleteItem.name} before continuing.`);
      return;
    }

    setSavingBill(true);
    setError("");
    try {
      // 1) Persist locally-added people (one by one so a retry never duplicates them).
      const idMap: Record<string, string> = {};
      for (const member of details.members.filter((m) => isPendingMember(m.user_id))) {
        const result = await api.addMember(billId, member.user.display_name || undefined);
        const realId = result.member.user_id;
        idMap[member.user_id] = realId;
        setDetails((current) =>
          current && {
            ...current,
            bill: current.bill.paid_by === member.user_id ? { ...current.bill, paid_by: realId } : current.bill,
            members: current.members.map((m) => (m.user_id === member.user_id ? result.member : m)),
          },
        );
        setDraftAllocations((current) =>
          Object.fromEntries(
            Object.entries(current).map(([itemId, alloc]) => [
              itemId,
              Object.fromEntries(
                Object.entries(alloc).map(([uid, qty]) => [uid === member.user_id ? realId : uid, qty]),
              ),
            ]),
          ),
        );
        setSelectedUserId((current) => (current === member.user_id ? realId : current));
      }

      // 2) Payer chosen while still a local person.
      const pendingPayer = details.bill.paid_by;
      if (isPendingMember(pendingPayer) && pendingPayer && idMap[pendingPayer]) {
        await api.payer(billId, idMap[pendingPayer]);
      }

      // 3) Assignments, using real ids.
      await Promise.all(
        details.items.map((item) =>
          api.setItemAssignments(
            billId,
            item.id,
            Object.entries(currentDrafts[item.id] || {})
              .filter(([, quantity]) => quantity > 0)
              .map(([user_id, quantity]) => ({ user_id: idMap[user_id] ?? user_id, quantity })),
          ),
        ),
      );
      router.push(`/bills/${billId}/summary`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save assignments");
    } finally {
      setSavingBill(false);
    }
  }

  const total = useMemo(
    () => details?.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0) || 0,
    [details],
  );
  const selectedMember = details?.members.find((member) => member.user_id === selectedUserId);
  const payer = details?.members.find(
    (member) => member.user_id === (details.bill.paid_by || details.bill.created_by),
  );
  const orderedMembers = details
    ? [...details.members].sort((a, b) => {
        if (a.user_id === details.bill.created_by) return -1;
        if (b.user_id === details.bill.created_by) return 1;
        return 0;
      })
    : [];
  const allocationFor = (item: BillItem) =>
    draftAllocations[item.id] || itemAllocation(item, orderedMembers.map((member) => member.user_id));
  const assignedIdsForItem = (item: BillItem) =>
    new Set(
      Object.entries(allocationFor(item))
        .filter(([, quantity]) => quantity > 0)
        .map(([userId]) => userId),
    );
  const allocatedUnits = Object.values(allocation).reduce((sum, quantity) => sum + quantity, 0);
  const remainingUnits = splitItem ? Math.max(splitItem.quantity - allocatedUnits, 0) : 0;

  if (!details) {
    return (
      <div className="tp-desk grid min-h-screen place-items-center">
        <div
          className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--rule)] border-t-[var(--accent)]"
          aria-label="loading"
        />
      </div>
    );
  }

  const paperBtn = {
    minHeight: "32px",
    padding: "0 10px",
    fontSize: "12px",
    boxShadow: "none",
  } as const;

  return (
    <div className="tp-desk min-h-screen">
      <header className="tp-printer sticky top-0 z-40 w-full">
        <div
          className="tp-printer-in mx-auto w-full max-w-md"
          style={{ padding: "12px 16px 14px" }}
        >
          <Link
            href={`/bills/${billId}/items`}
            className="tp-brand"
            style={{
              color: "var(--on-slot)",
              fontFamily: "var(--font-mono)",
              fontSize: "14px",
              textDecoration: "none",
            }}
          >
            ← {t("common.back")}
          </Link>
          <nav className="tp-nav" style={{ gap: "8px" }}>
            <button
              type="button"
              onClick={() => setLocale(locale === "th" ? "en" : "th")}
              className="tp-btn tp-btn-paper"
              style={paperBtn}
            >
              {locale === "th" ? "EN" : "ไทย"}
            </button>
          </nav>
        </div>
      </header>

      <div className="mx-auto w-full max-w-md px-4 pb-28 pt-4">
        <div
          className="receipt-title mb-4 truncate"
          style={{ fontWeight: 700, WebkitTextStroke: "0.35px currentColor" }}
        >
          {details.bill.name}
        </div>

        <button
          type="button"
          className="tp-slip tp-tear-bot mb-3 flex w-full cursor-pointer items-center gap-3 text-left"
          data-testid="payer-toggle"
          onClick={() => setPayerOpen(!payerOpen)}
          style={{
            padding: "12px 14px",
            filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
          }}
        >
          <span className="min-w-0 flex-1">
            <span className="label tp-faded block" style={{ fontSize: "11px" }}>
              {t("summary.payer")}
            </span>
            <strong style={{ fontSize: "15px" }}>
              {payer ? fullName(payer.user) : t("summary.selectPayer")}
            </strong>
          </span>
          <span className="tp-faded">›</span>
        </button>

        {payerOpen && (
          <div
            className="tp-slip tp-tear-bot mb-3"
            data-testid="payer-list"
            style={{
              padding: "14px",
              filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
            }}
          >
            <strong className="mb-2 block" style={{ fontSize: "14px" }}>
              {t("summary.whoPaid")}
            </strong>
            {orderedMembers.map((member) => (
              <button
                type="button"
                className="flex w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent py-2 text-left"
                data-testid={`payer-${member.user_id}`}
                key={member.user_id}
                onClick={() => void setPayer(member.user_id)}
              >
                <Avatar size="small" user={member.user} />
                <span className="flex-1">{fullName(member.user)}</span>
                {details.bill.paid_by === member.user_id && <Check size={18} />}
              </button>
            ))}
          </div>
        )}

        <div
          className="tp-slip tp-tear-bot mb-3"
          style={{
            padding: "12px 14px",
            filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
          }}
        >
          <span className="label tp-faded mb-2 block" style={{ fontSize: "11px" }}>
            {t("summary.assignedTo")}
          </span>
          <div className="flex min-w-0 flex-wrap items-start gap-x-2 gap-y-2">
            {orderedMembers.map((member) => {
              const selected = selectedUserId === member.user_id;
              return (
                <button
                  type="button"
                  key={member.user_id}
                  data-testid={`assign-person-${member.user_id}`}
                  aria-pressed={selected}
                  onClick={() => setSelectedUserId(member.user_id)}
                  className="grid w-14 flex-none cursor-pointer justify-items-center gap-1 border-0 bg-transparent p-0 text-xs"
                  style={{
                    fontWeight: selected ? 700 : 400,
                    color: selected ? "var(--accent)" : "var(--ink-faded)",
                  }}
                >
                  <span
                    className="grid h-8 w-8 place-items-center overflow-hidden"
                    style={{
                      border: selected ? "2px solid var(--accent)" : "2px solid var(--ink)",
                      background: "var(--paper-shade)",
                    }}
                  >
                    <Avatar size="tiny" className="h-6 w-6 rounded-none text-xs" user={member.user} />
                  </span>
                  <span className="text-center text-[11px] leading-tight">
                    {shortName(member.user)}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              className="grid w-14 flex-none cursor-pointer justify-items-center gap-1 border-0 bg-transparent p-0 text-xs"
              style={{ color: "var(--accent)" }}
              data-testid="add-person"
              onClick={() => setAddPersonOpen(true)}
            >
              <span
                className="grid h-8 w-8 place-items-center"
                style={{ border: "2px dashed var(--accent)" }}
              >
                <Plus size={17} />
              </span>
              <span className="text-center text-[11px] leading-tight">+</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="tp-alert tp-alert-error mb-3" role="alert">
            {error}
          </div>
        )}

        <div
          className="tp-slip tp-tear-bot mb-3"
          style={{
            padding: "14px",
            filter: "drop-shadow(4px 5px 0 rgba(35, 33, 30, 0.12))",
          }}
        >
          <div className="mb-3">
            <div className="font-bold" style={{ fontSize: "15px" }}>
              {selectedMember
                ? t("assign.selectPeople", { name: shortName(selectedMember.user) })
                : t("assign.assignToMembers")}
            </div>
            <div className="tp-faded" style={{ fontSize: "12px" }}>
              {money(total)} · {details.items.length}
            </div>
          </div>

          <ul className="m-0 grid list-none gap-2 p-0">
            {details.items.length === 0 ? (
              <li className="tp-faded" style={{ fontSize: "13px" }}>
                {t("items.noItemsYet")}
              </li>
            ) : (
              details.items.map((item) => {
                const assigned = assignedIdsForItem(item);
                const selectedHasItem = Boolean(selectedUserId && assigned.has(selectedUserId));
                const stackedUsers = details.members
                  .filter((member) => assigned.has(member.user_id))
                  .map((member) => member.user);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="flex w-full min-w-0 cursor-pointer items-center gap-3 border-2 border-[var(--ink)] px-3 py-2.5 text-left"
                      style={{
                        background: selectedHasItem ? "var(--paper-shade)" : "var(--paper)",
                        borderColor: selectedHasItem ? "var(--accent)" : "var(--ink)",
                      }}
                      data-testid={`assign-item-${item.id}`}
                      data-assigned={selectedHasItem ? "true" : "false"}
                      onClick={() =>
                        item.quantity === 1 ? void toggleItem(item) : openSplit(item)
                      }
                    >
                      <span className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 truncate">
                          <strong className="truncate" style={{ fontSize: "14px" }}>
                            {item.name}
                          </strong>
                          {item.unit_price < 0 && (
                            <span
                              className="shrink-0 px-1.5 py-0.5 font-bold"
                              style={{
                                fontSize: "9px",
                                background: "var(--accent)",
                                color: "var(--paper)",
                                letterSpacing: "0.05em",
                              }}
                            >
                              ส่วนลด
                            </span>
                          )}
                        </div>
                        <span
                          className="block font-medium"
                          style={{
                            fontSize: "12px",
                            color: item.unit_price < 0 ? "var(--accent)" : "var(--ink-faded)",
                          }}
                        >
                          x{item.quantity} · {money(item.unit_price)}
                        </span>
                      </span>
                      <AvatarStack users={stackedUsers} />
                      {item.quantity > 1 && <span className="tp-faded">›</span>}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      </div>

      <div className="fixed bottom-6 left-1/2 z-30 w-[min(100%-2rem,28rem)] -translate-x-1/2">
        <button
          type="button"
          className="tp-btn"
          onClick={() => void continueToSummary()}
          disabled={savingBill}
          style={{
            width: "100%",
            minHeight: "48px",
            justifyContent: "center",
            fontSize: "14px",
          }}
        >
          {savingBill ? t("common.saving") : t("assign.proceedToSummary")}
        </button>
      </div>

      {addPersonOpen && (
        <div
          className="fixed inset-0 z-40 grid place-items-end bg-black/45 px-4 pb-5"
          role="dialog"
          aria-modal="true"
        >
          <form
            className="tp-slip tp-tear-top w-full max-w-md"
            onSubmit={addPerson}
            style={{ padding: "20px 18px" }}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <div className="font-bold" style={{ fontSize: "16px" }}>
                  +
                </div>
                <p className="tp-faded" style={{ fontSize: "13px", margin: "4px 0 0" }}>
                  {t("assign.selectPeople")}
                </p>
              </div>
              <button
                type="button"
                className="grid h-9 w-9 place-items-center border-2 border-[var(--ink)] bg-[var(--paper)] cursor-pointer"
                aria-label="Close"
                onClick={() => setAddPersonOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <label className="label tp-faded mb-1.5 block" style={{ fontSize: "12px" }} htmlFor="person-name">
              {t("profile.displayName")}
            </label>
            <input
              id="person-name"
              className="tp-input"
              autoFocus
              value={personName}
              onChange={(event) => setPersonName(event.target.value)}
              maxLength={255}
              style={{ minHeight: "44px" }}
            />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                className="tp-btn tp-btn-paper"
                onClick={() => setAddPersonOpen(false)}
                style={{
                  minHeight: "48px",
                  justifyContent: "center",
                  border: "2px solid var(--ink)",
                  boxShadow: "none",
                }}
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                className="tp-btn"
                style={{ minHeight: "48px", justifyContent: "center" }}
              >
                {t("common.ok")}
              </button>
            </div>
          </form>
        </div>
      )}

      {splitItem && (
        <div
          className="fixed inset-0 z-40 grid place-items-end bg-black/45 px-4 pb-5"
          role="dialog"
          aria-modal="true"
        >
          <div className="tp-slip tp-tear-top w-full max-w-md" style={{ padding: "20px 18px" }}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-bold" style={{ fontSize: "16px" }}>
                  {shortName(selectedMember?.user)}
                </div>
                <p className="tp-faded" style={{ fontSize: "13px", margin: "4px 0 0" }}>
                  {splitItem.name} · x{splitItem.quantity}
                </p>
              </div>
              <button
                type="button"
                className="grid h-9 w-9 place-items-center border-2 border-[var(--ink)] bg-[var(--paper)] cursor-pointer"
                aria-label="Close"
                onClick={closeSplit}
              >
                <X size={18} />
              </button>
            </div>

            {selectedMember && (
              <div className="mb-3 flex items-center gap-2 border-2 border-[var(--ink)] px-3 py-2">
                <Avatar size="small" user={selectedMember.user} />
                <span className="min-w-0 flex-1 truncate font-bold">
                  {shortName(selectedMember.user)}
                </span>
                <button
                  type="button"
                  className="grid h-8 w-8 place-items-center border-2 border-[var(--ink)] bg-[var(--paper)] cursor-pointer disabled:opacity-40"
                  onClick={() => changeAllocation(selectedMember.user_id, -1)}
                  disabled={(allocation[selectedMember.user_id] || 0) === 0}
                >
                  −
                </button>
                <strong className="tp-num w-5 text-center">
                  {allocation[selectedMember.user_id] || 0}
                </strong>
                <button
                  type="button"
                  className="grid h-8 w-8 place-items-center border-2 border-[var(--ink)] bg-[var(--paper)] cursor-pointer disabled:opacity-40"
                  onClick={() => changeAllocation(selectedMember.user_id, 1)}
                  disabled={(allocation[selectedMember.user_id] || 0) >= splitItem.quantity}
                >
                  <Plus size={15} />
                </button>
              </div>
            )}

            <div
              className="mb-3 border-2 border-[var(--ink)] px-3 py-2 text-center text-sm font-bold"
              style={{
                background: remainingUnits === 0 ? "var(--paper-shade)" : "var(--paper)",
                color: remainingUnits === 0 ? "var(--accent)" : "var(--ink)",
              }}
            >
              {remainingUnits === 0
                ? t("assign.allAssigned")
                : `${remainingUnits} / ${splitItem.quantity}`}
            </div>

            <button
              type="button"
              className="tp-btn w-full"
              onClick={saveAllocation}
              style={{ minHeight: "48px", justifyContent: "center" }}
            >
              {t("common.done")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AssignPage() {
  return (
    <Protected>
      <AssignContent />
    </Protected>
  );
}
