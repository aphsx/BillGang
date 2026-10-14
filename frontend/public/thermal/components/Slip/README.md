# Slip

A piece of receipt paper on the desk: the surface every block of content sits on.

- Markup: any block element with `tp-slip` (padding `space-8`) or `tp-slip tp-slip-sm` (padding `space-6`, phones and small cards). Add `tp-tear-top` and/or `tp-tear-bot` for the torn edges.
- The consumer provides the width (hero receipt 400px, standard 380–520px, long receipt up to 860px) and the content. Leave 8px of room above a `tp-tear-top` and below a `tp-tear-bot` for the teeth.
- A slip that hangs from the printer bar has `tp-tear-bot` only; a free slip on the desk has both edges.
- Inside a slip, text is `ink`, `ink-soft` (`tp-soft`) or `ink-faded` (`tp-faded`); `paper-shade` marks a pressed or selected area.
- Do not round the corners, add borders, stack slips inside slips, or swap the hard `shadow-slip` for a soft shadow.
