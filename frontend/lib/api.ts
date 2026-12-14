import type {
  ApiUserResponse,
  BillDetails,
  BillItem,
  DebtSummary,
  Payment,
  User,
} from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api";
const MAX_ATTEMPTS = 3;
const REQUEST_TIMEOUT_MS = 45000;
const OCR_REQUEST_TIMEOUT_MS = 60000;
const RETRY_DELAY_MS = 700;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export function getToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("billgang_token");
}

export function saveToken(token: string) {
  window.localStorage.setItem("billgang_token", token);
}

export function clearToken() {
  window.localStorage.removeItem("billgang_token");
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  options: { timeoutMs?: number; maxAttempts?: number; skipAuth?: boolean } = {},
) {
  const headers = new Headers(init.headers);
  const token = options.skipAuth ? null : getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (!(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const maxAttempts = options.maxAttempts ?? MAX_ATTEMPTS;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        ...init,
        headers,
        cache: "no-store",
        signal: controller.signal,
      });
    } catch (error) {
      if (attempt === maxAttempts - 1) {
        if (error instanceof DOMException && error.name === "AbortError") {
          throw new Error("The server took too long to respond (Render free tier may take ~45s to wake up). Please try again.");
        }
        throw error instanceof Error ? error : new Error("Unable to reach the server. Please try again.");
      }
      await wait(RETRY_DELAY_MS * (attempt + 1));
      continue;
    } finally {
      clearTimeout(timeout);
    }
    const body = (await response.json().catch(() => ({}))) as T & { message?: string };
    if (response.ok) return body;
    if (!RETRYABLE_STATUSES.has(response.status) || attempt === maxAttempts - 1) {
      throw new Error(body.message || `Request failed (${response.status})`);
    }
    await wait(RETRY_DELAY_MS * (attempt + 1));
  }
  throw new Error("Unable to reach the server. Please try again.");
}

export const api = {
  startLocalSession: () =>
    request<ApiUserResponse>("/auth/local", { method: "POST", body: "{}" }),
  login: (email: string, password: string) =>
    request<ApiUserResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  googleLogin: (idToken: string) =>
    request<ApiUserResponse>("/auth/google", {
      method: "POST",
      body: JSON.stringify({ id_token: idToken }),
    }),
  register: (data: {
    email: string;
    password: string;
    password_confirm: string;
    display_name: string;
    promptpay_number: string | null;
  }) =>
    request<ApiUserResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  me: () => request<ApiUserResponse>("/auth/me"),
  updateProfile: (data: FormData | Partial<User>) =>
    request<ApiUserResponse>("/auth/profile", {
      method: "PUT",
      body: data instanceof FormData ? data : JSON.stringify(data),
    }),
  bills: () => request<{ bills: import("@/lib/types").Bill[] }>("/bills"),
  bill: (id: string) => request<BillDetails>(`/bills/${id}`),
  publicBill: (id: string) =>
    request<{ details: BillDetails; debts: DebtSummary; payments: Payment[] }>(
      `/bills/${id}/public`,
      {},
      { skipAuth: true },
    ),
  createBill: (data: {
    name: string;
    date: string;
    vat_pct: number;
    service_charge_pct: number;
  }) =>
    request<{ bill: import("@/lib/types").Bill }>("/bills", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  addMember: (billId: string, name?: string) =>
    request<{ member: import("@/lib/types").Member }>(`/bills/${billId}/members`, {
      method: "POST",
      body: JSON.stringify(name ? { name } : {}),
    }),
  renameMember: (billId: string, userId: string, name: string) =>
    request<{ member: import("@/lib/types").Member }>(`/bills/${billId}/members/${userId}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    }),
  removeMember: (billId: string, userId: string) =>
    request<{ removed: boolean; user_id: string }>(`/bills/${billId}/members/${userId}`, {
      method: "DELETE",
    }),
  updateBill: (
    id: string,
    data: Partial<{
      name: string;
      date: string;
      receipt_total: number;
      charges_included: boolean;
      vat_pct: number;
      service_charge_pct: number;
    }>,
  ) =>
    request<{ bill: import("@/lib/types").Bill }>(`/bills/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  markBillPaid: (billId: string) =>
    request<{ bill: import("@/lib/types").Bill }>(`/bills/${billId}/mark-paid`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
  deleteBill: (id: string) => request<{ message: string }>(`/bills/${id}`, { method: "DELETE" }),
  addItem: (billId: string, data: { name: string; quantity: number; unit_price: number } | { items: { name: string; quantity: number; unit_price: number }[] }) =>
    request<{ items: BillItem[] }>(`/bills/${billId}/items`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  finalizeBill: (
    billId: string,
    data: {
      name?: string;
      date?: string;
      receipt_total?: number;
      charges_included?: boolean;
      vat_pct?: number;
      service_charge_pct?: number;
      items: { name: string; quantity: number; unit_price: number }[];
    },
  ) =>
    request<{
      bill: import("@/lib/types").Bill;
      items: BillItem[];
    }>(`/bills/${billId}/finalize`, {
      method: "POST",
      body: JSON.stringify(data),
    }, { maxAttempts: 1 }),
  updateItem: (billId: string, itemId: string, data: Partial<BillItem>) =>
    request<{ item: BillItem }>(`/bills/${billId}/items/${itemId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  deleteItem: (billId: string, itemId: string) =>
    request<{ message: string }>(`/bills/${billId}/items/${itemId}`, { method: "DELETE" }),
  assign: (billId: string, itemId: string, userId: string, quantity?: number) =>
    request<{ message: string }>(`/bills/${billId}/items/${itemId}/assign`, {
      method: "POST",
      body: JSON.stringify(
        quantity !== undefined ? { user_id: userId, quantity } : { user_id: userId },
      ),
    }),
  setItemAssignments: (
    billId: string,
    itemId: string,
    assignments: { user_id: string; quantity: number }[],
  ) =>
    request<{ message: string }>(`/bills/${billId}/items/${itemId}/assignments`, {
      method: "PUT",
      body: JSON.stringify({ assignments }),
    }),
  unassign: (billId: string, itemId: string, userId: string) =>
    request<{ message: string }>(`/bills/${billId}/items/${itemId}/assign/${userId}`, {
      method: "DELETE",
    }),
  invite: (billId: string) =>
    request<{ invite_code: string; deep_link: string }>(`/bills/${billId}/invite`, {
      method: "POST",
    }),
  join: (code: string) =>
    request<{ bill_id: string }>(`/bills/join/${code}`, { method: "POST" }),
  joinBill: (billId: string) => request<BillDetails>(`/bills/${billId}/join`, { method: "POST" }),
  debts: (billId: string) => request<DebtSummary>(`/bills/${billId}/debts`),
  payer: (billId: string, paid_by: string) =>
    request<{ bill: import("@/lib/types").Bill }>(`/bills/${billId}/payer`, {
      method: "PATCH",
      body: JSON.stringify({ paid_by }),
    }),
  ocr: (billId: string, input: string | File) => {
    if (input instanceof File) {
      const form = new FormData();
      form.append("image", input);
      return request<{
        items: { name: string; quantity: number; unit_price: number }[];
        store_name: string | null;
        date: string | null;
        vat_pct: number | null;
        service_charge_pct: number | null;
        subtotal: number | null;
        total: number | null;
      }>(
        `/bills/${billId}/ocr`,
        { method: "POST", body: form },
        { timeoutMs: OCR_REQUEST_TIMEOUT_MS, maxAttempts: 1 },
      );
    }
    return request<{
      items: { name: string; quantity: number; unit_price: number }[];
      store_name: string | null;
      date: string | null;
      vat_pct: number | null;
      service_charge_pct: number | null;
      subtotal: number | null;
      total: number | null;
    }>(
      `/bills/${billId}/ocr`,
      { method: "POST", body: JSON.stringify({ raw_text: input }) },
      { timeoutMs: OCR_REQUEST_TIMEOUT_MS, maxAttempts: 1 },
    );
  },
  payments: (billId: string) => request<{ payments: Payment[] }>(`/payments?bill_id=${billId}`),
  payment: (paymentId: string) =>
    request<{ payment: Payment; qr_data: string | null }>(`/payments/${paymentId}`),
  createPayment: (data: {
    bill_id: string;
    from_user_id: string;
    to_user_id: string;
    amount: number;
  }) =>
    request<{ payment: Payment; qr_data: string | null; to_user: User; amount: number }>("/payments", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  confirmLocalPayment: (data: {
    bill_id: string;
    from_user_id: string;
    to_user_id: string;
  }) =>
    request<{ payment: Payment; bill_settled: boolean }>("/payments/local-confirm", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  confirmPayment: (paymentId: string) =>
    request<{ payment: Payment; bill_settled: boolean }>(`/payments/${paymentId}/confirm`, {
      method: "PUT",
      body: JSON.stringify({}),
    }),
  stats: () =>
    request<{
      total_paid: number;
      total_received: number;
      bills_count: number;
      bills_owned: number;
    }>("/users/me/stats"),
};

export function money(value: number) {
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" }).format(value);
}

export function shortDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", year: "numeric" }).format(
    new Date(value),
  );
}
