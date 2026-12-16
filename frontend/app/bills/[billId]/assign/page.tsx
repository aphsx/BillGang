"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, ChevronRight, Minus, Pencil, Plus, Trash2, Users, X } from "lucide-react";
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
  const { t, locale } = useI18n();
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
  const [joiningSelf, setJoiningSelf] = useState(false);
  const pendingCreatesRef = useRef<Map<string, PendingCreate>>(new Map());
  const detailsRef = useRef<BillDetails | null>(null);
  const draftAllocationsRef = useRef<Record<string, Record<string, number>>>({});
  const draftsHydratedRef = useRef(false);
  /** Per-item FIFO promise queue so rapid taps never race out of order on the server. */
  const itemQueueRef = useRef<Record<string, Promise<void>>>({});
  /** In-flight full-item saves (PUT /assignments) — protect whole item until settled. */
  const inFlightItemRef = useRef<Record<string, number>>({});
  /** In-flight single-person toggles (POST/DELETE /assign) — protect only that (item, user) pair so others still sync live. */
  const inFlightPairRef = useRef<Record<string, number>>({});
  /** Short settle grace after save resolves so trailing WS echoes from own click don't jitter. */
  const pairGraceUntilRef = useRef<Record<string, number>>({});
  const itemGraceUntilRef = useRef<Record<string, number>>({});
  /** Monotonic load sequence so stale GET /bills/:id responses never overwrite newer state. */
  const loadSeqRef = useRef(0);
  detailsRef.current = details;
  draftAllocationsRef.current = draftAllocations;

  type ApplyMode = "replace" | "keep-local" | "sync-remote-assigns";

  const applyDetails = useCallback((nextDetails: BillDetails, mode: ApplyMode) => {
    const pendingMembers =
      detailsRef.current?.members.filter(
        (member) =>
          isPendingMember(member.user_id) && pendingCreatesRef.current.has(member.user_id),
      ) || [];
    const mergedMembers = [...nextDetails.members, ...pendingMembers];
    const merged = { ...nextDetails, members: mergedMembers };
    setDetails(merged);

    const memberIds = merged.members.map((member) => member.user_id);
    const previous = draftAllocationsRef.current;
    const effectiveMode: ApplyMode = draftsHydratedRef.current ? mode : "replace";
    const now = Date.now();
    const nextDrafts: Record<string, Record<string, number>> = {};

    for (const item of merged.items) {
      const local = previous[item.id];
      const itemBusy =
        (inFlightItemRef.current[item.id] || 0) > 0 ||
        (itemGraceUntilRef.current[item.id] || 0) > now;

      if (effectiveMode === "keep-local" && local) {
        nextDrafts[item.id] = local;
        continue;
      }
      if (effectiveMode === "sync-remote-assigns" && itemBusy && local) {
        nextDrafts[item.id] = local;
        continue;
      }

      const serverAlloc = itemAllocation(item, memberIds);
      const mergedItemAlloc: Record<string, number> = { ...serverAlloc };

      if (local) {
        for (const [userId, qty] of Object.entries(local)) {
          if (isPendingMember(userId) && pendingCreatesRef.current.has(userId) && qty > 0) {
            mergedItemAlloc[userId] = qty;
            continue;
          }
          const pairKey = `${item.id}:${userId}`;
          const pairBusy =
            (inFlightPairRef.current[pairKey] || 0) > 0 ||
            (pairGraceUntilRef.current[pairKey] || 0) > now;
          if (pairBusy) {
            mergedItemAlloc[userId] = qty;
          }
        }
      }

      nextDrafts[item.id] = mergedItemAlloc;
    }

    draftsHydratedRef.current = true;
    draftAllocationsRef.current = nextDrafts;
    setDraftAllocations(nextDrafts);
  }, []);

  const load = useCallback(
    async (mode: ApplyMode = "keep-local") => {
      const seq = ++loadSeqRef.current;
      try {
        const nextDetails = await openBillAsMember(billId);
        if (seq !== loadSeqRef.current) return;
        applyDetails(nextDetails, mode);
      } catch (err) {
        if (seq !== loadSeqRef.current) return;
        setError(err instanceof Error ? err.message : "Could not load assignment");
      }
    },
    [applyDetails, billId],
  );

  const enqueueItemOp = useCallback((itemId: string, op: () => Promise<void>) => {
    const prev = itemQueueRef.current[itemId] ?? Promise.resolve();
    const next = prev.then(op, op);
    itemQueueRef.current[itemId] = next;
    return next;
  }, []);

  const persistItemAssignments = useCallback(
    (itemId: string, allocationMap: Record<string, number>) => {
      const assignments = Object.entries(allocationMap)
        .filter(([userId, quantity]) => quantity > 0 && !isPendingMember(userId))
        .map(([user_id, quantity]) => ({ user_id, quantity }));

      inFlightItemRef.current[itemId] = (inFlightItemRef.current[itemId] || 0) + 1;
      void enqueueItemOp(itemId, async () => {
        try {
          await api.setItemAssignments(billId, itemId, assignments);
          itemGraceUntilRef.current[itemId] = Date.now() + 600;
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not save assignment");
          void load("sync-remote-assigns");
        } finally {
          inFlightItemRef.current[itemId] = Math.max(0, (inFlightItemRef.current[itemId] || 1) - 1);
        }
      });
    },
    [billId, enqueueItemOp, load],
  );

  const persistUserItemQuantity = useCallback(
    (itemId: string, userId: string, quantity: number) => {
      if (isPendingMember(userId)) return;
      const pairKey = `${itemId}:${userId}`;
      inFlightPairRef.current[pairKey] = (inFlightPairRef.current[pairKey] || 0) + 1;
      void enqueueItemOp(itemId, async () => {
        try {
          if (quantity > 0) {
            await api.assign(billId, itemId, userId, quantity);
          } else {
            await api.unassign(billId, itemId, userId);
          }
          pairGraceUntilRef.current[pairKey] = Date.now() + 600;
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not save assignment");
          void load("sync-remote-assigns");
        } finally {
          inFlightPairRef.current[pairKey] = Math.max(
            0,
            (inFlightPairRef.current[pairKey] || 1) - 1,
          );
        }
      });
    },
    [billId, enqueueItemOp, load],
  );

  useEffect(() => {
    void load("replace");
  }, [load]);

  // WS: still live. Own taps are protected; other phones' assigns sync in.
  useEffect(() => {
    let debounce = 0;
    const unsubscribe = subscribeBillRealtime(billId, (message) => {
      const assignmentEvent =
        message.type === "item_assignments_updated" ||
        message.type === "item_assigned" ||
        message.type === "item_unassigned";
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => {
        void load(assignmentEvent ? "sync-remote-assigns" : "keep-local");
      }, 200);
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
        if (!cancelled) await load("keep-local");
        return true;
      }
      if (!cancelled) await load("keep-local");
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

  function commitSelectedSplit(item: BillItem) {
    if (!selectedUserId) return;
    const qty = allocation[selectedUserId] || 0;
    const latest = draftAllocationsRef.current[item.id] || draftAllocations[item.id] || {};
    const merged = { ...latest, [selectedUserId]: qty };
    draftAllocationsRef.current = { ...draftAllocationsRef.current, [item.id]: merged };
    setDraftAllocations((current) => ({ ...current, [item.id]: merged }));
    persistUserItemQuantity(item.id, selectedUserId, qty);
  }

  function closeSplit() {
    if (splitItem) {
      commitSelectedSplit(splitItem);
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
    commitSelectedSplit(splitItem);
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
    persistUserItemQuantity(item.id, selectedUserId, removing ? 0 : 1);
  }

  function toggleSplitAllItem(item: BillItem) {
    if (!details || orderedMembers.length === 0) return;
    const memberIds = orderedMembers.map((member) => member.user_id);
    const current = draftAllocationsRef.current[item.id] || draftAllocations[item.id] || itemAllocation(item, memberIds);
    const allAssigned = memberIds.every((id) => (current[id] || 0) > 0);
    const next: Record<string, number> = {};
    for (const id of memberIds) {
      next[id] = allAssigned ? 0 : item.quantity;
    }
    setError("");
    draftAllocationsRef.current = { ...draftAllocationsRef.current, [item.id]: next };
    setDraftAllocations((currentAllocations) => ({ ...currentAllocations, [item.id]: next }));
    persistItemAssignments(item.id, next);
  }

  function splitAllItemsEvenly() {
    if (!details || orderedMembers.length === 0 || details.items.length === 0) return;
    const memberIds = orderedMembers.map((member) => member.user_id);
    const nextDrafts = { ...draftAllocationsRef.current };
    for (const item of details.items) {
      const next: Record<string, number> = {};
      for (const id of memberIds) {
        next[id] = item.quantity;
      }
      nextDrafts[item.id] = next;
      persistItemAssignments(item.id, next);
    }
    setError("");
    draftAllocationsRef.current = nextDrafts;
    setDraftAllocations(nextDrafts);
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

  const isCurrentUserMember = Boolean(
    user && details?.members.some((member) => member.user_id === user.id),
  );

  async function joinSelf() {
    if (!user || joiningSelf) return;
    setJoiningSelf(true);
    setError("");
    try {
      const nextDetails = await api.joinBill(billId);
      applyDetails(nextDetails, "sync-remote-assigns");
      setSelectedUserId(user.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setJoiningSelf(false);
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

  const unassignedCount = details
    ? details.items.filter((item) => assignedIdsForItem(item).size === 0).length
    : 0;

  if (!details) {
    return (
      <>
        <main className="mx-auto w-full max-w-md px-4 pb-28 pt-4">
          {error ? (
            <div
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              role="alert"
            >
              {error}
            </div>
          ) : (
            <MascotLoading fullScreen={false} />
          )}
        </main>
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xs">
          <div className="mx-auto w-full max-w-md px-4 py-3">
            <button
              type="button"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white opacity-50"
              disabled
            >
              <span>{t("assign.proceedToSummary")}</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <main className="mx-auto w-full max-w-md px-4 pb-28 pt-4">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h1 className="m-0 truncate text-lg font-bold text-slate-900">{details.bill.name}</h1>
          <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-600">
            {money(total)}
          </span>
        </div>

        {/* Payer selector card */}
        <button
          type="button"
          className="mb-3 flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-left shadow-2xs transition-colors hover:border-slate-300"
          data-testid="payer-toggle"
          onClick={() => setPayerOpen(!payerOpen)}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2.5">
            {payer && <Avatar size="small" user={payer.user} />}
            <span className="min-w-0">
              <span className="block text-[11px] font-medium text-slate-500">
                {t("summary.payer")}
              </span>
              <strong className="block truncate text-sm font-semibold text-slate-900">
                {payer ? fullName(payer.user) : t("summary.selectPayer")}
              </strong>
            </span>
          </span>
          <ChevronDown
            size={17}
            className={`shrink-0 text-slate-400 transition-transform ${payerOpen ? "rotate-180" : ""}`}
          />
        </button>

        {payerOpen && (
          <div
            className="mb-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs"
            data-testid="payer-list"
          >
            <div className="mb-2 text-xs font-semibold text-slate-500">
              {t("summary.whoPaid")}
            </div>
            <div className="grid gap-1">
              {orderedMembers.map((member) => {
                const isOwner = member.user_id === details.bill.created_by;
                const isPayer = details.bill.paid_by === member.user_id;
                return (
                  <div
                    className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 hover:bg-slate-50"
                    key={member.user_id}
                  >
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 text-left"
                      data-testid={`payer-${member.user_id}`}
                      onClick={() => void setPayer(member.user_id)}
                    >
                      <Avatar size="small" user={member.user} />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900">
                        {fullName(member.user)}
                      </span>
                      {isPayer && <Check size={16} className="shrink-0 text-blue-600" />}
                    </button>
                    <button
                      type="button"
                      className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      aria-label={t("assign.editName")}
                      data-testid={`edit-person-${member.user_id}`}
                      onClick={() => openEditName(member.user_id)}
                    >
                      <Pencil size={14} />
                    </button>
                    {!isOwner && (
                      <button
                        type="button"
                        className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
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
          </div>
        )}

        {/* Person selector */}
        <section className="mb-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              {locale === "th" ? "1. เลือกคน" : "1. Pick a person"}
            </span>
            <span className="text-[11px] text-slate-400">
              {orderedMembers.length} {t("common.members")}
            </span>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {orderedMembers.map((member) => {
              const selected = selectedUserId === member.user_id;
              return (
                <button
                  type="button"
                  key={member.user_id}
                  data-testid={`assign-person-${member.user_id}`}
                  aria-pressed={selected}
                  onClick={() => setSelectedUserId(member.user_id)}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full border py-1 pl-1.5 pr-3 text-xs font-semibold transition-all ${
                    selected
                      ? "border-blue-600 bg-blue-600 text-white shadow-2xs"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  <Avatar
                    size="tiny"
                    className={`h-6 w-6 text-[11px] ${selected ? "bg-white/20 text-white" : ""}`}
                    user={member.user}
                  />
                  <span className="max-w-20 truncate">{shortName(member.user)}</span>
                </button>
              );
            })}
            <button
              type="button"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-dashed border-blue-300 bg-blue-50/50 px-3 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-50"
              data-testid="add-person"
              onClick={() => setAddPersonOpen(true)}
            >
              <Plus size={14} />
              <span>{locale === "th" ? "เพิ่มคน" : "Add"}</span>
            </button>
            {user && !isCurrentUserMember && (
              <button
                type="button"
                disabled={joiningSelf}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-blue-600 bg-white px-3 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-50 disabled:opacity-60"
                data-testid="join-bill"
                onClick={() => void joinSelf()}
              >
                <span>{joiningSelf ? t("join.joining") : t("join.joinButton")}</span>
              </button>
            )}
          </div>
        </section>

        {error && (
          <div
            className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            role="alert"
          >
            {error}
          </div>
        )}

        {/* Items list */}
        <section className="mb-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-700">
                {selectedMember
                  ? locale === "th"
                    ? `2. แตะรายการที่ ${shortName(selectedMember.user)} สั่ง`
                    : `2. Tap items for ${shortName(selectedMember.user)}`
                  : t("assign.assignToMembers")}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {unassignedCount > 0
                  ? locale === "th"
                    ? `เหลืออีก ${unassignedCount} รายการที่ยังไม่ได้เลือกคน`
                    : `${unassignedCount} unassigned item${unassignedCount > 1 ? "s" : ""}`
                  : locale === "th"
                    ? "ครบทุกรายการแล้ว"
                    : "All items assigned"}
              </div>
            </div>
            {orderedMembers.length > 1 && details.items.length > 0 ? (
              <button
                type="button"
                onClick={splitAllItemsEvenly}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              >
                <Users size={12} />
                <span>{locale === "th" ? "หารเท่ากันหมด" : "Split all evenly"}</span>
              </button>
            ) : (
              <span className="text-xs font-medium tabular-nums text-slate-400">
                {details.items.length} {t("summary.items")}
              </span>
            )}
          </div>

          <ul className="m-0 grid list-none gap-2 p-0">
            {details.items.length === 0 ? (
              <li className="py-4 text-center text-sm text-slate-400">
                {t("items.noItemsYet")}
              </li>
            ) : (
              details.items.map((item) => {
                const assigned = assignedIdsForItem(item);
                const selectedHasItem = Boolean(selectedUserId && assigned.has(selectedUserId));
                const isUnassigned = assigned.size === 0;
                const isSharedByAll =
                  orderedMembers.length > 1 &&
                  orderedMembers.every((member) => assigned.has(member.user_id));
                const stackedUsers = details.members
                  .filter((member) => assigned.has(member.user_id))
                  .map((member) => member.user);
                return (
                  <li key={item.id} className="flex items-stretch gap-1.5">
                    <button
                      type="button"
                      className={`flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
                        selectedHasItem
                          ? "border-blue-500 bg-blue-50/70"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                      }`}
                      data-testid={`assign-item-${item.id}`}
                      data-assigned={selectedHasItem ? "true" : "false"}
                      onClick={() =>
                        item.quantity === 1 ? void toggleItem(item) : openSplit(item)
                      }
                    >
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors ${
                          selectedHasItem
                            ? "border-blue-600 bg-blue-600 text-white"
                            : isUnassigned
                              ? "border-amber-300 bg-amber-50"
                              : "border-slate-300 bg-white"
                        }`}
                        aria-hidden="true"
                      >
                        {selectedHasItem ? (
                          <Check size={13} strokeWidth={2.8} />
                        ) : isUnassigned ? (
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        ) : null}
                      </span>

                      <span className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 truncate">
                          <strong className="truncate text-sm font-semibold text-slate-900">
                            {item.name}
                          </strong>
                          {item.unit_price < 0 && (
                            <span className="shrink-0 rounded-full bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                              ส่วนลด
                            </span>
                          )}
                        </div>
                        <span
                          className={`mt-0.5 block text-xs tabular-nums ${
                            item.unit_price < 0 ? "font-medium text-blue-600" : "text-slate-500"
                          }`}
                        >
                          ×{item.quantity} · {money(item.unit_price)}
                        </span>
                      </span>

                      <AvatarStack users={stackedUsers} />
                      {item.quantity > 1 && (
                        <ChevronRight size={16} className="shrink-0 text-slate-400" />
                      )}
                    </button>

                    {orderedMembers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => toggleSplitAllItem(item)}
                        aria-pressed={isSharedByAll}
                        title={locale === "th" ? "หารเมนูนี้ทุกคน" : "Split this item among everyone"}
                        className={`flex shrink-0 cursor-pointer flex-col items-center justify-center rounded-xl border px-2.5 text-[11px] font-semibold transition-colors ${
                          isSharedByAll
                            ? "border-blue-500 bg-blue-600 text-white"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                        }`}
                      >
                        <Users size={13} />
                        <span className="mt-0.5 leading-none">
                          {locale === "th" ? "ทุกคน" : "All"}
                        </span>
                      </button>
                    )}
                  </li>
                );
              })
            )}
          </ul>
        </section>
      </main>

      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto w-full max-w-md px-4 py-3">
          <button
            type="button"
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => continueToSummary()}
            disabled={savingBill}
          >
            <span>{savingBill ? t("common.saving") : t("assign.proceedToSummary")}</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>

      {(addPersonOpen || editingUserId) && (
        <div
          className="fixed inset-0 z-50 grid place-items-end bg-slate-900/40 px-4 pb-5 backdrop-blur-[1px] sm:place-items-center"
          role="dialog"
          aria-modal="true"
        >
          <form
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
            onSubmit={editingUserId ? saveEditName : addPerson}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="m-0 text-base font-bold text-slate-900">
                  {editingUserId
                    ? t("assign.editName")
                    : locale === "th"
                      ? "เพิ่มเพื่อนในบิล"
                      : "Add person"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">{t("profile.displayName")}</p>
              </div>
              <button
                type="button"
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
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
            <label
              className="mb-1.5 block text-xs font-semibold text-slate-700"
              htmlFor="person-name"
            >
              {t("profile.displayName")}
            </label>
            <input
              id="person-name"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              autoFocus
              value={personName}
              onChange={(event) => setPersonName(event.target.value)}
              maxLength={255}
            />
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => {
                  setAddPersonOpen(false);
                  setEditingUserId(null);
                  setPersonName("");
                }}
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
              >
                {t("common.ok")}
              </button>
            </div>
          </form>
        </div>
      )}

      {splitItem && (
        <div
          className="fixed inset-0 z-50 grid place-items-end bg-slate-900/40 px-4 pb-5 backdrop-blur-[1px] sm:place-items-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="m-0 truncate text-base font-bold text-slate-900">
                  {splitItem.name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {shortName(selectedMember?.user)} · ×{splitItem.quantity}
                </p>
              </div>
              <button
                type="button"
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
                onClick={closeSplit}
              >
                <X size={18} />
              </button>
            </div>

            {selectedMember && (
              <div className="mb-3 flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <Avatar size="small" user={selectedMember.user} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">
                  {shortName(selectedMember.user)}
                </span>
                <button
                  type="button"
                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                  onClick={() => changeAllocation(selectedMember.user_id, -1)}
                  disabled={(allocation[selectedMember.user_id] || 0) === 0}
                  aria-label="decrease"
                >
                  <Minus size={14} />
                </button>
                <strong className="w-6 text-center text-sm font-bold tabular-nums text-slate-900">
                  {allocation[selectedMember.user_id] || 0}
                </strong>
                <button
                  type="button"
                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                  onClick={() => changeAllocation(selectedMember.user_id, 1)}
                  disabled={(allocation[selectedMember.user_id] || 0) >= splitItem.quantity}
                  aria-label="increase"
                >
                  <Plus size={14} />
                </button>
              </div>
            )}

            <div
              className={`mb-4 rounded-xl px-3 py-2 text-center text-xs font-semibold ${
                remainingUnits === 0
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              {remainingUnits === 0
                ? t("assign.allAssigned")
                : locale === "th"
                  ? `เหลืออีก ${remainingUnits} จาก ${splitItem.quantity}`
                  : `${remainingUnits} of ${splitItem.quantity} remaining`}
            </div>

            <button
              type="button"
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700"
              onClick={saveAllocation}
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
