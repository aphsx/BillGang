import { describe, expect, test } from "bun:test";
import {
  allItemsAssigned,
  assignedQuantity,
  billLineTotals,
  computeOwedAndBalances,
  computePersonSubtotals,
  itemAllocation,
  personAssignedDetails,
  round2,
  splitEqually,
  taxMultiplier,
} from "./billmath";

describe("frontend billmath", () => {
  test("rounds numbers to 2 decimal places", () => {
    expect(round2(10.555)).toBe(10.56);
    expect(round2(10.554)).toBe(10.55);
  });

  test("applies service then VAT", () => {
    expect(taxMultiplier(7, 10)).toBeCloseTo(1.177, 6);
    expect(billLineTotals(1000, 7, 10)).toEqual({
      subtotal: 1000,
      service: 100,
      vat: 77,
      total: 1177,
    });
  });

  test("does not add VAT when receipt prices already include charges", () => {
    expect(billLineTotals(685, 7, 0, { receiptTotal: 685, chargesIncluded: true })).toEqual({
      subtotal: 685,
      service: 0,
      vat: 44.81,
      total: 685,
    });
  });

  test("uses printed receipt total when it differs from formula", () => {
    expect(billLineTotals(100, 7, 10, { receiptTotal: 115 })).toEqual({
      subtotal: 100,
      service: 8.47,
      vat: 6.53,
      total: 115,
    });
  });

  test("splits shared items equally and ignores unassigned items", () => {
    const subtotal = computePersonSubtotals(["a", "b", "c"], [
      { unit_price: 100, quantity: 1, assignees: ["a"] },
      { unit_price: 200, quantity: 1, assignees: ["b"] },
      { unit_price: 80, quantity: 2, assignees: ["a", "b"] },
      { unit_price: 90, quantity: 1, assignees: ["a", "b", "c"] },
      { unit_price: 50, quantity: 1, assignees: [] },
    ]);
    expect(subtotal).toEqual({ a: 210, b: 310, c: 30 });
  });

  test("calculates explicit unit assignments", () => {
    const subtotal = computePersonSubtotals(["a", "b", "c"], [
      {
        unit_price: 100,
        quantity: 5,
        assignees: [
          { user_id: "a", assigned_quantity: 3 },
          { user_id: "b", assigned_quantity: 1 },
          { user_id: "c", assigned_quantity: 1 },
        ],
      },
    ]);
    expect(subtotal).toEqual({ a: 300, b: 100, c: 100 });
  });

  test("computes person-by-person debts and balances", () => {
    const subtotal = { a: 210, b: 310, c: 30 };
    const { owed, balances, totalOwed } = computeOwedAndBalances(subtotal, 7, 10, "a");
    expect(owed.a).toBeCloseTo(247.17, 2);
    expect(owed.b).toBeCloseTo(364.87, 2);
    expect(owed.c).toBeCloseTo(35.31, 2);
    expect(totalOwed).toBeCloseTo(647.35, 2);
    expect(balances.b).toBeCloseTo(-364.87, 2);
    expect(balances.a).toBeCloseTo(400.18, 2);
  });

  test("splits negative discount coupon properly", () => {
    const subtotal = computePersonSubtotals(["a", "b"], [
      { unit_price: 200, quantity: 1, assignees: ["a"] },
      { unit_price: 200, quantity: 1, assignees: ["b"] },
      { unit_price: -40, quantity: 1, assignees: ["a"] },
    ]);
    expect(subtotal).toEqual({ a: 160, b: 200 });
  });

  test("splitEqually distributes quantities with remainder to first elements", () => {
    expect(splitEqually(5, ["a", "b"])).toEqual({ a: 3, b: 2 });
    expect(splitEqually(6, ["a", "b", "c"])).toEqual({ a: 2, b: 2, c: 2 });
    expect(splitEqually(0, ["a"])).toEqual({ a: 0 });
  });

  test("itemAllocation handles both explicit quantities and equal split", () => {
    const itemExplicit = {
      quantity: 5,
      unit_price: 50,
      item_assigns: [
        { user_id: "u1", assigned_quantity: 3 },
        { user_id: "u2", assigned_quantity: 2 },
      ],
    };
    expect(itemAllocation(itemExplicit, ["u1", "u2", "u3"])).toEqual({
      u1: 3,
      u2: 2,
      u3: 0,
    });

    const itemEqual = {
      quantity: 4,
      unit_price: 50,
      item_assigns: [{ user_id: "u1" }, { user_id: "u2" }],
    };
    expect(itemAllocation(itemEqual, ["u1", "u2"])).toEqual({
      u1: 2,
      u2: 2,
    });
  });

  test("assignedQuantity and allItemsAssigned verify completion", () => {
    const item1 = {
      quantity: 2,
      item_assigns: [{ assigned_quantity: 1 }, { assigned_quantity: 1 }],
    };
    const item2 = {
      quantity: 3,
      item_assigns: [{ assigned_quantity: 2 }],
    };

    expect(assignedQuantity(item1)).toBe(2);
    expect(assignedQuantity(item2)).toBe(2);

    expect(allItemsAssigned({ items: [item1, item2] })).toBe(false);
    expect(allItemsAssigned({ items: [item1] })).toBe(true);
  });

  test("personAssignedDetails returns items and prices for a person", () => {
    const details = {
      items: [
        {
          id: "item-1",
          name: "Pad Thai",
          quantity: 2,
          unit_price: 80,
          item_assigns: [
            { user_id: "user-1", assigned_quantity: 1 },
            { user_id: "user-2", assigned_quantity: 1 },
          ],
        },
        {
          id: "item-2",
          name: "Iced Tea",
          quantity: 1,
          unit_price: 35,
          item_assigns: [{ user_id: "user-2", assigned_quantity: 1 }],
        },
      ],
    };

    const user1Items = personAssignedDetails(details, "user-1");
    expect(user1Items).toHaveLength(1);
    expect(user1Items[0]).toEqual({
      id: "item-1",
      name: "Pad Thai",
      quantity: 1,
      price: 80,
    });

    const user2Items = personAssignedDetails(details, "user-2");
    expect(user2Items).toHaveLength(2);
    expect(user2Items[0].price).toBe(80);
    expect(user2Items[1].price).toBe(35);
  });
});
