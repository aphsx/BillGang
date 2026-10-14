# LineItem

One row of a receipt: an item on the left, its amount on the right, printed in `line-item`.

- Wrap rows in `tp-receipt` (mono, 14px, 6px gap). Each row is `tp-line` with two children: the item and the amount. The last child gets tabular numbers.
- Who ate an item goes on a `tp-sub` line directly under its row (`line-sub`, `ink-faded`, indented two characters).
- Use a dotted leader (`<span class="tp-lead"></span>` between the two children) when a row stands alone or names a person; leave it out in dense item lists.
- Separate groups with `<hr class="tp-dash">`. The TOTAL row is `tp-line total` (the `total` type style). A section change inside one slip is a `tp-band` in ink with `on-ink` text.
- Amounts are exact and plain (`240`, `฿1,200`). Never round, never write “around”, never colour an amount; the PAID stamp carries status, not the number.
