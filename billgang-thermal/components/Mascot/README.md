# Mascot

The Billgang penguin as printed sprite clips: one `tp-sprite` element per clip, always on a slip.

- Markup: `<div class="tp-sprite tp-clip-<name>" role="img" aria-label="…">`. Names: `idle`, `idle-wave`, `idle-think`, `idle-sleepy`, `idle-groove`, `scanning-items`, `adding-up`, `calculating`, `result-ready` (one-shot), `result-ready-loop`, `presenting-result`. Add `tp-s3` for the feature size (288px); the default is `pixel-2x` (192px).
- Pick the clip by app state: `scanning-items` while OCR runs, `adding-up` or `calculating` while splitting, `result-ready` once when the split finishes, then `result-ready-loop` while the screen stays, `presenting-result` on summary and share screens, `idle-wave` for invites, `idle-think` for an empty bill, `idle-sleepy` after inactivity, `idle-groove` for celebrations and the coupon.
- The consumer provides the `aria-label` in Thai, describing the action (“เพนกวินสแกนใบเสร็จ”). Put the sprite inside a slip, a photo slip (`tp-slip tp-tear-bot tp-photo` with a `figcaption`) or the coupon.
- `tp-clip-result-ready` plays once and holds its last frame. On `animationend`, swap the class to `tp-clip-result-ready-loop`; remove the old class and force a reflow first so the next clip starts at frame 0.
- One clip in view per screen region. Clips stop on frame 0 under reduced motion; `still-idle.png` is the static fallback. Full rules: the Mascot section.
