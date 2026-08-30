export type User = {
  id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  promptpay_number: string | null;
  created_at?: string;
};

export type Bill = {
  id: string;
  name: string;
  date: string;
  created_by: string;
  paid_by: string | null;
  status: string;
  receipt_image_url?: string | null;
  receipt_total?: number | null;
  charges_included: boolean;
  service_charge_pct: number;
  vat_pct: number;
  invite_code?: string | null;
  created_at?: string;
  member_count?: number;
};

export type BillItem = {
  id: string;
  bill_id: string;
  name: string;
  quantity: number;
  unit_price: number;
  created_at?: string;
  item_assigns?: { id?: string; user_id: string; assigned_quantity?: number | null }[];
};

export type Member = {
  bill_id: string;
  user_id: string;
  role: string;
  joined_at?: string;
  user: User;
};

export type BillDetails = {
  bill: Bill;
  items: BillItem[];
  members: Member[];
  assigns: {
    id?: string;
    bill_item_id?: string;
    item_id?: string;
    user_id: string;
    assigned_quantity?: number | null;
  }[];
};

export type Transfer = {
  from_user_id: string;
  to_user_id: string;
  amount: number;
  from_user?: User | null;
  to_user?: User | null;
};

export type DebtPerson = {
  user_id: string;
  user: User;
  subtotal: number;
  owed: number;
  balance: number;
  item_ids?: string[];
};

export type DebtSummary = {
  per_person: DebtPerson[];
  transfers: Transfer[];
  bill: Bill;
};

export type Payment = {
  id: string;
  bill_id: string;
  from_user_id: string;
  to_user_id: string;
  amount: number;
  status: "pending" | "confirmed" | string;
  slip_url?: string | null;
  created_at?: string;
  from_user?: User;
  to_user?: User;
};

export type ApiUserResponse = { token: string; user: User };
export type ApiError = { message?: string };
