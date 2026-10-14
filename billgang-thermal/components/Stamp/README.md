# Stamp

A rubber stamp that marks whether a person has paid: PAID in the `accent` second ink with a double border, PENDING in `ink` with a single border.

- Markup: `<img class="tp-stamp">` with `stamp-paid.png` (68×35) or `stamp-pending.png` (110×37), always with the status word as `alt` (“จ่ายแล้ว”, “รอจ่าย”).
- Show it at 1x at the end of a person row, or at 2x stamped across a receipt (absolutely positioned, overlapping the names a little). Never at a non-integer size, never rotated further (the tilt is drawn in).
- The row must still read without the stamp: the person's name and amount stay visible, and a stamp never covers an amount.
- Only these two statuses exist. Do not invent new stamps or recolour these ones.
