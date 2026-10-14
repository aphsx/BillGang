# PersonRow

One person in a bill: their print-pattern head, their name and amount, and their status at the end of the row.

- Markup: `tp-person` (44px minimum height) holding `<img class="tp-head">` (32px, the head at 2x), `<span class="tp-name">name · amount</span>`, then a `tp-stamp` or a short `ink-faded` note.
- The consumer provides the person's head, which follows join order: you (`head-you.png`, solid) first, then `head-mint`, `head-ton`, `head-prae`, `head-new`. The viewer is always the solid head and is called “คุณ”.
- Heads are decorative (`alt=""`) because the name sits beside them. Never show a head without the name, and never tell people apart by colour.
- A person who has not picked any items yet shows a note (“ยังไม่ติ๊กเมนู”) instead of a stamp. The owner's own row closes the list in `ink-faded`.
