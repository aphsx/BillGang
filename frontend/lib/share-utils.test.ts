import { describe, expect, test } from "bun:test";
import { formatPromptPay, buildBillShareText } from "./share-utils";
import type { BillDetails, DebtSummary, Payment } from "./types";

describe("share-utils", () => {
  test("formats 10-digit phone PromptPay", () => {
    expect(formatPromptPay("0812345678")).toBe("081-234-5678");
  });

  test("formats 13-digit national ID PromptPay", () => {
    expect(formatPromptPay("1234567890123")).toBe("1-2345-67890-12-3");
  });

  test("returns original for empty or unknown length", () => {
    expect(formatPromptPay("")).toBe("");
    expect(formatPromptPay(null)).toBe("");
    expect(formatPromptPay("12345")).toBe("12345");
  });

  test("builds share text summary correctly", () => {
    const details = {
      bill: {
        id: "bill-1",
        name: "Shabu Shabu",
        created_by: "u1",
        paid_by: "u1",
      },
    } as unknown as BillDetails;

    const debts = {
      per_person: [
        {
          user_id: "u1",
          owed: 250,
          user: { display_name: "Alice" },
        },
        {
          user_id: "u2",
          owed: 250,
          user: { display_name: "Bob" },
        },
      ],
      transfers: [],
    } as unknown as DebtSummary;

    const payments = [
      {
        from_user_id: "u2",
        to_user_id: "u1",
        status: "confirmed",
      },
    ] as Payment[];

    const text = buildBillShareText({
      details,
      debts,
      payments,
      payerId: "u1",
      payerName: "Alice",
      payerPromptPay: "0812345678",
      billDate: "27/10/2026",
      total: 500,
    });

    expect(text).toContain("สรุปยอดบิล: Shabu Shabu");
    expect(text).toContain("ยอดรวม: ฿500.00");
    expect(text).toContain("- Alice: ฿250.00 (ผู้จ่าย)");
    expect(text).toContain("- Bob: ฿250.00 (ชำระแล้ว)");
    expect(text).toContain("โอนให้: Alice");
    expect(text).toContain("พร้อมเพย์: 081-234-5678");
  });
});
