Billgang splits a group bill by what each person ate. Thermal Print is its identity: every surface is a thermal receipt lying on a table. Content is printed in one black ink on paper, with a blue second ink for the moments that matter: paid, the current step, the amount to transfer. The page itself is the desk. Build every screen as slips of paper placed on desk, and print onto them.

## Content fundamentals
Write Thai first, short and concrete, the way a friend explains a bill at the table: “ถ่ายรูปใบเสร็จ Billgang อ่านทุกบรรทัดให้”. Address the reader as คุณ; name people by first name (มิ้นท์, ต้น, แพร).
Receipt vocabulary is Latin capitals and stays English: TOTAL, ITEM 01, OWNER COPY, SCAN TO PAY, PAID, PENDING, RECEIPT No. 0042. Set it in receipt-title, label or meta, never in running Thai copy.
Money is exact and plain: ฿270, ฿1,200, ฿270.00 on a payment slip. Use tabular numbers (font-variant-numeric: tabular-nums) wherever amounts line up. Never round, never write “around”.
Never invent product facts. Unknown answers stay visible placeholders: “[คำตอบ: ราคา / แพ็กเกจ]”.
No emoji, no exclamation marks, no fake statistics or testimonials. Examples are labelled as examples (“ตัวอย่าง ฿1,200 ÷ 4”, “ภาพตัวอย่าง QR”).

## Colour
Two inks, one paper, one desk. Text on paper is ink, ink-soft or ink-faded. Text placed directly on the desk is on-desk, on-desk-soft or on-desk-faded. Never set ink tokens on desk or on-desk tokens on paper: the night theme separates them.
accent is the second ink. Spend it only on: the PAID stamp, ITEM and step labels, the main button's offset shadow, the progress fill, and second-ink effects inside the mascot clips. It prints on paper only; blue text on the desk uses accent-on-desk.
paper never changes between themes. In the night theme only the desk and desk text change, so every printed image (mascot, heads, stamps, icons, QR) keeps its contrast. Never put a printed image directly on the desk; give it a slip.
The main button on desk is button with on-button (ink on the paper desk, paper on the night desk); inside a slip it is always ink with on-ink.
rule draws dashed rules and dotted leaders. It is a mark, never text.
The printer bar uses slot, slot-edge, slot-gap and on-slot. Nothing else uses them.
No gradients, no glows, no colour tints. If something needs emphasis, print it in accent or invert it with an ink band and on-ink text.

## Type
Three families. display (DotGothic16) for Latin capitals and numbers only: slip titles (receipt-title), amounts (amount-xl, total). It has no Thai glyphs: never set Thai in it.
sans (IBM Plex Sans Thai) for every heading and paragraph: h1 once per page, h2 per section, h3 inside slips, body-lg for intros, body for running copy.
mono (IBM Plex Mono with Thai falling back to IBM Plex Sans Thai) for everything that is a receipt row: line-item, line-sub, label, meta.
Never letter-space Thai. Tracking belongs to Latin capitals only (receipt-title, label, meta, logo-word); a Thai label or inverse band is set at normal spacing.
Headings balance (text-wrap: balance); running copy stays under 34em wide.

## Print patterns: people are told apart by pattern, not colour
One-bit printing cannot carry hue, so each person in a bill gets a print pattern on their cap. Use the heads in Patterns in this order as people join: head-you.png (solid, always the viewer), head-mint.png (vertical stripes), head-ton.png (checker), head-prae.png (dots), head-new.png (horizontal stripes). Show a head at pixel-2x (32px) beside the person's name. Never recolour heads to tell people apart, and always print the name next to the head. A head alone is not an identifier.

## Stamps and status
Paid is the stamp-paid.png stamp (accent ink). Pending is stamp-pending.png (ink). Both are drawn tilted; never rotate or scale them by a non-integer.
A stamp always has the status word as its alt text, and the row it sits on still reads correctly without it. Stamps may overlap row text slightly, like a real rubber stamp, but never cover an amount.
The two states differ in ink colour and in border weight (double border for PAID, single for PENDING), not by hue alone.

## Pixel and dither rules
Every pixel image is drawn at 1x and shown at an integer scale with image-rendering: pixelated: stamps at 1x on rows and 2x as a feature, everything else at pixel-2x, pixel-3x or pixel-4x. Files named -4x are already at 4x: show them at their own size or exactly half. Never scale by 1.5, never rotate, never blur.
Shading inside images is a 4×4 Bayer ordered dither in ink. Effects (floating numbers, check badge, scan beam, notes) print as solid accent. A new image follows the same two-ink rule; see the Mascot section.
Pattern fills in layout use the dither tiles: dither-25.png for empty tracks, dither-accent-50.png for progress, dither-50.png for a printed shade.

## Layout
bundle.css implements every rule on this page as tp- classes (tp-slip, tp-line, tp-btn, tp-person, tp-printer, tp-sprite…). Build from them and the components before writing new CSS.
The page is desk with the desk.png speckle tile at 96px (paper theme only). Content sits on slips: paper, radius-none, shadow-slip, and a torn edge (tear-edge.png, 16×8px repeat) on the top or bottom where the paper was torn off the roll.
Rows inside a slip are separated by line-rule dashed rule lines. Item and amount are joined by a dotted leader. Inverse ink bands (“แยกตามที่กินจริง”) mark a change of section inside one slip.
Slip widths: the hero receipt 400px, standard slips 380–520px, a long receipt up to 860px. Pad slips space-8 (desktop) or space-6 (phone). Sections are space-30 apart. Everything wraps to one column at phone width.
The top navigation is the printer (PrinterBar). The hero receipt hangs directly under its slot, as if it were just printed.
The call to action is a coupon: a line-cut dashed border on a slip, with the scissors line above it.

## Motion
Motion is printed frames, never easing. Mascot clips step at frame-ms (70ms) with steps(); loops last a multiple of beat-ms. The printer LED blinks between accent and accent-bright every led-ms.
Nothing slides, fades or bounces on scroll. Pages are complete at rest.
Under prefers-reduced-motion: reduce, every clip and the LED stop on their first frame.

## Iconography
Icons are the 16px one-bit set in Icons (receipt, invite, check, QR, coin, scissors), shown at pixel-2x. They are printed: ink with paper inside; the invite plus and the checklist ticks print in accent.
No icon fonts, no outline icon libraries, no emoji. A new icon is drawn on the 16px grid with the same 1px ink outline.

## Logo
Use lockup-4x.png on paper and desk, lockup-inverse-4x.png on slot or ink. Use the stacked lockups where width is tight, mark.png (or mark-tile.png on dark) alone at 32px or larger for avatars and favicons, and app-icon.png for the app icon.
Clear space around the lockup is one mark width divided by four (16px at the master size). The wordmark is the pixel lettering in the image: never retype it in a font, except logo-word in a slip header.
wordmark-dots-4x.png is a print-texture variant for large display only (coupons, posters). Do not use it below its master size.
Never recolour, outline, rotate or stretch the logo.

## Accessibility
Every text token's note gives its contrast on the ground it is for. All pairs meet 4.5:1 in both themes; rule meets 3:1 on paper and paper-shade.
Focus is focus-ring on every control: a 2px paper gap, then a solid 3px accent ring. On every ground one of the two holds 3:1 (the accent ring on desk and paper, the paper gap on slot), so focus reads in the printer bar too.
People are identified by name plus pattern, statuses by word plus stamp, so nothing relies on colour alone.
Tap targets are at least 44px tall.

## Mascot
The Billgang penguin in Thermal Print is the same character as the colour rig (v2.1), printed: its body is ordered-dithered into ink, its effects print in accent, and paper areas stay transparent so the slip shows through. Always place it on a slip, never directly on the desk.

### Clips
Each clip is one horizontal strip of 96×96 frames in Mascot. Show it at pixel-2x (192px) in running layout and pixel-3x (288px) for a feature moment, stepping at frame-ms.

| File | Frames | Length | Use it for |
|---|---|---|---|
| `clip-idle.png` | 64 | 4.48s | Home, waiting for the user |
| `clip-idle-wave.png` | 48 | 3.36s | Invite friends, onboarding |
| `clip-idle-think.png` | 48 | 3.36s | Empty bill, waiting for items |
| `clip-idle-sleepy.png` | 64 | 4.48s | Nobody has touched the app for a while |
| `clip-idle-groove.png` | 32 | 2.24s | Coupon and celebratory moments |
| `clip-scanning-items.png` | 48 | 3.36s | OCR reading a receipt |
| `clip-adding-up.png` | 48 | 3.36s | Short calculation |
| `clip-calculating.png` | 48 | 3.36s | Long calculation |
| `clip-result-ready.png` | 32 | 2.24s one-shot | The moment the split finishes, then hand over to the loop |
| `clip-result-ready-loop.png` | 32 | 2.24s | The split is done (held state) |
| `clip-presenting-result.png` | 48 | 3.36s | Hero, summary and share screens |

`still-idle.png` is frame 0 of the idle clip: use it where motion is off. `model-sheet.png` is the reference sheet for the printed penguin: poses with guides, expressions, the dither rules and every clip's key pose.

### Showing a clip
```css
.tp-sprite { --s: 2; width: calc(96px * var(--s)); height: calc(96px * var(--s));
  background-repeat: no-repeat; background-size: auto 100%; image-rendering: pixelated; }
.tp-clip-idle { background-image: url(<clip-idle.png>); animation: tp-pg64 4.48s steps(64) infinite; }
@keyframes tp-pg64 { from { background-position: 0 0 } to { background-position: calc(-6144px * var(--s)) 0 } }
```
A loop runs `steps(N)` to minus N frames; a one-shot runs `steps(N, jump-none)` to minus N−1 frames with `forwards`, so it stops on its last frame. `result-ready` is the one-shot: on `animationend`, swap to `result-ready-loop`. `bundle.css` ships the classes for every clip (`tp-clip-<name>`).

### Rules
New poses come from the rig, then go through the same two-ink dither (Bayer 4×4, ink below a luminance of about 62, paper above about 226). Never draw a printed pose by hand or trace the colour sprite.
The dither is anchored to absolute pixel position, so frames never shimmer. Keep that when adding clips.
Never recolour the mascot, never mix it with the colour version on one page, and never show it smaller than pixel-2x.

---

# Billgang Thermal Print: Design Spec (Complete Reference)

> This file locks the **Thermal Print** identity of Billgang (v1) so every future screen, asset and
> mascot clip comes out in the same style. Every value here is taken from the design system's
> `tokens.json`, `bundle.css` and the kit source code. Nothing is estimated.

**Files that go with this one**

| File | What it is for |
|---|---|
| `design-thermal.md` (this file) | The rules and specs of the Thermal Print style |
| Design System artifact **Billgang Thermal Print** | Live tokens, `bundle.css`, 11 components with previews, 41 assets: https://claude.ai/artifact/99RwP2pzcfWReaFuYM729M |
| `thermal-kit-source.zip` | The Python that generates every Thermal asset (**source of truth for images**) |
| `penguin-design/design.md` + `penguin-rig-source.zip` | The penguin character and its rig. Thermal clips are made *from* the colour clips |

> **Top rule:** if this file disagrees with the code (`tokens.json`, `bundle.css`, the kit scripts),
> **the code wins**. When you change the style, change the code and this file together.

---

## 0. How to use this file when prompting

Attach this file (plus the kit zip for asset work, plus the penguin files for mascot work) and use
one of these templates. Section 16 has filled-in examples.

**A. A new screen or page**

```text
Design a new Billgang screen in the Thermal Print style from the attached design-thermal.md.
Use the Billgang Thermal Print design system: its tokens, bundle.css classes (tp-*) and components.
Do not add colours, fonts, radii or shadows that are not tokens.

Screen:          <e.g. Bill room, owner view>
User's goal:     <e.g. see who has paid and nudge the rest>
Content:         <real copy in Thai, the real amounts, or [placeholder: ...]>
Slips on screen: <e.g. OWNER COPY slip with PersonRows + Progress; one main tp-btn>
Mascot clip:     <clip name from section 9, or none>
Theme check:     render both paper and night
Deliver:         <Design artifact / HTML page / component update>
```

**B. A new pixel asset (icon, stamp, pattern, tile)**

```text
Make a new Thermal Print asset per design-thermal.md section 8 and 14.
Draw it in thermal-kit-source.zip (add it to the right script), 1-bit ink + optional accent,
on the 16px grid with a 1px ink outline (icons), paper inside, transparent outside.

Asset:      <e.g. icon-bell, 16x16, for "nudge friends who haven't paid">
Ink use:    <which part, if any, prints in accent, and why>
Group:      <Icons | Stamps | Patterns | Print | Logos>
Deliver:    the PNG at 1x, the script change, a 4x preview, and the usage note for assets/<Group>/README.md
```

**C. A new mascot clip in print**

```text
Make a new Thermal mascot clip per design-thermal.md section 9.
First make the colour clip with the penguin rig (penguin-design/design.md), then convert it with
thermal() from thermal_kit.py. Never draw or retouch the printed frames by hand.

Clip name:   <kebab-case>
App moment:  <screen/state from section 9.2>
Loop/one-shot, length, key poses: <as in penguin design.md template>
Deliver:     colour strip + th-<name>-strip.png + tp-clip-<name> CSS + a row in the clip table
```

---

## 1. The idea

Billgang splits a group bill by what each person actually ate. Thermal Print turns every surface
into a **thermal receipt lying on a table**:

| Metaphor | In the UI |
|---|---|
| The table | The page ground: `desk` (with a speckle tile in the paper theme) |
| A receipt slip | Every content block: `paper`, square corners, a hard offset shadow, torn edges |
| Thermal ink | All text and marks on paper: one near-black `ink` |
| The second ink | `accent` blue, spent only on the moments that matter: paid, the current step, the amount to transfer |
| The receipt printer | The top navigation bar; the hero receipt hangs out of its paper slot |
| A rubber stamp | Payment status: PAID / PENDING |
| A coupon you cut out | The call to action |
| Print patterns | How people are told apart (1-bit printing cannot carry hue) |

Two inks, one paper, one desk. If something is not one of those, it does not belong.

---

## 2. Colour

Two themes. **Paper never changes between themes**: only the desk, desk text and printer change, so
every printed image keeps its contrast.

| Token | Paper desk | Night desk | Use |
|---|---|---|---|
| `desk` | `#DEDBD3` | `#1B1A18` | Page ground |
| `desk-speck` | `#CFCBC1` | `#262420` | Speckle dots in the desk tile. Never text |
| `on-desk` | `#23211E` | `#EDEAE2` | Headings / strong text directly on desk |
| `on-desk-soft` | `#4A463F` | `#B9B4AA` | Body copy on desk |
| `on-desk-faded` | `#5C574F` | `#96918A` | Eyebrows, meta lines on desk |
| `accent-on-desk` | `#1C4AA8` | `#7FB0FF` | Blue text directly on desk (links) |
| `paper` | `#FBFAF6` | same | Every slip, receipt, coupon |
| `paper-shade` | `#EFECE4` | same | Pressed / selected area on a slip |
| `ink` | `#23211E` | same | All text and marks on paper; main button inside a slip; inverse band |
| `ink-soft` | `#4A463F` | same | Body copy on paper |
| `ink-faded` | `#5C574F` | same | Meta, sub-lines, captions on paper |
| `rule` | `#8C867B` | same | Dashed rules and dotted leaders. A mark, never text |
| `accent` | `#2D6BDC` | same | The second ink, on paper only |
| `accent-bright` | `#7FB0FF` | same | LED lit frame; nav-link hover on slot. Never text on paper |
| `on-accent` | `#FBFAF6` | same | Text on an accent fill |
| `on-ink` | → `paper` | same | Text on an ink fill |
| `button` | → `ink` | → `paper` | Main button fill on desk |
| `on-button` | → `paper` | → `ink` | Main button label on desk |
| `slot` | `#2A2825` | `#33302C` | The printer bar |
| `slot-edge` | `#3A3733` | `#403C37` | Printer bar bottom bevel |
| `slot-gap` | `#121110` | `#0C0B0A` | Paper exit slot under the bar |
| `on-slot` | `#E9E6DE` | same | Nav links on slot |
| `focus` | → `accent` | same | Keyboard focus, always drawn as `focus-ring` |

---

## 3. Type

| Family token | Stack | Use |
|---|---|---|
| `display` | DotGothic16 → IBM Plex Mono | Latin capitals and numbers only: slip titles, amounts. **No Thai glyphs** |
| `sans` | IBM Plex Sans Thai → IBM Plex Sans | Every heading and paragraph |
| `mono` | IBM Plex Mono → IBM Plex Sans Thai | Everything that is a receipt row |

All three load from Google Fonts (`DotGothic16`, `IBM Plex Mono` 400/600, `IBM Plex Sans Thai` 400/500/700).

| Style | Family | Size / line-height / weight | Tracking | Sample · use |
|---|---|---|---|---|
| `receipt-title` | display | 24 / 1 / 400 | .22em | HOW IT WORKS · slip titles |
| `amount-xl` | display | 46 / 1 / 400 | | ฿270.00 · the one amount a slip is about |
| `total` | display | 22 / 1.2 / 400 | | TOTAL ฿1,200 |
| `logo-word` | display | 26 / 1 / 400 | .2em | BILLGANG as live text in a slip header only |
| `h1` | sans | 66 / 1.1 / 700 | −.01em | ใบเสร็จใบเดียว แยกบิลให้ทุกคน · once per page |
| `h2` | sans | 44 / 1.2 / 700 | | คนกินน้อย ไม่ต้องจ่ายแทนคนกินเยอะ |
| `h3` | sans | 24 / 1.3 / 700 | | สแกนใบเสร็จ · headings inside slips |
| `body-lg` | sans | 19 / 1.65 / 400 | | Hero and section intros |
| `body` | sans | 17 / 1.65 / 400 | | Running copy |
| `line-item` | mono | 14 / 1.5 / 400 | | หมูสามชั้น x2 ........ 240 |
| `line-sub` | mono | 12 / 1.5 / 400 | | คุณ, ต้น · who ate it |
| `label` | mono | 13 / 1.5 / 600 | .14em | ITEM 01 (in accent) |
| `meta` | mono | 14 / 1.5 / 400 | .12em | RECEIPT No. 0042 · TABLE 04 · 21:42 |

---

## 4. Spacing, shape, depth, lines

| Family | Tokens |
|---|---|
| spacing | `space-1` 4 · `space-2` 8 · `space-3` 12 · `space-4` 16 · `space-6` 24 · `space-8` 32 · `space-12` 48 · `space-16` 64 · `space-30` 120 (px) |
| radius | `radius-none` 0: **everything is cut square** |
| shadow | `shadow-slip` `8px 10px 0 rgba(35,33,30,.16)` (night `rgba(0,0,0,.45)`), applied as `filter: drop-shadow()` so torn edges cast it · `shadow-btn` `6px 6px 0 #2D6BDC` · `shadow-btn-sm` `4px 4px 0 #2D6BDC` · `focus-ring` `0 0 0 2px #FBFAF6, 0 0 0 5px #2D6BDC` |
| line | `line-rule` 2px (dashed rules, dotted leaders) · `line-cut` 3px (coupon cut line) · `line-slot` 6px (slot gap, bevel) |
| pixel | `pixel-2x` 2 · `pixel-3x` 3 · `pixel-4x` 4 |
| frame | `frame-ms` 70ms · `beat-ms` 560ms (8 frames) · `led-ms` 1400ms |

---

## 5. Components Summary (bundle.css, prefix `tp-`)

All 11 design system components implemented in `billgang-thermal/components/`:
1. **Cover**: Header skeleton 960×288 with paper exit slot and status LED.
2. **Button**: `tp-btn`, `tp-btn-paper`, keyboard focus ring, links.
3. **Coupon**: Cut line with scissors, dashed border, promo call-to-action.
4. **LineItem**: Receipt rows with dotted leader, `tp-sub`, TOTAL, and inverse band.
5. **PaySlip**: PromptPay payment slip, payee details, `amount-xl`, and crisp QR.
6. **Mascot**: 11 printed penguin animation clips in photo slips.
7. **PersonRow**: User avatars with pattern caps, amount, and PAID/PENDING stamps.
8. **PrinterBar**: Top navigation with printer styling, slot gap, and hero receipt anchor.
9. **Progress**: Bill collection progress bar using 4×4 Bayer dither textures.
10. **Slip**: Paper surface base with top and bottom torn roll edges.
11. **Stamp**: Rubber stamps for PAID (+8° accent) and PENDING (−6° ink).
