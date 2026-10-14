# PaySlip

The payment slip a payer sees after tapping pay: who to pay, the exact amount, and the PromptPay QR with that amount already in it.

- A `tp-slip tp-receipt` 340px wide with both torn edges, centred content, in this order: `receipt-title` “SCAN TO PAY”, a person row for the payee (their head, “จ่ายให้ <name>”, the bill name in `ink-faded`), a dash, the amount in `amount-xl` with two decimals (`฿270.00`), the QR at 198px, a caption, a dash, the barcode at 2x.
- The consumer provides the payee, the bill name, the amount and the real QR image. Show a real QR at an integer scale with `image-rendering: pixelated`; generated QRs are crisp at 6px per module.
- The amount is the one thing on the slip in `amount-xl`. Never print a second amount at that size.
- `qr-example.png` is a placeholder. Wherever it appears, the caption says so (“ภาพตัวอย่าง”). Never ship it as a payable code.
