# Billgang Thermal Print: Design Spec

> This file locks the **Thermal Print** identity of Billgang (v1.1) so every future screen, asset and
> mascot clip comes out in the same style. Every value here is taken from the design system's
> `tokens.json`, `bundle.css` and the kit source code. Nothing is estimated.

**Files that go with this one**

| File | What it is for |
|---|---|
| `design-thermal.md` (this file) | The rules and specs of the Thermal Print style |
| Design System artifact **Billgang Thermal Print** | Live tokens, `bundle.css`, 10 components with previews, 43 assets: https://claude.ai/artifact/99RwP2pzcfWReaFuYM729M |
| `thermal-model-sheet.png` | Visual anchor: poses with guides, expressions, how printing works, people, inks, scale, every clip's key pose |
| `billgang-thermal-v1.1.zip` | The animation pack: strips, sprite sheet + json, APNG, GIF, frame sheets, demo page |
| `thermal-kit-source.zip` | The Python that generates every Thermal asset, the model sheet and the pack (**source of truth for images**) |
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
Deliver:     colour strip + th-<name>-strip.png + tp-clip-<name> CSS + a row in thermal_clips.py
             (with its key frame), then re-run thermal_export.py and thermal_model_sheet.py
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

**Rules**
- Text on paper uses `ink*` tokens; text on desk uses `on-desk*` tokens. Never cross them: the night theme splits them apart.
- `accent` is spent only on: the PAID stamp, ITEM/step labels, the main button's offset shadow, the progress fill, second-ink effects inside mascot clips, the invite plus and checklist ticks in icons.
- A printed image (mascot, head, stamp, icon, QR) never sits directly on the desk. Give it a slip.
- No gradients, glows, tints or transparency effects. Emphasis = print it in `accent`, or invert it (an `ink` band with `on-ink` text).
- `slot*` / `on-slot` belong to the printer bar only.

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

**Rules**
- **Never letter-space Thai.** Tracking is for Latin capitals only. A Thai label or band is set at normal spacing.
- On a landing page, `h1`/`h2` may scale down fluidly on phones (`clamp(42px, 5vw, 66px)`, `clamp(30px, 3.4vw, 44px)`), never up.
- Headings use `text-wrap: balance`; running copy stays under 34em.
- Amounts use tabular numbers wherever they line up.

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

No soft shadows, no blur, no rounded corners, no borders around slips.

---

## 5. Surfaces and layout

- **Desk:** the page. Paper theme: `desk.png` tile at 96px (3x). Night theme: plain `desk`.
- **Slip:** `paper`, `radius-none`, `shadow-slip`. Padding `space-8` desktop, `space-6` phone. Widths: hero receipt 400px, standard 380–520px, long receipt ≤860px.
- **Torn edge:** `tear-edge.png` (4×2) repeated at 16×8px on the top and/or bottom edge; the bottom one is flipped (`scaleY(-1)`). A slip hanging from the printer has a bottom tear only.
- **Inside a slip:** rows separated by `line-rule` dashed `rule` lines; item and amount joined by a dotted leader; an inverse `ink` band marks a new section (“แยกตามที่กินจริง”).
- **Printer bar:** the top nav, max content width 1200px, padding `14px 24px 20px`, a `line-slot` bevel inside the bottom, then the 6px `slot-gap`. The hero receipt hangs directly under the gap.
- **Coupon CTA:** a slip with a scissors + `line-cut` dashed line, then a `line-cut` dashed border box. One per page, near the end.
- **Footer:** `*** END OF RECEIPT ***` in mono, letter-spaced (it is Latin).
- Sections are `space-30` apart. Everything wraps to one column at phone width with a 24px gutter; no horizontal scroll.

---

## 6. Components (bundle.css, prefix `tp-`)

| Component | Markup | Use it for |
|---|---|---|
| Slip | `tp-slip` (+ `tp-slip-sm`, `tp-tear-top`, `tp-tear-bot`) | Every content block |
| LineItem | `tp-receipt` › `tp-line` (item, amount) · `tp-lead` · `tp-sub` · `tp-dash` · `tp-line total` · `tp-band` | Receipt rows, TOTAL, section bands |
| PaySlip | `tp-slip tp-receipt`: title, payee row, `amount-xl`, QR 6x, caption, barcode | The PromptPay screen |
| Coupon | `tp-slip tp-coupon` › `tp-cutline` + `tp-coupon-body` | The page's CTA |
| Button | `tp-btn` (main) · `tp-btn tp-btn-paper` (on slot/ink) · `tp-link` | Actions |
| Stamp | `img.tp-stamp` | PAID / PENDING |
| PersonRow | `tp-person` › `img.tp-head` + `.tp-name` + stamp/note | One person in a bill |
| Progress | `tp-progress[role=progressbar]` › `span[style=width]` | Money collected |
| PrinterBar | `header.tp-printer` › `nav.tp-printer-in` (`tp-brand`, `tp-nav`, `tp-led`) + `tp-slot-gap` | Top navigation |
| Mascot | `tp-sprite tp-clip-<name>` (+ `tp-s3`), in a slip or `tp-photo` | Printed mascot clips |

Helpers: `tp-desk`, `tp-pad`, `tp-flow`, `tp-row`, `tp-mono`, `tp-display`, `tp-num`, `tp-soft`, `tp-faded`,
`tp-accent`, `tp-center`, `tp-px`. Type styles are plain classes named after the style (`.h2`, `.label`, `.total`…).

**Button behaviour:** hover lifts 2px (`translate(-2px,-2px)`); pressed lands on its shadow
(`translate(6px,6px)`, shadow off; 4px for the paper button); focus adds `focus-ring`. Hard steps, no transitions.
One main `tp-btn` per section. Labels are short Thai verbs. No icons inside buttons.

---

## 7. People and status

**People = print pattern + name.** Heads are 16×16, shown at 32px beside the name, in join order:

| Order | File | Cap pattern | Pattern rule (x, y in the 16×16 head) |
|---|---|---|---|
| 1 (always the viewer, “คุณ”) | `head-you.png` | solid | always ink |
| 2 | `head-mint.png` | vertical stripes | `x % 2 == 0` |
| 3 | `head-ton.png` | checker | `(x + y) % 2 == 0` |
| 4 | `head-prae.png` | dots | `x % 2 == 0 and y % 2 == 0` |
| 5+ | `head-new.png` | horizontal stripes | `y % 2 == 0` |

Never recolour heads, never show a head without the name (heads are `alt=""`).
More than 5 people: reuse patterns in the same order; the name tells them apart.

**Status = word + stamp.**

| Stamp | Size | Ink | Border | Tilt | alt |
|---|---|---|---|---|---|
| `stamp-paid.png` | 68×35 | `accent` | double | +8° (drawn in) | จ่ายแล้ว |
| `stamp-pending.png` | 110×37 | `ink` | single | −6° (drawn in) | รอจ่าย |

1x at the end of a person row; 2x stamped across a receipt, overlapping names a little, **never an amount**.
A person who has not picked items yet shows a note (“ยังไม่ติ๊กเมนู”) instead of a stamp.

---

## 8. Pixel and print rules

- Every pixel image is drawn at **1x** and shown at an **integer scale** with `image-rendering: pixelated`: stamps 1x/2x, heads and icons 2x (32px), mascot 2x (192px) or 3x (288px). Files named `-4x` are 4x masters: show at their size or exactly half. Never 1.5x, never rotate, never blur.
- **Two inks only:** `ink #23211E` and `accent #2D6BDC`. Paper areas inside a shape are opaque `paper #FBFAF6`; outside the shape is transparent.
- **Shading = ordered dither**, never grey. The converter (`thermal()` in `thermal_kit.py`):

  ```text
  L      = 0.299 R + 0.587 G + 0.114 B           (per pixel of the colour frame)
  t      = clamp((L − 62) / (226 − 62), 0, 1)     (darker than 62 = solid ink, lighter than 226 = paper)
  Bayer4 = ([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]] + 0.5) / 16
  ink    = opaque  and not FX and t < Bayer4[y % 4][x % 4]
  ink   |= semi-transparent (soft shadows) and Bayer4[y % 4][x % 4] < 0.22
  accent = FX colour and L < 215 and alpha > 90
  ```

  FX colours (print as solid `accent`): `6FA6FF E3EEFF 3F7FE6 7FB0FF B0D0FF 8AB8FF 2FBF71 1E8E52 7BE0A6 4FE3F0 B8F6FF 9FD3FF F27BA0 FFC2D6 F2557A FFB3C6`.
  A new FX colour in the rig must be added to this list, or it will be dithered into ink.
- The dither is **anchored to absolute pixel position** and frames are 96px wide (a multiple of 4), so every frame shares the same grid: no shimmer between frames. Never offset or crop frames by a non-multiple of 4.
- Icons use the same converter with `lo=40, hi=235`, then every pixel inside the outline that came out empty is filled with `paper`.
- Layout pattern fills use the 4×4 dither tiles at 8px: `dither-25` (empty tracks), `dither-50` (printed shade), `dither-accent-50` (progress fill).

---

## 9. Mascot in print

The Thermal penguin **is** the colour rig v2.1, printed through `thermal()`. Make new poses in the
rig (see `penguin-design/design.md`), then convert. Never draw a printed pose by hand, never trace
the colour sprite, never mix the colour and printed mascot on one page.

### 9.1 Clips

| Clip (`tp-clip-…`) | Frames | Duration | Loop |
|---|---|---|---|
| `idle` | 64 | 4.48s | loop |
| `idle-wave` | 48 | 3.36s | loop |
| `idle-think` | 48 | 3.36s | loop |
| `idle-sleepy` | 64 | 4.48s | loop |
| `idle-groove` | 32 | 2.24s | loop |
| `scanning-items` | 48 | 3.36s | loop |
| `adding-up` | 48 | 3.36s | loop |
| `calculating` | 48 | 3.36s | loop |
| `result-ready` | 32 | 2.24s | **one-shot**, holds the last frame, then hands over to `result-ready-loop` |
| `result-ready-loop` | 32 | 2.24s | loop |
| `presenting-result` | 48 | 3.36s | loop |
| `still-idle.png` | 1 | — | static fallback (frame 0 of `idle`) |

The same 11 clips as the colour set, in the same order: `thermal-sheet.json` frame indices match
`penguin-sheet.json`. Each clip's key frame (the still used on the model sheet and in catalogues) is
listed in `thermal_clips.py` and in the json (`keyFrame`).

### 9.2 Which clip for which moment

| App moment | Clip |
|---|---|
| Home, no bill open | `idle` |
| No interaction for 30s+ | `idle-sleepy` (back to `idle` on the next tap) |
| Onboarding, invite friends | `idle-wave` |
| Empty bill, waiting for items | `idle-think` |
| OCR reading a receipt | `scanning-items` |
| Splitting (short / long) | `adding-up` / `calculating` |
| Split done | `result-ready` once, then `result-ready-loop` while the screen stays |
| Summary, share, landing hero | `presenting-result` |
| Everyone paid, coupon, celebrations | `idle-groove` |

One clip per screen region. Show it on a slip at `pixel-2x`; `pixel-3x` for a feature moment (coupon, wide hero).
Never put the mascot over the PromptPay QR.

### 9.3 CSS

```css
.tp-sprite { --s: var(--pixel-2x); width: calc(96px * var(--s)); height: calc(96px * var(--s));
  background-repeat: no-repeat; background-size: auto 100%; image-rendering: pixelated; }
.tp-clip-idle { background-image: url(clip-idle.png);
  animation: tp-pg64 calc(var(--frame-ms) * 64) steps(64) infinite; }
@keyframes tp-pg64 { from { background-position: 0 0 } to { background-position: calc(-6144px * var(--s)) 0 } }
```

- **Loop:** `steps(N)` to −N × 96 × s.
- **One-shot:** `steps(N, jump-none)` to −(N−1) × 96 × s with `forwards`, so it stops on the last frame:

  ```css
  .tp-clip-result-ready { background-image: url(clip-result-ready.png);
    animation: tp-pg32-once calc(var(--frame-ms) * 32) steps(32, jump-none) 1 forwards; }
  @keyframes tp-pg32-once { from { background-position: 0 0 } to { background-position: calc(-2976px * var(--s)) 0 } }
  ```

  On `animationend`, swap to `tp-clip-result-ready-loop`: remove the old class, force a reflow
  (`void el.offsetWidth`), add the new one, so the loop starts at frame 0.
- Always write the `from { background-position: 0 0 }` keyframe: without it, swapping clip classes starts from a stale position.
- Under `prefers-reduced-motion: reduce`, set `animation: none` (shows frame 0).

---

## 10. Iconography and logo

**Icons:** the 16px one-bit set, 1px ink outline, paper inside, shown at 32px. Files: `icon-receipt`,
`icon-invite` (plus in accent), `icon-check` (a checklist, ticks in accent), `icon-qr`, `icon-coin`,
`icon-scissors` (16×10). No icon fonts, no outline libraries, no emoji.

**Logo**
- **Wordmark:** BILLGANG in a 5×7 print font (I is 3 wide), bold = every lit pixel also lights the pixel to its right (2px stems), 1px letter gap → 53×7 at 1x.
- **Mark:** `head-you` (the solid-cap head), 16×16.
- **Lockup:** mark ×4 + 16px gap + wordmark ×4, vertically centred → `lockup-4x.png` 292×64. Stacked: mark centred above, 16px gap.
- **Inverse** (`slot` / `ink` grounds): the mark on a 1px paper plate (`mark-tile`) + a paper wordmark.
- **Dots variant** `wordmark-dots-4x.png`: regular weight, each pixel a 3×3 dot in a 4×4 cell. Large display only.
- **App icon** 32×32: a paper slip with a torn bottom edge, the mark, an accent print line, a 1px ink outline.
- Clear space = mark width ÷ 4 (16px at the 4x master). Never retype the wordmark in a font (except `logo-word` in a slip header), never recolour, outline, rotate or stretch.
- In the printer bar the logo is `lockup-inverse-4x.png` at exactly half size (150×36).

---

## 11. Motion

- Motion is printed frames, never easing: `steps()` at `frame-ms`; loops are multiples of `beat-ms`.
- The printer LED blinks `accent` ↔ `accent-bright`, `steps(2, jump-none)`, every `led-ms`.
- Nothing slides, fades, parallaxes or bounces on scroll. Pages are complete at rest.
- Interaction states are hard 2px / 6px offsets, no transitions.

---

## 12. Copy and voice

- **Thai first**, short and concrete, like a friend explaining the bill at the table. Address the reader as คุณ; people by first name (มิ้นท์, ต้น, แพร).
- **Receipt vocabulary is Latin capitals and stays English:** `TOTAL`, `ITEM 01`, `OWNER COPY`, `SCAN TO PAY`, `PAID`, `PENDING`, `RECEIPT No. 0042`, `COUPON · 100% FAIR`, `*** END OF RECEIPT ***`. Set it in `receipt-title`, `label` or `meta`, never in running Thai copy.
- **Money is exact:** `฿270`, `฿1,200`, `฿270.00` on a payment slip. Never round, never “ประมาณ”.
- **No invented facts:** unknown product answers stay visible placeholders, e.g. `[คำตอบ: ราคา / แพ็กเกจ]`.
- No emoji, no exclamation marks, no fake statistics or testimonials. Examples are labelled (“ตัวอย่าง ฿1,200 ÷ 4”, “ภาพตัวอย่าง QR”).

Real lines from the landing page, to match the voice:

| Where | Copy |
|---|---|
| Hero h1 | ใบเสร็จใบเดียว แยกบิลให้ทุกคน |
| Hero intro | ถ่ายรูปใบเสร็จ Billgang อ่านทุกบรรทัดให้ เพื่อนติ๊กเมนูของตัวเองแบบ real-time แล้วพิมพ์ยอดของแต่ละคนออกมา จ่ายผ่าน PromptPay ได้ทันที |
| Compare h2 | คนกินน้อย ไม่ต้องจ่ายแทนคนกินเยอะ |
| Owner h2 | เจ้าของบิลไม่ต้องไล่จำว่าใครยังไม่จ่าย |
| Pay h2 | กดจ่ายครั้งเดียว ได้ QR ที่ใส่ยอดไว้แล้ว |
| Coupon h2 | เลิกหารเท่า เริ่มหารแฟร์ |
| Receipt footer | THANK YOU · จ่ายแฟร์ เพื่อนอยู่ครบ |

---

## 13. Accessibility

| Pair | Paper theme | Night theme |
|---|---|---|
| `on-desk` / `desk` | 11.6:1 | 14.5:1 |
| `on-desk-soft` / `desk` | 6.8:1 | 8.4:1 |
| `on-desk-faded` / `desk` | 5.2:1 | 5.6:1 |
| `accent-on-desk` / `desk` | 5.9:1 | 7.9:1 |
| `ink` / `paper` | 15.4:1 | same |
| `ink-soft` / `paper` | 9.0:1 | same |
| `ink-faded` / `paper` (`paper-shade`) | 6.9:1 (6.1:1) | same |
| `accent` / `paper`, `on-accent` / `accent` | 4.7:1 | same |
| `on-slot` / `slot` | 11.8:1 | 10.5:1 |
| `accent-bright` / `slot` (nav hover) | 6.7:1 | 6.0:1 |
| `rule` / `paper` (mark) | 3.5:1 | same |

- Focus ring: a 2px paper gap then a 3px accent ring. On every ground one of the two holds 3:1 (accent 3.5:1 on desk, 4.7:1 on paper; the paper gap 14:1 on slot).
- Nothing relies on colour alone: people = name + pattern, status = word + stamp, progress = printed numbers + `aria-valuetext`.
- Tap targets ≥ 44px. Sprites have `role="img"` and a Thai `aria-label` describing the action. Decorative images (`alt=""`): heads beside names, icons beside text, barcode, LED.

---

## 14. Asset source and regeneration

`thermal-kit-source.zip` rebuilds all 43 design system assets **pixel-for-pixel** (checked in a clean folder),
plus the model sheet and the animation pack.

```bash
# needs Python 3 + numpy + Pillow, and the colour strips exported by the penguin rig
export BILLGANG_STRIPS=path/to/penguin-v2.1     # folder with penguin-<clip>-strip.png
python3 landing_assets.py    # colour landing set: icons, heads, placeholder QR      -> landing/
python3 theme_assets.py      # desk tile, tear edge, barcode (+ the two unused themes) -> themes/
python3 thermal_kit.py       # printed clips, heads, icons, stamps, scissors, dither   -> thermal/
python3 thermal_logo.py      # wordmark, mark, lockups, app icon                      -> thermal/logo/
python3 stage_ds_assets.py   # rename into the design system groups                   -> ds-upload/<Group>/

# model sheet + animation pack (fonts: a folder with DotGothic16 and IBM Plex Mono .ttf/.woff/.woff2)
export BILLGANG_FONTS=path/to/fonts BILLGANG_RIG=path/to/rig BILLGANG_TOKENS=ds/tokens.json
python3 thermal_model_sheet.py   # -> billgang-thermal/thermal-model-sheet.png
python3 thermal_export.py        # -> billgang-thermal/ (strips, sheet, json, APNG, GIF, contact/, demo)
```

Shared modules: `thermal_print.py` (the converter), `thermal_clips.py` (the clip table: frames,
loop, app moment, key frame), `thermal_paper.py` (desk, slips, torn edges and receipt type for sheets).

| Asset | Made by | Recipe |
|---|---|---|
| Clips, still | `thermal_kit.py` | `thermal()` over each colour strip |
| Heads | `thermal_kit.py` | 16×16 head template; cap pixels follow the pattern rule (section 7) |
| Icons | `landing_assets.py` → `thermal_kit.py` | colour icon → `thermal(lo=40, hi=235)` → paper fill |
| Stamps | `thermal_kit.py` | 5×7 font at 2px per dot, a 2px border (PAID adds a 1px inner border 1px inside it), 12% seeded pixel dropout, rotated with nearest-neighbour (PAID +8°, PENDING −6°) |
| Dither tiles | `thermal_kit.py` | `Bayer4 < level` in ink (25/50/75%) or accent (50%) |
| Desk tile | `theme_assets.py` | 32×32 `desk`, 60 `desk-speck` dots, 14 `#EBE8E1` flecks, seed 2 |
| Tear edge | `theme_assets.py` | 4×2 paper: `.##.` / `####` |
| Barcode | `theme_assets.py` | 72×16 random bars, seed 11 (decorative, encodes nothing) |
| Placeholder QR | `landing_assets.py` → `stage_ds_assets.py` | colour QR re-inked to ink/paper, finders in accent |
| Logos | `thermal_logo.py` | section 10 |
| Model sheet | `thermal_model_sheet.py` | rig poses/expressions → `thermal()`, laid out as slips on the desk |
| Animation pack | `thermal_export.py` | strips → 12-column sheet + json, APNG @4x (transparent), GIF @4x (on paper), frame sheets, showcase GIF, demo page |

All randomness is seeded: the same code gives the same pixels. After changing an asset, re-upload it
to the design system (same group and file name) and update that group's `README.md` note.

---

## 15. Checklist before shipping a screen or asset

- [ ] Only tokens: no new hex values, fonts, radii, shadows, blurs or gradients.
- [ ] Every content block is a slip on the desk; printed images sit on paper.
- [ ] Text on paper uses `ink*`, text on desk uses `on-desk*`; rendered in **both** paper and night themes.
- [ ] `accent` appears only where section 2 allows it; one main `tp-btn` per section.
- [ ] Thai is never letter-spaced; DotGothic16 never carries Thai.
- [ ] Amounts are exact, tabular, and never covered by a stamp.
- [ ] People shown with name + pattern head in join order; statuses with word + stamp + alt text.
- [ ] Pixel images at integer scale, `image-rendering: pixelated`, no rotation.
- [ ] Mascot: a rig clip through `thermal()`, `steps()` at 70ms, `from` keyframe present, reduced motion stops it.
- [ ] Focus visible on every control; tap targets ≥ 44px; one column with no horizontal scroll at phone width.
- [ ] No emoji, no invented facts; placeholders and examples are labelled.

---

## 16. Filled example prompts

**A screen**

```text
Design a new Billgang screen in the Thermal Print style from the attached design-thermal.md.
Use the Billgang Thermal Print design system: its tokens, bundle.css classes (tp-*) and components.
Do not add colours, fonts, radii or shadows that are not tokens.

Screen:          Bill room, owner view (phone, 390px)
User's goal:     ต้น sees who has paid for หมูกระทะวันศุกร์ and nudges แพร
Content:         TOTAL ฿1,200; คุณ 270 PAID, มิ้นท์ 170 PAID, แพร 320 PENDING; collected 440 / 760
Slips on screen: PrinterBar (compact), OWNER COPY slip with Progress + PersonRows,
                 one tp-btn "เตือนแพร" under the slip
Mascot clip:     idle-think at pixel-2x in a small photo slip above the list
Theme check:     render both paper and night
Deliver:         Design artifact, one artboard per theme
```

**An asset**

```text
Make a new Thermal Print asset per design-thermal.md section 8 and 14.
Draw it in thermal-kit-source.zip (add it to the right script), 1-bit ink + optional accent,
on the 16px grid with a 1px ink outline (icons), paper inside, transparent outside.

Asset:      icon-bell, 16x16, for the "nudge friends who haven't paid" button row
Ink use:    ink only; two short accent strokes beside the bell for the ring
Group:      Icons
Deliver:    the PNG at 1x, the script change, a 4x preview, and the usage note for assets/Icons/README.md
```

---

## 17. Version history

| Version | Date | Changes |
|---|---|---|
| v1.1 | 2026-10-10 | Printed the one-shot `result-ready` (11 clips, same as the colour set); model sheet; animation pack (sheet + json, APNG, GIF, frame sheets, showcase, demo); converter moved to `thermal_print.py`, clip table to `thermal_clips.py`; design system: `clip-result-ready.png`, `model-sheet.png`, `tp-clip-result-ready` |
| v1 | 2026-10-10 | First Thermal Print CI: 2 themes (paper / night desk), colour, type, spacing, shadow, line, pixel and frame tokens; `bundle.css`; 10 components (Slip, LineItem, PaySlip, Coupon, Button, Stamp, PersonRow, Progress, PrinterBar, Mascot) + cover; 41 assets in 6 groups; kit source that rebuilds every asset |
