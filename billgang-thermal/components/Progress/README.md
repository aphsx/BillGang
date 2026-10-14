# Progress

A printed bar that shows how much of a bill the owner has collected.

- Markup: `<div class="tp-progress" role="progressbar">` with one `<span style="width: N%">` inside. The track is the `dither-25` pattern, the fill is `dither-accent-50`, both outlined in `ink` at `line-rule`.
- The consumer provides the collected and total amounts. Always print them as text above the bar (“เก็บแล้ว 440 / 760”) and set `aria-valuenow`, `aria-valuemax` and `aria-valuetext` to the same numbers: the bar is never the only place the number lives.
- Widths step with the amount; do not animate the fill. Use it on paper only.
