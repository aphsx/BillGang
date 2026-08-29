# BillGang — SplitBill

BillGang is a collaborative bill-splitting app. Create a bill, invite friends, assign items in real time, and settle balances with PromptPay QR codes.

## Features

- **Real-time assignment** — Everyone in a bill sees item assignments through WebSocket updates.
- **Receipt OCR** — Upload a receipt or paste text, then review detected items before saving.
- **Debt simplification** — Minimize the number of transfers with a min-cash-flow algorithm.
- **PromptPay QR** — Generate payment QR codes with the exact amount.
- **Invites** — Join a bill with a short code or deep link.

## Tech Stack

| Layer            | Technology                       |
| ---------------- | -------------------------------- |
| Frontend         | Next.js App Router (TypeScript)  |
| UI               | React + CSS                      |
| Backend          | ElysiaJS (Bun)                   |
| Database         | Neon / PostgreSQL (Prisma)       |
| Real-time        | WebSocket (`web_socket_channel`) |
| OCR              | LLM API                          |
| Routing          | Next.js App Router               |
| HTTP             | Fetch via Next.js API proxy      |
| Auth             | JWT + Google Sign-In             |
| Storage          | Cloudflare R2                    |

## User Flow

```
1. Auth         → Register / Login → Profile (display name, PromptPay)
2. Create Bill  → Create bill → Add items manually or with OCR
3. Invite       → Share invite code with friends
4. Assign       → Assign items with live collaboration
5. Settle Up    → Review debts → PromptPay QR → Upload payment slip
```

## Getting Started

### Prerequisites

- Node.js 20+
- Bun (backend runtime)
- PostgreSQL (or Neon account)

### Run Web Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

The web app runs at `http://localhost:3001`; the API runs at `http://localhost:3000`.

### Configure Google Sign-In

Create a Google OAuth 2.0 Web client ID, then add it to both environments:

```env
# frontend/.env.local
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-oauth-web-client-id

# backend environment (the root .env is used locally)
GOOGLE_CLIENT_ID=your-google-oauth-web-client-id
```

Add `http://localhost:3001` and the production frontend origin to the OAuth client's authorized JavaScript origins. Do not expose `GOOGLE_CLIENT_ID` through a `NEXT_PUBLIC_` variable on the backend.

### Run Backend

```bash
cd backend
bun install
bun run dev
```

### Configure Ollama Cloud OCR

Create an Ollama Cloud API key, then add these server-side variables to the root `.env`:

```env
OCR_PROVIDER=ollama
OLLAMA_BASE_URL=https://ollama.com
OLLAMA_OCR_MODEL=gemma4:31b-cloud
OLLAMA_API_KEY=your-ollama-cloud-api-key
```

The backend sends receipt images to Ollama Cloud and parses the returned JSON. Keep `OLLAMA_API_KEY` out of frontend code and do not commit `.env`.

## Project Structure

```
cs356_billgang/
├── frontend/          # Next.js web app
│   ├── app/            # App Router pages and API proxy
│   ├── components/     # Shared UI
│   └── lib/            # API client, auth, and types
├── backend/           # ElysiaJS API
│   └── src/
│       └── modules/   # auth | bills | ws | payments
└── docs/              # Flow diagrams (.mermaid)
```

See `frontend/.env.example` for web configuration and `CLAUDE.md` for project conventions.

## Team

| Name                  | Student ID |
| --------------------- | ---------- |
| ธัญเทพ วิชัยดิษฐ       | 1660702182 |
| สิทธินันท์ แดงมะแจ้ง  | 1660702976 |
| ชยานันต์ ปทุมารักษ์   | 1660703537 |
| จีระเดช มักเจริญ      | 1660703214 |
| อภิสิทธิ์ ด่านเจ้าแดง | 1660706803 |

**Advisor:** อาจารย์ ชนวีร์ พิพัฒน์กุล

**Course:** CS356 Mobile Application Development I — สาขาวิชาวิทยาการคอมพิวเตอร์ คณะเทคโนโลยีสารสนเทศและนวัตกรรม มหาวิทยาลัยกรุงเทพ ภาคเรียนที่ 2/2568
