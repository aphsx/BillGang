# BillGang OCR model research

**Research date:** 2026-08-29 (Gemini free-tier update: 2026-11-29)
**Scope:** Thai/English receipt images, line-item extraction, free hosted inference, Ollama Cloud, structured output, resources, licensing, and integration risk. Sources below are first-party model, provider, or Ollama documentation.

## Executive recommendation

For **low-volume free OCR (~10 scans/day)**, use **Gemini free tier** via the OpenAI-compatible endpoint. Prefer **Flash-Lite first** for uptime (Hydrogen/3.8 Flash often return 503 under free-tier demand); keep smarter models as overflow:

1. `gemini-3.5-flash-lite` — stable, ~500 RPD (default primary)
2. `gemini-3.1-flash-lite` — second large free bucket (~500 RPD)
3. `gemini-3.8-flash` — stronger, ~20 RPD
4. `gemini-4-hydrogen` — strongest free OCR when available (~20 RPD; OwnEval ~92.2%)

Quotas are **per project per model**. BillGang `ocr.ts` walks `OCR_MODELS` / `AI_MODELS` (or Gemini defaults when the base URL points at Gemini) and advances on HTTP 429 / 503 / `RESOURCE_EXHAUSTED`.

```text
OCR_API_KEY=<Gemini API key from AI Studio>
OCR_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/chat/completions
OCR_MODEL=gemini-3.5-flash-lite
OCR_MODELS=gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3.8-flash,gemini-4-hydrogen
AI_API_KEY=<same key>
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/chat/completions
AI_MODEL=gemini-3.5-flash-lite
AI_MODELS=gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3.8-flash,gemini-4-hydrogen
```

Caveats: free-tier prompts may be used to improve Google products; vision LLMs can hallucinate blurry digits — keep arithmetic checks and the review screen.

For higher free RPD on the existing Groq adapter, keep **Groq's `qwen/qwen3.8-27b`** (default when `OCR_BASE_URL` is unset). Groq documents ~30 RPM / ~1,000 RPD for that model.

Ollama Cloud's **Qwen3.5 Cloud** remains a reasonable fallback if its current free access is sufficient for the account, but it is not the best “free-only” default: Ollama does not publish a clear free quota in its current API documentation, and Cloud currently does not support structured outputs. Do not use the older `qwen3-vl:235b-cloud` as a new default without checking availability because Ollama's current cloud documentation lists the Qwen3-VL 235B line among retired models and recommends Qwen3.5.

Keep **PaddleOCR-VL-1.6/0.9B** as the accuracy-first self-hosted alternative and **Mistral OCR** as a cloud alternative with explicit Thai OCR and JSON-schema annotation support. Do not select a model solely because it is small: receipt correctness depends on tiny Thai text, row order, quantity/price association, and decimal values. BillGang should always keep the review screen and validate arithmetic before saving.

## What the repository currently does

The repository has an established OCR flow rather than a blank integration point:

1. `POST /bills/:id/ocr` accepts optional `raw_text`, `image_url`, and a multipart `image` in [`backend/src/modules/bills/model.ts`](../backend/src/modules/bills/model.ts) and [`backend/src/modules/bills/index.ts`](../backend/src/modules/bills/index.ts).
2. The route base64-encodes an uploaded image and passes it to `BillService.runOcr`.
3. `BillService.runOcr` checks bill membership, optionally stores `image_url` on the bill, and calls `parseReceiptText` in [`backend/src/modules/bills/service.ts`](../backend/src/modules/bills/service.ts).
4. `parseReceiptText` currently tries Groq Vision for an image, Groq Text for non-empty OCR text, then several regex/table fallbacks in [`backend/src/modules/utils/ocr.ts`](../backend/src/modules/utils/ocr.ts).
5. The normalized application contract is:

   ```json
   {
     "name": "string",
     "quantity": 1,
     "unit_price": 0
   }
   ```

   The parser accepts several model field aliases, discards empty names and non-positive prices, and returns only `items`.
6. The client reviews and edits the result before bulk-adding bill items. The existing flow diagram is [`docs/03_ocr_flow.mermaid`](03_ocr_flow.mermaid).

Important constraints inferred from this flow:

- The backend already receives the original image bytes, so a server-side vision model can be added without requiring a second mobile OCR implementation.
- Existing requests can contain both image and client-produced OCR text. A provider adapter should support both, but image input should be authoritative for Thai names and row association.
- The current parser does not persist model confidence, raw model output, bounding boxes, or a receipt-level total. Any candidate that returns geometry/confidence is useful for later validation, but the first adapter must still map to `ParsedItem`.
- `BillOcrPayload` has no explicit file-size or pixel-dimension policy. Add operational limits around whichever provider is selected; do not assume the model server can accept arbitrary phone photos.
- The current endpoint calls a remote provider from the backend. Ollama should run beside the backend or behind a private inference service, not be called directly by an untrusted browser.

## Candidate 1: Qwen 3.8 27B through Groq — recommended for free hosted inference

### Evidence and capabilities

- Groq lists `qwen/qwen3.8-27b` as a multimodal model that accepts text and images and supports OCR, document understanding, instruct/thinking modes, and JSON mode: [Groq Qwen 3.8 27B](https://console.groq.com/docs/model/qwen/qwen3.8-27b) and [Groq Vision](https://console.groq.com/docs/vision).
- Groq's free-plan rate-limit table currently lists **30 requests/minute and 1,000 requests/day** for `qwen/qwen3.8-27b`. Exact limits remain account-dependent and can change: [Groq Rate Limits](https://console.groq.com/docs/rate-limits).
- The model accepts up to 3 images per request and has a 20 MB image limit. BillGang needs only one receipt image per request: [Groq Vision](https://console.groq.com/docs/vision).

### Why it fits BillGang

- It keeps the application server lightweight and requires no local model, GPU, Python service, or Ollama process.
- It is already close to the existing Groq Vision adapter. Set `GROQ_VISION_MODEL=qwen/qwen3.8-27b`, keep the base64 image message, set `stream: false`, and enable the provider's JSON mode.
- Unlike Ollama Cloud, Groq documents JSON mode for this vision model. JSON mode improves syntax reliability, but it does not prove that Thai names or prices were read correctly.
- The free quota is enough for an academic/demo workload of roughly 1,000 OCR requests per day, assuming the account's current limits and no other workloads consume the quota.

### Limitations and risks

- “Free plan” means quota-limited, not unlimited or guaranteed permanently. Handle HTTP 429 with a user-visible retry message and keep a fallback/manual-entry path.
- Groq's model description says strong multilingual support, but it does not provide a Thai-receipt accuracy guarantee. Run the receipt benchmark before treating it as production-grade.
- Do not tell the model to reconstruct or guess a Thai menu name. Return an unreadable marker or require user confirmation.
- Receipt images leave BillGang's infrastructure. Review the provider's current data and privacy terms before deploying real user receipts.

### Integration shape

```text
GROQ_VISION_MODEL=qwen/qwen3.8-27b
GROQ_API_KEY=<server-side secret>
POST https://api.groq.com/openai/v1/chat/completions
  body: { model, messages:[{ content:[text, image_url] }],
          response_format:{ type:"json_object" }, stream:false }
```

Keep `GROQ_API_KEY` server-side. The current OCR route already sends image data from the backend, so the frontend does not need provider access.

## Candidate 2: Qwen3.5 through Ollama Cloud — cloud alternative, not free-only default

### Evidence and capabilities

- Ollama lists `qwen3.5:cloud` and `qwen3.5:397b-cloud` as image-capable cloud tags with a 256K context window: [Ollama Qwen3.5](https://ollama.com/library/qwen3.5).
- Qwen3.5 reports a unified vision-language architecture, support for 201 languages and dialects, and strong results on document/OCR benchmarks including CC-OCR and OCRBench: [Ollama Qwen3.5](https://ollama.com/library/qwen3.5).
- Ollama Cloud offloads inference so the client does not need a powerful GPU. It can be accessed through the hosted API with an `OLLAMA_API_KEY`: [Ollama Cloud](https://docs.ollama.com/cloud) and [Ollama Authentication](https://docs.ollama.com/api/authentication).
- Ollama's official vision API accepts base64 images, and its hosted Qwen vision examples send images through the same chat interface: [Ollama Vision](https://docs.ollama.com/capabilities/vision) and [Qwen3-VL Cloud announcement](https://ollama.com/blog/qwen3-vl).

### Why it fits BillGang

- It keeps the Bun/Elysia server lightweight: no local model files, CUDA, Python service, or inference queue is required on the application server.
- It matches the current `parseReceiptText` shape: send the existing base64 image and parse the returned `message.content`.
- It is a current successor path for the retired Qwen3-VL cloud line. Pin the exact available cloud tag and record it with each OCR attempt.

### Limitations and risks

- Ollama explicitly states that **Cloud currently does not support structured outputs**. `format`/JSON Schema must not be treated as enforced when using Cloud: [Ollama Structured Outputs](https://docs.ollama.com/capabilities/structured-outputs).
- Use a strict JSON-only prompt, then validate with an application schema. Reject malformed JSON, missing names, impossible quantities, and non-finite prices. Existing `parseItems` should be hardened rather than trusting the model.
- The model page reports broad multilingual and OCR capability but does not provide a Thai-receipt accuracy guarantee. Benchmark exact Thai item names, quantity, and unit price on representative receipts.
- Receipt images leave BillGang's infrastructure. Document retention, privacy, and regional-processing terms before production. Cloud model availability can also change; Ollama documents model retirements and recommends tracking its cloud catalog: [Ollama Cloud](https://docs.ollama.com/cloud).

### Integration shape

Use the hosted API directly from the backend:

```text
OLLAMA_BASE_URL=https://ollama.com
OLLAMA_MODEL=qwen3.5:397b-cloud
OLLAMA_API_KEY=<server-side secret>
POST https://ollama.com/api/chat
  Authorization: Bearer $OLLAMA_API_KEY
  body: { model, messages:[{ content, images:[base64] }], stream:false }
```

Alternatively, use Ollama's OpenAI-compatible endpoint at `https://ollama.com/v1`; this is close to the current Groq adapter. Do not put `OLLAMA_API_KEY` in frontend code.

## Candidate 3: Qwen3-VL through Ollama — local fallback only

### Evidence and capabilities

- The official Qwen3-VL repository describes expanded OCR support for **32 languages**, improved recognition under low light, blur, and tilted text, and better long-document structure reconstruction: [QwenLM/Qwen3-VL README](https://github.com/QwenLM/Qwen3-VL).
- The official 8B model card identifies `Qwen3-VL-8B-Instruct` as an image-text-to-text model and declares the model license as Apache-2.0: [Qwen/Qwen3-VL-8B-Instruct model card](https://huggingface.co/Qwen/Qwen3-VL-8B-Instruct).
- Ollama publishes local `qwen3-vl` tags with image input. The current listing reports approximately **1.9 GB for 2B, 3.3 GB for 4B, 6.1 GB for 8B, 20 GB for 30B, and 21 GB for 32B**, all with a 256K model context: [Ollama qwen3-vl](https://ollama.com/library/qwen3-vl) and [Ollama qwen3-vl tags](https://ollama.com/library/qwen3-vl/tags).
- Ollama's official vision API accepts base64 images in an `images` array: [Ollama Vision](https://docs.ollama.com/capabilities/vision).
- Ollama's official structured-output API accepts a JSON schema in `format`; it applies to vision requests and recommends temperature 0 plus application-side validation: [Ollama Structured Outputs](https://docs.ollama.com/capabilities/structured-outputs) and [Ollama Chat API](https://docs.ollama.com/api/chat).

### Why it fits BillGang

- It is a direct replacement for the current image-to-chat-completion call: send the existing base64 image to `http://localhost:11434/api/chat`, set `stream: false`, and parse `message.content`.
- A schema can require an object containing `items`, where each item has a string `name`, integer `quantity >= 1`, and non-negative numeric `unit_price`. This is safer than relying only on “return JSON” prompting.
- The 8B quantized artifact is small enough for a developer workstation or modest inference host. The 4B tag is a useful low-memory experiment; the 2B tag should be treated as a speed baseline, not a quality default.
- Apache-2.0 is operationally simpler than a custom model license, subject to checking the exact model card and any bundled dependencies at the time of redistribution.

### Limitations and risks

- Qwen's official README recommends vLLM/SGLang for upstream local serving and does not provide a Qwen-maintained Ollama deployment guide. Ollama availability is from Ollama's model library, so pin and test the exact Ollama/model tag rather than treating compatibility as permanent: [Qwen3-VL README](https://github.com/QwenLM/Qwen3-VL).
- The official Qwen3-VL sources say “32 languages” but do not explicitly name Thai in the model card. This is weaker Thai evidence than PaddleOCR-VL or Mistral OCR. A Thai receipt benchmark is mandatory.
- Ollama's structured output mechanism constrains the response format; it does not prove that the visual text, quantity, or price was read correctly.
- Qwen3-VL has thinking variants. For deterministic extraction, use an instruct tag and disable thinking if the selected Ollama version/model exposes that option. Do not enable reasoning by default for a short schema extraction request.

### Resource planning

The Ollama download size is not the complete runtime memory requirement. Model weights, KV cache, image tokens, and context length also consume memory. Ollama documents these default contexts by available VRAM: under 24 GiB defaults to 4K, 24–48 GiB to 32K, and at least 48 GiB to 256K; larger context uses more memory: [Ollama Context Length](https://docs.ollama.com/context-length).

For a receipt, start with a pinned 8K or 16K context, one image, one request at a time, and `temperature: 0`. On Apple Silicon, Ollama uses Metal acceleration and unified memory; supported macOS hosts require Sonoma 14 or newer, and M-series systems use the unified memory pool: [Ollama macOS](https://docs.ollama.com/macos) and [Ollama GPU support](https://docs.ollama.com/gpu). Measure actual latency and memory with `ollama ps` on the target machine.

## Candidate 4: PaddleOCR-VL / PP-Structure — accuracy-first self-hosted alternative

### Evidence and capabilities

- The official PaddleOCR project describes **PaddleOCR-VL-0.9B** as a document VLM for text, tables, formulas, and charts, with **109-language** support and resource-efficient inference: [PaddleOCR repository](https://github.com/PaddlePaddle/PaddleOCR).
- The official PaddleOCR-VL documentation explicitly includes **Thai** in the 109-language list and recommends using the 0.9B model directly with layout detection disabled for non-standard images such as tickets: [PaddleOCR-VL algorithm documentation](https://github.com/PaddlePaddle/PaddleOCR/blob/main/docs/version3.x/algorithm/PaddleOCR-VL/PaddleOCR-VL.en.md).
- The project advertises structured Markdown/JSON output and PP-StructureV3 provides layout-aware extraction, coordinates, table structure, and reading order: [PaddleOCR pipeline documentation](https://github.com/PaddlePaddle/PaddleOCR/blob/main/docs/version3.x/pipeline_usage/PaddleOCR-VL.en.md) and [PP-StructureV3 documentation](https://github.com/PaddlePaddle/PaddleOCR/blob/main/docs/version3.x/pipeline_usage/PP-StructureV3.en.md).
- The repository is Apache-2.0: [PaddleOCR LICENSE](https://github.com/PaddlePaddle/PaddleOCR/blob/main/LICENSE).

### Why it is attractive

- It has the clearest first-party evidence for Thai receipt/document OCR.
- Its layout-aware pipeline can preserve line regions, table structure, and coordinates instead of producing only free-form text. That enables later row-level confidence and a better user review experience.
- The 0.9B model is much smaller than general-purpose 7B–12B vision-language models.

### Integration and hardware cost

- It is not an official Ollama library model. Deployment means a separate Python service, PaddlePaddle/PaddleX dependencies, model downloads, and a small HTTP adapter for the Bun backend.
- Official deployment guidance lists NVIDIA compute capability at least 7.0 and CUDA at least 11.8 for PaddlePaddle/Transformers paths; vLLM/SGLang paths have newer requirements. The official FAQ reports an RTX 3060 with 12 GB as the lowest successfully tested configuration at the time of that FAQ, while x64 CPU manual deployment is also documented: [PaddleOCR-VL deployment documentation](https://github.com/PaddlePaddle/PaddleOCR/blob/main/docs/version3.x/pipeline_usage/PaddleOCR-VL.en.md) and [official deployment FAQ](https://github.com/PaddlePaddle/PaddleOCR/issues/16823).
- PaddleOCR's own documentation recommends a dedicated VLM inference service for production rather than treating the rapid-validation path as a production server. That is additional operational work compared with Ollama.

### License note

The project repository is Apache-2.0, but verify the license of every separately downloaded model/component and preserve required notices in a distributed service image. The repository license is not a substitute for an inventory of runtime artifacts.

## Candidate 5: Mistral OCR — cloud accuracy/integration alternative

### Evidence and capabilities

- Mistral's official supported-language page explicitly lists **Thai** under OCR languages, alongside English and other Southeast Asian languages: [Mistral supported languages](https://docs.mistral.ai/resources/languages).
- Mistral's Document Annotations documentation explicitly gives receipt data, merchant names, and transaction amounts as use cases, and supports a caller-provided structured JSON format: [Mistral Document Annotations](https://docs.mistral.ai/studio/document-processing/annotations).
- The OCR endpoint supports `document_annotation_format` with `json_object` or `json_schema`, plus a `document_annotation_prompt`: [Mistral OCR endpoint](https://docs.mistral.ai/api/endpoint/ocr).
- The current OCR 4.1 product page lists native paragraph bounding boxes, structural block labels, block-level confidence scores, and pricing of **$4 per 1,000 pages** for the OCR service: [Mistral OCR 4.1](https://docs.mistral.ai/models/ocr-4-1) and [Mistral pricing](https://docs.mistral.ai/inference/pricing).

### Why it fits

- It directly addresses the two hardest requirements: Thai OCR and structured extraction.
- The current backend already performs an authenticated server-side HTTP call, so an API adapter is conceptually straightforward. Image input can be sent as a URL or base64 according to the official OCR examples: [Mistral OCR Processor](https://docs.mistral.ai/studio/document-processing/basic_ocr).
- OCR output can include richer document structure and confidence data than the current `ParsedItem` contract.

### Trade-offs

- It is a hosted API, not local Ollama. Receipt images leave BillGang's infrastructure and incur per-page cost.
- Mistral documents a 20 MB maximum image size and notes that images are resized internally: [Mistral known limitations](https://docs.mistral.ai/resources/known-limitations).
- Mistral says API data is not used for training by default, but uploaded OCR files are retained for 30 days unless deleted earlier. Zero Data Retention for `/v1/ocr` is available to eligible paid organizations after approval: [Mistral privacy and data controls](https://docs.mistral.ai/admin/monitor-comply/privacy-data-controls), [Mistral Zero Data Retention](https://docs.mistral.ai/admin/monitor-comply/zero-data-retention), and [Mistral known limitations](https://docs.mistral.ai/resources/known-limitations).
- This is API access to a provider service, not a self-hosted model license. Do not describe the Mistral OCR service as an Apache-licensed model merely because the client SDK repository is Apache-2.0.

## Candidate 6: Gemma 4 through Ollama — multilingual local alternative

- Google's official Gemma 4 model card describes multimodal image input, multilingual OCR/document parsing, and configurable visual token budgets of 70, 140, 280, 560, and 1120; it recommends higher budgets for OCR and small text: [Gemma 4 model card](https://ai.google.dev/gemma/docs/core/model_card_4).
- The same card says the models are pretrained on 140+ languages but describes out-of-the-box support separately as 35+ languages. Thai is not explicitly named in the cited Gemma 4 card, so this is not proof of Thai OCR quality.
- Ollama lists `gemma4:12b` at about **7.6 GB** and `gemma4:26b` at about **19 GB**, both with image input and 256K context: [Ollama Gemma 4](https://ollama.com/library/gemma4) and [Ollama Gemma 4 tags](https://ollama.com/library/gemma4/tags).
- Google describes Gemma as permitting responsible commercial use, but model access and redistribution remain subject to the applicable Gemma terms: [Gemma model overview](https://ai.google.dev/gemma/docs/core). Treat this as a terms-of-use license review rather than assuming plain Apache-2.0.

Gemma 4 is a reasonable Ollama A/B test, especially where the host has around 16 GB or more available memory, but Qwen3-VL has more direct OCR-specific evidence and a simpler weight-license story for this use case.

## Candidate 7: GLM-OCR through Ollama — small OCR specialist, not Thai default

- The official GLM-OCR repository describes a 0.9B OCR model for complex document layouts, including text, tables, formulas, and information extraction, with Ollama deployment: [Z.ai GLM-OCR repository](https://github.com/zai-org/GLM-OCR).
- Ollama currently lists a **2.2 GB** image-capable model with a 128K context: [Ollama GLM-OCR](https://ollama.com/library/glm-ocr) and [GLM-OCR tags](https://ollama.com/library/glm-ocr).
- The official model card lists languages `zh`, `en`, `fr`, `es`, `ru`, `de`, `ja`, and `ko`, not Thai: [GLM-OCR model card](https://huggingface.co/zai-org/GLM-OCR).
- Licensing is split: the GLM-OCR model is MIT, the repository code is Apache-2.0, and the complete pipeline includes PP-DocLayoutV3 under Apache-2.0. Keep those components distinct when reviewing redistribution: [GLM-OCR README](https://github.com/zai-org/GLM-OCR).

GLM-OCR is worth testing as a fast non-Thai baseline or for receipts known to be English-heavy. The absence of official Thai support makes it a poor BillGang default.

## Candidates to reject for this requirement

- **DeepSeek-OCR:** the official Ollama listing reports a 6.7 GB, 3B model, 8K context, and sensitivity to exact prompt/input formatting; the official DeepSeek repository has no supported-language list and an open issue requesting one. That uncertainty is too high for Thai as a primary requirement: [Ollama DeepSeek-OCR](https://ollama.com/library/deepseek-ocr), [DeepSeek-OCR repository](https://github.com/deepseek-ai/DeepSeek-OCR), and [official language-list issue](https://github.com/deepseek-ai/DeepSeek-OCR/issues/4).
- **Llama 3.2 Vision:** Ollama lists 11B and 90B versions, but Meta's official vision model card says image-plus-text applications officially support English only, despite Thai support for text-only tasks. It also uses the custom Llama 3.2 Community License: [Meta Llama 3.2 Vision model card](https://github.com/meta-llama/llama-models/blob/main/models/llama3_2/MODEL_CARD_VISION.md), [Llama 3.2 license](https://github.com/meta-llama/llama-models/blob/main/models/llama3_2/LICENSE), and [Ollama Llama 3.2 Vision](https://ollama.com/library/llama3.2-vision).

## Decision summary

- **Default free hosted path:** Groq `qwen/qwen3.8-27b`, subject to the documented free-plan quota and a Thai-receipt benchmark.
- **Cloud alternative:** `qwen3.5:397b-cloud` through Ollama Cloud, or `qwen3.5:cloud` if the account's access is sufficient. Validate JSON in the backend because Ollama Cloud does not enforce structured outputs and its free quota is not clearly published.
- **Default local path if requirements change:** `qwen3-vl:8b` in Ollama, tested and pinned. Use `qwen3-vl:4b` only if the benchmark shows acceptable recall on the target hardware.
- **Thai/OCR quality path:** PaddleOCR-VL/PP-Structure as a separate internal service when explicit Thai coverage, boxes, layout, or confidence scores justify the operational cost.
- **Cloud OCR alternative:** Mistral OCR when explicit Thai support, schema enforcement, confidence data, and its per-page cost/privacy policy are preferable to Ollama Cloud.
- **Secondary Ollama A/B test:** Gemma 4 12B, especially on Apple Silicon or a host with adequate memory.
- **Do not use as Thai default:** GLM-OCR, DeepSeek-OCR, or Llama 3.2 Vision without first-party evidence and benchmark results that close their language gaps.

## Proposed phased architecture

### Phase 0 — establish a receipt benchmark

Before changing the provider, build a private fixture set of representative receipts:

- Thai-only, English-only, and mixed Thai/English.
- Clear, skewed, shadowed, blurred, low-light, folded, and narrow thermal-paper photos.
- Multiple quantities, duplicate items, decimals, discounts, VAT, service charge, totals, and receipts with non-item rows.
- Ground truth for exact item name, quantity, unit price, and optionally line total, subtotal, VAT, and total.

Measure at least item recall, exact/normalized name accuracy, quantity accuracy, price exactness, false item rate, total arithmetic consistency, p50/p95 latency, peak memory, and failure rate. Report separate Thai and English results. Do not use vendor benchmark scores as a substitute for this test set.

### Phase 1 — isolate the provider behind a stable contract

Define an internal provider boundary conceptually equivalent to:

```text
ReceiptOcrProvider.process(imageBytes, mimeType, optionalRawText)
  -> { items, warnings, provider, rawOutput?, confidence? }
```

The existing `ParsedItem` shape remains the compatibility boundary for the review UI. Each adapter should:

1. Send the image when available and use raw text as additional context, not as a reason to ignore the image.
2. Use a strict schema with `items[].name`, `quantity`, and `unit_price`.
3. Validate and normalize server-side; reject malformed JSON, missing names, non-finite numbers, zero/negative prices, and impossible quantities.
4. Preserve provider and failure metadata in logs without logging receipt images or sensitive raw text by default.
5. Enforce request timeout, maximum bytes, image MIME allowlist, and concurrency limits.

For the free Groq adapter, use the existing OpenAI-compatible endpoint with `qwen/qwen3.8-27b`, one base64 image, `stream: false`, temperature 0, and JSON mode. Still validate every field and keep manual review. For the Ollama Cloud adapter, use `https://ollama.com/api/chat` (or `https://ollama.com/v1`) and a JSON-only prompt because Cloud does not enforce `format` schemas.

### Phase 2 — add a specialist fallback

Route to PaddleOCR-VL or Mistral OCR when:

- the local Qwen model returns too few rows compared with a lightweight detector;
- confidence/geometry indicates uncertain rows;
- arithmetic checks fail;
- the image is large, skewed, or layout-heavy;
- the user explicitly requests a higher-accuracy retry.

A useful two-stage design is specialist OCR/layout first, then a small deterministic mapper or LLM extraction step. Keep provider-specific geometry in an internal result type even if the first UI only shows editable rows.

### Phase 3 — correctness and operations

- Check `sum(quantity * unit_price)` against extracted subtotal/total with an explicit tolerance and account for VAT/service charge/discount rows.
- Never silently invent a Thai name. Preserve the exact OCR text or show an “unreadable item” row requiring user confirmation.
- Store only the receipt URL/data required by the product's retention policy. If a cloud provider is used, document the provider's training, retention, deletion, and regional-processing terms.
- Pin model tags and inference-server versions, record them with each OCR attempt, and rerun the benchmark after upgrades.
- Add rate limiting and a queue if Ollama requests can overlap; Ollama documents that parallel requests increase memory requirements and may queue when models do not fit: [Ollama FAQ](https://docs.ollama.com/faq).
- Keep the review screen as a required human-in-the-loop step. OCR should propose bill items, not write unverified financial data directly.

## Source list

All sources used in this note are first-party:

- [BillGang OCR utility](../backend/src/modules/utils/ocr.ts), [BillGang bill service](../backend/src/modules/bills/service.ts), [BillGang OCR route/model](../backend/src/modules/bills/index.ts), [BillGang OCR flow](03_ocr_flow.mermaid)
- [Groq Qwen 3.8 27B](https://console.groq.com/docs/model/qwen/qwen3.8-27b), [Groq Vision](https://console.groq.com/docs/vision), [Groq Rate Limits](https://console.groq.com/docs/rate-limits)
- [QwenLM/Qwen3-VL](https://github.com/QwenLM/Qwen3-VL), [Qwen3-VL-8B-Instruct model card](https://huggingface.co/Qwen/Qwen3-VL-8B-Instruct), [Ollama Qwen3-VL](https://ollama.com/library/qwen3-vl)
- [Ollama Vision](https://docs.ollama.com/capabilities/vision), [Ollama Structured Outputs](https://docs.ollama.com/capabilities/structured-outputs), [Ollama Chat API](https://docs.ollama.com/api/chat), [Ollama Context Length](https://docs.ollama.com/context-length)
- [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR), [PaddleOCR-VL documentation](https://github.com/PaddlePaddle/PaddleOCR/blob/main/docs/version3.x/algorithm/PaddleOCR-VL/PaddleOCR-VL.en.md), [PaddleOCR deployment documentation](https://github.com/PaddlePaddle/PaddleOCR/blob/main/docs/version3.x/pipeline_usage/PaddleOCR-VL.en.md)
- [Mistral supported languages](https://docs.mistral.ai/resources/languages), [Mistral OCR annotations](https://docs.mistral.ai/studio/document-processing/annotations), [Mistral OCR endpoint](https://docs.mistral.ai/api/endpoint/ocr), [Mistral OCR 4.1](https://docs.mistral.ai/models/ocr-4-1)
- [Google Gemma 4 model card](https://ai.google.dev/gemma/docs/core/model_card_4), [Ollama Gemma 4](https://ollama.com/library/gemma4)
- [Z.ai GLM-OCR](https://github.com/zai-org/GLM-OCR), [GLM-OCR model card](https://huggingface.co/zai-org/GLM-OCR), [Ollama GLM-OCR](https://ollama.com/library/glm-ocr)
- [DeepSeek-OCR](https://github.com/deepseek-ai/DeepSeek-OCR), [Ollama DeepSeek-OCR](https://ollama.com/library/deepseek-ocr)
- [Meta Llama 3.2 Vision model card](https://github.com/meta-llama/llama-models/blob/main/models/llama3_2/MODEL_CARD_VISION.md), [Llama 3.2 license](https://github.com/meta-llama/llama-models/blob/main/models/llama3_2/LICENSE)
- [Gemini OpenAI compatibility](https://ai.google.dev/gemini-api/docs/openai), [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), [Gemini 4 Hydrogen](https://aistudio.google.com/docs/models/gemini-4-hydrogen), [OwnEval Receipt OCR](https://owneval.com/fcakyon/receipt-ocr)
