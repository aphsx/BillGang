"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { api, money } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { openBillAsMember } from "@/lib/bill-access";
import { clearPersistJob, getPersistJob, persistAssignments } from "@/lib/bill-persist";
import { subscribeBillRealtime } from "@/lib/bill-realtime";
import { itemAllocation } from "@/lib/billmath";
import type { BillDetails, BillItem, Member } from "@/lib/types";
import { Avatar, AvatarStack, fullName, shortName } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { MascotLoading } from "@/components/mascot-loading";

/** Temp ids while addMember runs in the background; swapped to real ids on success. */
const PENDING_PREFIX = "pending-member-";
const isPendingMember = (userId?: string | null) => Boolean(userId?.startsWith(PENDING_PREFIX));

type PendingCreate = {
  name: string;
  cancelled: boolean;
};

function remapAllocationKeys(
  drafts: Record<string, Record<string, number>>,
  fromId: string,
  toId: string,
) {
  const next: Record<string, Record<string, number>> = {};
  for (const [itemId, allocationMap] of Object.entries(drafts)) {
    if (!(fromId in allocationMap)) {
      next[itemId] = allocationMap;
      continue;
    }
    const { [fromId]: qty, ...rest } = allocationMap;
    next[itemId] = { ...rest, [toId]: (rest[toId] || 0) + (qty || 0) };
  }
  return next;
}

function AssignContent() {
  const { billId } = useParams<{ billId: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { user, patchUser } = useAuth();
  const [details, setDetails] = useState<BillDetails | null>(null);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [error, setError] = useState("");
  const [payerOpen, setPayerOpen] = useState(false);
  const [addPersonOpen, setAddPersonOpen] = useState(false);
  const [personName, setPersonName] = useState("");
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [splitItem, setSplitItem] = useState<BillItem | null>(null);
  const [allocation, setAllocation] = useState<Record<string, number>>({});
  const [draftAllocations, setDraftAllocations] = useState<Record<string, Record<string, number>>>({});
  const [savingBill, setSavingBill] = useState(false);
  const pendingCreatesRef = useRef<Map<string, PendingCreate>>(new Map());
  const detailsRef = useRef<BillDetails | null>(null);
  const draftAllocationsRef = useRef<Record<string, Record<string, number>>>({});
  /** itemId → keep local draft until this timestamp (avoids WS echo wiping a click). */
  const dirtyItemsUntilRef = useRef<Record<string, number>>({});
  const suppressRealtimeUntilRef = useRef(0);
  const loadGenRef = useRef(0);
  detailsRef.current = details;
  draftAllocationsRef.current = draftAllocations;

  const markAssignmentsDirty = useCallback((itemId: string) => {
    const until = Date.now() + 2000;
    dirtyItemsUntilRef.current[itemId] = until;
    suppressRealtimeUntilRef.current = Math.max(suppressRealtimeUntilRef.current, until);
    // Invalidate in-flight reloads so a stale fetch cannot wipe this click.
    loadGenRef.current += 1;
  }, []);

  const applyDetails = useCallback((nextDetails: BillDetails) => {
    const pendingMembers =
      detailsRef.current?.members.filter(
        (member) =>
          isPendingMember(member.user_id) && pendingCreatesRef.current.has(member.user_id),
      ) || [];
    const mergedMembers = [...nextDetails.members, ...pendingMembers];
    const merged = { ...nextDetails, members: mergedMembers };
    setDetails(merged);
    const serverDrafts = Object.fromEntries(
      merged.items.map((item) => [
        item.id,
        itemAllocation(
          item,
          merged.members.map((member) => member.user_id),
        ),
      ]),
    );
    const previous = draftAllocationsRef.current;
    const now = Date.now();
    const nextDrafts: Record<string, Record<string, number>> = {};
    for (const [itemId, serverAlloc] of Object.entries(serverDrafts)) {
      const local = previous[itemId];
      // Keep optimistic clicks until save+echo settle — otherwise first tap vanishes.
      if (local && (dirtyItemsUntilRef.current[itemId] || 0) > now) {
        nextDrafts[itemId] = local;
        continue;
      }
      const pendingOnly = Object.fromEntries(
        Object.entries(local || {}).filter(
          ([userId, qty]) =>
            isPendingMember(userId) && pendingCreatesRef.current.has(userId) && qty > 0,
        ),
      );
      nextDrafts[itemId] = { ...serverAlloc, ...pendingOnly };
    }
    draftAllocationsRef.current = nextDrafts;
    setDraftAllocations(nextDrafts);
  }, []);

  const load = useCallback(async () => {
    const gen = ++loadGenRef.current;
    try {
      const nextDetails = await openBillAsMember(billId);
      if (gen !== loadGenRef.current) return;
      applyDetails(nextDetails);
    } catch (err) {
      if (gen !== loadGenRef.current) return;
      setError(err instanceof Error ? err.message : "Could not load assignment");
    }
  }, [applyDetails, billId]);

  const persistItemAssignments = useCallback(
    (itemId: string, allocationMap: Record<string, number>) => {
      markAssignmentsDirty(itemId);
      const assignments = Object.entries(allocationMap)
        .filter(([userId, quantity]) => quantity > 0 && !isPendingMember(userId))
        .map(([user_id, quantity]) => ({ user_id, quantity }));
      void api.setItemAssignments(billId, itemId, assignments).catch((err) => {
        setError(err instanceof Error ? err.message : "Could not save assignment");
      });
    },
    [billId, markAssignmentsDirty],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Live sync: other devices' changes — skip while our own saves are settling.
  useEffect(() => {
    let debounce = 0;
    const unsubscribe = subscribeBillRealtime(billId, (message) => {
      if (Date.now() < suppressRealtimeUntilRef.current) return;
      if (message.type === "sync") {
        void load();
        return;
      }
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => {
        if (Date.now() < suppressRealtimeUntilRef.current) return;
        void load();
      }, 180);
    });
    return () => {
      window.clearTimeout(debounce);
      unsubscribe();
    };
  }, [billId, load]);

  // Items page may still be saving drafts in the background — poll until ready.
  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      const job = getPersistJob(billId);
      if (!job || job.kind !== "items") return false;
      if (job.status === "error") {
        setError(job.error || "Could not save items");
        return true;
      }
      if (job.status === "done") {
        clearPersistJob(billId);
        if (!cancelled) await load();
        return true;
      }
      // still saving — refresh bill in case items already landed
      if (!cancelled) await load();
      return false;
    };

    let interval = 0;
    void tick().then((done) => {
      if (done || cancelled) return;
      interval = window.setInterval(() => {
        void tick().then((finished) => {
          if (finished) window.clearInterval(interval);
        });
      }, 600);
    });

    return () => {
      cancelled = true;
      if (interval) window.clearInterval(interval);
    };
  }, [billId, load]);

  useEffect(() => {
    if (!selectedUserId && details?.members.length) {
      setSelectedUserId(
        details.members.find((member) => member.user_id === details.bill.created_by)?.user_id ||
          details.members[0].user_id,
      );
    }
  }, [details, selectedUserId]);

  function setPayer(userId: string) {
    setDetails((current) => current && { ...current, bill: { ...current.bill, paid_by: userId } });
    setPayerOpen(false);
    setError("");
    if (isPendingMember(userId)) return;
    void api.payer(billId, userId).catch((err) => {
      setError(err instanceof Error ? err.message : "Could not update payer");
    });
  }

  function replaceMemberId(tempId: string, member: Member) {
    const realId = member.user_id;
    const wasPayer = detailsRef.current?.bill.paid_by === tempId;
    const preservedName =
      detailsRef.current?.members.find((entry) => entry.user_id === tempId)?.user.display_name ||
      member.user.display_name;
    setDetails((current) => {
      if (!current) return current;
      const nextMember: Member = {
        ...member,
        user: {
          ...member.user,
          display_name: preservedName || member.user.display_name,
        },
      };
      const withoutTemp = current.members.filter((entry) => entry.user_id !== tempId);
      const exists = withoutTemp.some((entry) => entry.user_id === realId);
      return {
        ...current,
        bill: {
          ...current.bill,
          paid_by: current.bill.paid_by === tempId ? realId : current.bill.paid_by,
        },
        members: exists
          ? withoutTemp.map((entry) => (entry.user_id === realId ? nextMember : entry))
          : [...withoutTemp, nextMember],
      };
    });
    const remapped = remapAllocationKeys(draftAllocationsRef.current, tempId, realId);
    draftAllocationsRef.current = remapped;
    setDraftAllocations(remapped);
    setAllocation((current) => {
      if (!(tempId in current)) return current;
      const { [tempId]: qty, ...rest } = current;
      return { ...rest, [realId]: (rest[realId] || 0) + (qty || 0) };
    });
    setSelectedUserId((current) => (current === tempId ? realId : current));
    setEditingUserId((current) => (current === tempId ? realId : current));
    if (wasPayer) {
      void api.payer(billId, realId).catch((err) => {
        setError(err instanceof Error ? err.message : "Could not update payer");
      });
    }
    for (const [itemId, allocationMap] of Object.entries(remapped)) {
      if (Object.values(allocationMap).some((quantity) => quantity > 0)) {
        persistItemAssignments(itemId, allocationMap);
      }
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
    const tempId = `${PENDING_PREFIX}${crypto.randomUUID()}`;
    const member: BillDetails["members"][number] = {
      bill_id: billId,
      user_id: tempId,
      role: "guest",
      user: { id: tempId, email: "", display_name: name, avatar_url: null, promptpay_number: null },
    };
    pendingCreatesRef.current.set(tempId, { name, cancelled: false });
    setDetails((current) => current && { ...current, members: [...current.members, member] });
    setSelectedUserId(tempId);
    setError("");
    setPersonName("");
    setAddPersonOpen(false);

    void (async () => {
      try {
        const result = await api.addMember(billId, name);
        const pending = pendingCreatesRef.current.get(tempId);
        if (!pending || pending.cancelled) {
          pendingCreatesRef.current.delete(tempId);
          void api.removeMember(billId, result.member.user_id).catch(() => undefined);
          return;
        }
        const liveName =
          detailsRef.current?.members
            .find((entry) => entry.user_id === tempId)
            ?.user.display_name?.trim() || pending.name;
        replaceMemberId(tempId, result.member);
        pendingCreatesRef.current.delete(tempId);
        if (liveName && liveName !== (result.member.user.display_name || "").trim()) {
          void api.renameMember(billId, result.member.user_id, liveName).catch((err) => {
            setError(err instanceof Error ? err.message : "Could not rename");
          });
        }
      } catch (err) {
        pendingCreatesRef.current.delete(tempId);
        setDetails(
          (current) =>
            current && {
              ...current,
              members: current.members.filter((entry) => entry.user_id !== tempId),
            },
        );
        setSelectedUserId((current) => (current === tempId ? "" : current));
        setError(err instanceof Error ? err.message : "Could not add person");
      }
    })();
  }

  function openEditName(userId: string) {
    const member = details?.members.find((entry) => entry.user_id === userId);
    if (!member) return;
    setEditingUserId(userId);
    setPersonName(member.user.display_name?.trim() || "");
    setError("");
  }

  function saveEditName(event: React.FormEvent) {
    event.preventDefault();
    if (!details || !editingUserId) return;
    const name = personName.trim();
    if (!name) {
      setError(t("profile.displayName"));
      return;
    }

    const targetId = editingUserId;
    setDetails(
      (current) =>
        current && {
          ...current,
          members: current.members.map((member) =>
            member.user_id === targetId
              ? { ...member, user: { ...member.user, display_name: name } }
              : member,
          ),
        },
    );
    if (user?.id === targetId) patchUser({ display_name: name });
    setEditingUserId(null);
    setPersonName("");
    setError("");

    if (isPendingMember(targetId)) {
      const pending = pendingCreatesRef.current.get(targetId);
      if (pending) pending.name = name;
      return;
    }

    void api.renameMember(billId, targetId, name).catch((err) => {
      setError(err instanceof Error ? err.message : "Could not rename");
    });
  }

  function removePerson(userId: string) {
    if (!details) return;
    if (userId === details.bill.created_by) {
      setError(t("assign.cannotRemoveOwner"));
      return;
    }

    const nextSelected =
      selectedUserId === userId
        ? details.members.find((member) => member.user_id !== userId)?.user_id || ""
        : selectedUserId;
    const nextPaidBy =
      details.bill.paid_by === userId ? details.bill.created_by : details.bill.paid_by;

    const pending = pendingCreatesRef.current.get(userId);
    if (pending) pending.cancelled = true;

    setDetails(
      (current) =>
        current && {
          ...current,
          bill: { ...current.bill, paid_by: nextPaidBy },
          members: current.members.filter((member) => member.user_id !== userId),
          items: current.items.map((item) => ({
            ...item,
            item_assigns: (item.item_assigns ?? []).filter((assign) => assign.user_id !== userId),
          })),
        },
    );
    setDraftAllocations((current) => {
      const next: Record<string, Record<string, number>> = {};
      for (const [itemId, allocationMap] of Object.entries(current)) {
        const { [userId]: _removed, ...rest } = allocationMap;
        next[itemId] = rest;
      }
      return next;
    });
    setSelectedUserId(nextSelected);
    setError("");

    if (isPendingMember(userId)) return;

    void api.removeMember(billId, userId).catch((err) => {
      setError(err instanceof Error ? err.message : "Could not remove person");
    });
  }

  function openSplit(item: BillItem) {
    const userIds = orderedMembers.map((member) => member.user_id);
    setSplitItem(item);
    setAllocation(draftAllocations[item.id] || itemAllocation(item, userIds));
    setError("");
  }

  function closeSplit() {
    if (splitItem) {
      const itemId = splitItem.id;
      draftAllocationsRef.current = { ...draftAllocationsRef.current, [itemId]: allocation };
      setDraftAllocations((current) => ({ ...current, [itemId]: allocation }));
      persistItemAssignments(itemId, allocation);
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
    const itemId = splitItem.id;
    draftAllocationsRef.current = { ...draftAllocationsRef.current, [itemId]: allocation };
    setDraftAllocations((current) => ({ ...current, [itemId]: allocation }));
    persistItemAssignments(itemId, allocation);
    setError("");
    setSplitItem(null);
  }

  function toggleItem(item: BillItem) {
    if (!details || !selectedUserId || item.quantity !== 1) return;
    const current =
      draftAllocationsRef.current[item.id] ||
      draftAllocations[item.id] ||
      itemAllocation(
        item,
        orderedMembers.map((member) => member.user_id),
      );
    const removing = (current[selectedUserId] || 0) > 0;
    const next = removing
      ? { ...current, [selectedUserId]: 0 }
      : { ...current, [selectedUserId]: 1 };
    setError("");
    draftAllocationsRef.current = { ...draftAllocationsRef.current, [item.id]: next };
    setDraftAllocations((currentAllocations) => ({ ...currentAllocations, [item.id]: next }));
    persistItemAssignments(item.id, next);
  }

  function continueToSummary() {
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

    setError("");
    setSavingBill(true);

    // Navigate immediately; persist members + assignments in the background.
    void persistAssignments({
      billId,
      pendingMembers: details.members
        .filter((m) => isPendingMember(m.user_id))
        .map((m) => ({ tempId: m.user_id, name: m.user.display_name || undefined })),
      paidBy: details.bill.paid_by,
      items: details.items.map((item) => ({
        id: item.id,
        assignments: Object.entries(currentDrafts[item.id] || {})
          .filter(([, quantity]) => quantity > 0)
          .map(([user_id, quantity]) => ({ user_id, quantity })),
      })),
    });

    router.push(`/bills/${billId}/summary`);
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
      <>
        <div className="mx-auto w-full max-w-md px-4 pb-28 pt-4">
          {error ? (
            <div className="tp-alert tp-alert-error" role="alert">
              {error}
            </div>
          ) : (
            <MascotLoading fullScreen={false} />
          )}
        </div>
        <div className="fixed bottom-6 left-1/2 z-30 w-[min(100%-2rem,28rem)] -translate-x-1/2">
          <button
            type="button"
            className="tp-btn"
            disabled
            style={{
              width: "100%",
              minHeight: "48px",
              justifyContent: "center",
              fontSize: "14px",
            }}
          >
            {t("assign.proceedToSummary")}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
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
            {orderedMembers.map((member) => {
              const isOwner = member.user_id === details.bill.created_by;
              return (
                <div
                  className="flex w-full items-center gap-1.5 py-2"
                  key={member.user_id}
                >
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 text-left"
                    data-testid={`payer-${member.user_id}`}
                    onClick={() => void setPayer(member.user_id)}
                  >
                    <Avatar size="small" user={member.user} />
                    <span className="min-w-0 flex-1 truncate">{fullName(member.user)}</span>
                    {details.bill.paid_by === member.user_id && <Check size={18} />}
                  </button>
                  <button
                    type="button"
                    className="grid h-8 w-8 shrink-0 place-items-center border-2 border-[var(--ink)] bg-[var(--paper)] cursor-pointer"
                    aria-label={t("assign.editName")}
                    data-testid={`edit-person-${member.user_id}`}
                    onClick={() => openEditName(member.user_id)}
                  >
                    <Pencil size={14} />
                  </button>
                  {!isOwner && (
                    <button
                      type="button"
                      className="grid h-8 w-8 shrink-0 place-items-center border-2 border-[var(--ink)] bg-[var(--paper)] cursor-pointer"
                      aria-label={t("assign.removePerson")}
                      data-testid={`remove-person-${member.user_id}`}
                      onClick={() => void removePerson(member.user_id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              );
            })}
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
          onClick={() => continueToSummary()}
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

      {(addPersonOpen || editingUserId) && (
        <div
          className="fixed inset-0 z-40 grid place-items-end bg-black/45 px-4 pb-5"
          role="dialog"
          aria-modal="true"
        >
          <form
            className="tp-slip tp-tear-top w-full max-w-md"
            onSubmit={editingUserId ? saveEditName : addPerson}
            style={{ padding: "20px 18px" }}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <div className="font-bold" style={{ fontSize: "16px" }}>
                  {editingUserId ? t("assign.editName") : "+"}
                </div>
                <p className="tp-faded" style={{ fontSize: "13px", margin: "4px 0 0" }}>
                  {t("profile.displayName")}
                </p>
              </div>
              <button
                type="button"
                className="grid h-9 w-9 place-items-center border-2 border-[var(--ink)] bg-[var(--paper)] cursor-pointer"
                aria-label="Close"
                onClick={() => {
                  setAddPersonOpen(false);
                  setEditingUserId(null);
                  setPersonName("");
                }}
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
                onClick={() => {
                  setAddPersonOpen(false);
                  setEditingUserId(null);
                  setPersonName("");
                }}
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
    </>
  );
}

export default function AssignPage() {
  return <AssignContent />;
}
