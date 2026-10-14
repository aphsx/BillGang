# Button

The ink button is the one main action on a screen; the paper button is the small action on the printer bar; links do everything else.

- `tp-btn`: a solid block with the `shadow-btn` accent block behind it, 52px tall. On desk it is `button` / `on-button` (ink in the paper theme, paper in the night theme); inside a slip it is always `ink` / `on-ink`. Use it for the single main action of a section (download, pay, create a bill).
- `tp-btn tp-btn-paper`: a `paper` block with `ink` text and `shadow-btn-sm`, 44px tall. Use it on `slot` (the printer bar) or on `ink`.
- `tp-link`: bold, underlined text in the colour around it; hover turns it `accent` on paper and `accent-on-desk` on desk.
- States: hover lifts the button 2px; pressed lands it on its shadow; keyboard focus adds `focus-ring` (`.is-focus` shows it in documentation). All are hard steps, never transitions.
- Labels are short Thai verbs (“ดาวน์โหลดแอป”, “กดจ่าย ฿270”). No icons inside buttons, no rounded corners, no second accent button beside the first.
