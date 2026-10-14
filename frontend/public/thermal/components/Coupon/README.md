# Coupon

The page's call to action, printed as a coupon you cut off the slip: one per page, near the end.

- Markup: `tp-slip tp-coupon` holding a `tp-cutline` (scissors icon at 2x, a `line-cut` dashed line, “ตัดเก็บไว้”) and a `tp-coupon-body` with the `line-cut` dashed border.
- Inside the body: the mascot at `pixel-3x` (`tp-sprite tp-s3`, usually `tp-clip-idle-groove`), a `receipt-title` in `accent`, one `h2`, one `body` sentence, the download buttons (`tp-btn`), and the barcode at 3x.
- The consumer provides the heading, the sentence and the button links. Up to 860px wide; it wraps to one column at phone width.
- Never put a price, a discount or a fake code on it: the coupon is a frame, not an offer. `wordmark-dots-4x.png` may replace the barcode on posters.
