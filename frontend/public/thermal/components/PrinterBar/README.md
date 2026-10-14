# PrinterBar

The top navigation, drawn as a receipt printer: a dark bar with a paper exit slot under it, and the page's hero receipt hanging out of the slot.

- Markup: `<header class="tp-printer">` holding `<nav class="tp-printer-in">` (the logo link `tp-brand`, then `tp-nav` with links, one `tp-btn tp-btn-paper` and the `tp-led`), followed by `<div class="tp-slot-gap">`.
- The logo is `lockup-inverse-4x.png` at exactly half size (150×36). Links are `on-slot` mono text with an `accent-bright` hover. The LED blinks between `accent` and `accent-bright` every `led-ms`; it is decorative (`aria-hidden`).
- Place the hero slip (`tp-slip tp-tear-bot`, no top tear) directly under the slot gap, with no margin, so it reads as just printed.
- `slot`, `slot-edge`, `slot-gap` and `on-slot` belong to this bar only. Use one printer per page; it wraps onto two lines at phone width.
