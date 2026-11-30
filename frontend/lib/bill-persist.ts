import { api } from "@/lib/api";

export type PersistKind = "assignments" | "items";

export type PersistJob = {
  status: "saving" | "done" | "error";
  kind: PersistKind;
  error?: string;
  updatedAt: number;
};

const key = (billId: string) => `billgang:persist:${billId}`;

export function getPersistJob(billId: string): PersistJob | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key(billId));
    if (!raw) return null;
    return JSON.parse(raw) as PersistJob;
  } catch {
    return null;
  }
}

export function setPersistJob(billId: string, job: PersistJob) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(key(billId), JSON.stringify(job));
  window.dispatchEvent(new CustomEvent("billgang:persist", { detail: { billId, job } }));
}

export function clearPersistJob(billId: string) {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(key(billId));
  window.dispatchEvent(
    new CustomEvent("billgang:persist", { detail: { billId, job: null } }),
  );
}

export type AssignmentPersistInput = {
  billId: string;
  pendingMembers: { tempId: string; name?: string }[];
  paidBy: string | null;
  items: { id: string; assignments: { user_id: string; quantity: number }[] }[];
};

/** Persist assign-page drafts after navigation. Safe to call after unmount. */
export async function persistAssignments(input: AssignmentPersistInput) {
  const { billId, pendingMembers, paidBy, items } = input;
  setPersistJob(billId, { status: "saving", kind: "assignments", updatedAt: Date.now() });
  try {
    const idMap: Record<string, string> = {};
    for (const member of pendingMembers) {
      const result = await api.addMember(billId, member.name);
      idMap[member.tempId] = result.member.user_id;
    }

    if (paidBy && idMap[paidBy]) {
      await api.payer(billId, idMap[paidBy]);
    }

    await Promise.all(
      items.map((item) =>
        api.setItemAssignments(
          billId,
          item.id,
          item.assignments.map((row) => ({
            user_id: idMap[row.user_id] ?? row.user_id,
            quantity: row.quantity,
          })),
        ),
      ),
    );

    setPersistJob(billId, { status: "done", kind: "assignments", updatedAt: Date.now() });
  } catch (err) {
    setPersistJob(billId, {
      status: "error",
      kind: "assignments",
      error: err instanceof Error ? err.message : "Could not save assignments",
      updatedAt: Date.now(),
    });
  }
}

export async function persistDraftItems(
  billId: string,
  items: { name: string; quantity: number; unit_price: number }[],
) {
  setPersistJob(billId, { status: "saving", kind: "items", updatedAt: Date.now() });
  try {
    await api.addItem(billId, { items });
    setPersistJob(billId, { status: "done", kind: "items", updatedAt: Date.now() });
  } catch (err) {
    setPersistJob(billId, {
      status: "error",
      kind: "items",
      error: err instanceof Error ? err.message : "Could not save items",
      updatedAt: Date.now(),
    });
  }
}
