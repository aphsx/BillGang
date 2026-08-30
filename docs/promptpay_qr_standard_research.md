# PromptPay / Thai QR Payment payload research

**Research date:** 2026-08-29  
**Scope:** Compare the current TypeScript generator with the old Flutter generator. This note evaluates the payload string, not the QR image encoder or the payment/PromptPay network integration.

## Executive findings

- Both implementations use the correct Thai QR PromptPay credit-transfer container: **top-level Tag 29**, with subtag `00` AID `A000000677010111` (merchant-presented QR).
- Both set Point of Initiation Method (Tag 01) to `12`, which is **dynamic**. That is appropriate when the QR is generated per settlement and carries a transaction amount.
- Both use the correct wire identifier shapes for the supported cases: Thai mobile `0066XXXXXXXXX` in subtag `01`, 13-digit national/tax ID in subtag `02`, and 15-digit e-wallet ID in subtag `03`.
- Both calculate the expected **CRC-16/CCITT-FALSE** over the payload including the literal `6304`, then append four uppercase hexadecimal characters.
- Therefore, for a valid supported recipient and a finite, non-negative amount that fits the field constraints, both produce the familiar PromptPay payload shape and should be interoperable with common PromptPay scanners.
- Neither is a strict validator/generator for every standards requirement. In particular, malformed or unsupported target lengths silently fall back to subtag `01`, amount validity is not checked, and Tag 59 (Merchant Name) is omitted. The last point is a strict EMVCo-conformance concern; common person-to-person PromptPay payloads may still scan because the receiving app looks up the recipient name from PromptPay.

## Official standard

The Bank of Thailand (BOT) says the Thai QR Payment Standard is based on the EMVCo QR Code Specification for Payment Systems and supports both merchant-presented and customer-presented modes. BOT also explicitly describes static and dynamic QR use:

- **Static:** the QR image is unchanged and can be printed on paper or a sticker.
- **Dynamic:** a new QR is generated for each payment or transfer.

For this repository’s settlement flow, Tag 01 value `12` plus a per-settlement Tag 54 amount is the dynamic case. A static implementation would use Tag 01 value `11`; it would normally omit a transaction-specific amount so the payer can enter one.

## Merchant account information

BOT’s Thai QR table defines these PromptPay-related templates:

| Location | Meaning | Relevant structure |
|---|---|---|
| Tag `29` | PromptPay credit transfer / PromptPay ID | subtag `00` AID `A000000677010111` for merchant-presented QR; one recipient subtag is required |
| Tag `30` | PromptPay Bill Payment | subtag `00` AID `A000000677010112` for a domestic merchant or `A000000677012006` cross-border; subtag `01` is a 15-digit Biller ID; references use `02`/`03` |
| Tag `31` | Payment innovation | reserved/defined for special services and not the ordinary PromptPay ID path |

Within Tag 29, the recipient subtags are:

- `01`: mobile number, numeric length **13**, e.g. `0066XXXXXXXXX`
- `02`: national ID or tax ID, numeric length **13**
- `03`: e-wallet ID, numeric length **15**
- `04`: bank account, variable up to 43 characters, marked reserved for future use in the cited BOT edition
- `05`: OTA, conditional for the customer-presented AID `A000000677010114`

The current and old code both correctly emit the first three supported subtag forms and correctly put the AID inside a nested TLV:

```text
29 <length> 00 16 A000000677010111 <recipient-subtag> <length> <recipient>
```

The 10-digit input conversion (`0XXXXXXXXX` to `0066XXXXXXXXX`) is a sensible application input convention, but the standard constrains the **wire value**, not arbitrary input cleanup. Neither implementation verifies that a 10-digit input is actually a valid Thai mobile number. A `+66...` input is also not converted to the required `0066...` form: after non-digit stripping it falls into the fallback path.

## Common fields

Both implementations emit:

```text
00 02 01
01 02 12
29 ...
53 03 764
54 <amount with two decimals>
58 02 TH
63 04 <CRC>
```

- Tag `53` value `764` is the ISO numeric currency code for Thai baht and is the BOT-required value for payment in baht.
- Tag `54` is Transaction Amount. It is an optional EMVCo field in general, but including a two-decimal baht amount in a dynamic settlement QR is the appropriate use. The code does not reject `NaN`, infinity, negative values, amounts whose encoded length is too large, or other values that are not valid transaction amounts.
- Tag `52` (Merchant Category Code) is explicitly optional for PromptPay in the BOT table.
- Tag `60` (Merchant City) is explicitly optional for PromptPay in the BOT table.
- Tag `59` (Merchant Name) is delegated by BOT to the EMVCo Merchant-Presented specification. BOT says that, for PromptPay, a name in Tag 59 must **not** be displayed directly by the payer’s mobile application; the application must look up the recipient/merchant name from PromptPay instead. The generators omit Tag 59 entirely.

### Tag 59 conformance caveat

The EMVCo Merchant-Presented Mode data-object table treats Merchant Name (Tag 59) as a required merchant-presented field, while BOT’s Thai table does not state a PromptPay-specific omission exception; it only says not to display the embedded value. On that strict reading, both generators are **not fully EMVCo/Thai-QR compliant** because they omit Tag 59, even though common PromptPay person-to-person payloads often omit it and scanners may accept them. This is the main standards-versus-deployed-interoperability uncertainty in this comparison. If strict conformance is required, include a valid Tag 59 value while still using the PromptPay lookup result for what the payer UI displays.

## CRC

Tag `63` must be the final data object. Both implementations construct the body ending in `6304`, calculate the checksum over that entire body, and append the four-character checksum.

The algorithm implemented by both is CRC-16/CCITT-FALSE:

- polynomial: `0x1021`
- initial value: `0xFFFF`
- input/reflection: non-reflected
- final XOR: none
- output: four-character uppercase hexadecimal

The Flutter implementation does not mask the accumulator to 16 bits on every inner-loop iteration, but it masks the final result. For the ASCII payloads it generates, this produces the same 16-bit result as the explicitly masked TypeScript implementation. The well-known ASCII test vector `123456789` produces `29B1` in both implementations. Generated fields are ASCII, so JavaScript UTF-16/Dart code-unit iteration does not change the result here.

## Implementation verdict

| Implementation | Core PromptPay payload | Strict general-purpose compliance |
|---|---|---|
| `backend/src/modules/utils/promptpay.ts` | Correct for supported valid inputs: Tag 29/AID, recipient subtags, dynamic Tag 01, baht currency, amount, country, and CRC | **Conditional / not strict**: fallback can create an invalid recipient field; amount is unchecked; Tag 59 is omitted |
| `frontend/lib/features/settlement/promptpay_utils.dart` | Same correct core structure and CRC result | **Conditional / not strict** for the same reasons; its CRC loop is equivalent for these ASCII payloads |

The old implementation is not materially more or less standards-compliant than the current one. The current implementation is a cleaner equivalent TLV implementation, but it preserves the old fallback behavior and metadata omissions.

## Sources

Primary sources:

1. [Bank of Thailand — Policy Guideline: Standardized Thai QR Code for Payment Transactions (English translation, 17 April 2019)](https://www.bot.or.th/content/dam/bot/fipcs/documents/FPG/2562/EngPDF/25620084.pdf) — Attachment 1, especially sections 2.2–2.3 and 3.1.3. The PDF labels the English document an unofficial translation; the Thai source is the official version.
2. [Bank of Thailand — Thai QR Code Payment Standard (Thai)](https://www.bot.or.th/content/dam/bot/documents/th/our-roles/payment-systems/about-payment-systems/ThaiQRCode_Payment_Standard.pdf) — official Thai standard document corresponding to the table above.
3. [Bank of Thailand — QR Payment overview](https://www.bot.or.th/en/financial-innovation/digital-finance/fintech-in-thailand/regulatory-sandbox/QR-Payment.html) — BOT’s description of the Thai QR standard and interoperability objective.
4. [Bank of Thailand — PromptPay](https://www.bot.or.th/en/financial-innovation/digital-finance/digital-payment/promptpay.html) — official description of PromptPay identifiers and Thai QR Payment.
5. [EMVCo — EMV QR Codes](https://www.emvco.com/emv-technologies/qr-codes/) — official landing page for the QRCPS Merchant-Presented Mode specification, including the current public v1.1 publication (27 November 2020), MPM/CPM distinction, and self-evaluation resources.
6. [EMVCo — Merchant-Presented QR Codes](https://www.emvco.com/processes/merchant-presented-qr-codes/) — official MPM compliance/self-evaluation entry point.

Repository sources compared:

- [`backend/src/modules/utils/promptpay.ts`](../backend/src/modules/utils/promptpay.ts)
- Old Flutter source: `/Users/aphsx/Documents/GitHub/cs356_billgang_project/frontend/lib/features/settlement/promptpay_utils.dart`

**Source limitation:** BOT publishes the Thai-specific field allocation and points common fields to EMVCo. EMVCo’s public landing page exposes the specification and compliance process, but the full downloadable MPM technical document may require the EMVCo public/subscriber document flow. The Tag 59 strictness conclusion therefore follows the EMVCo MPM field table as referenced by BOT; deployed PromptPay scanner behavior should not be treated as proof of formal conformance.
