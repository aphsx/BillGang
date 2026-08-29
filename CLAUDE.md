# BillGang Project Guide

## Web frontend

The web app lives in `frontend/` and uses Next.js App Router, TypeScript, and React. Run it with:

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

The browser calls `/api/*`; `frontend/app/api/[...path]/route.ts` proxies those requests to `BACKEND_URL`. Auth tokens are stored in local storage because the existing backend accepts bearer JWTs. Bill-room WebSockets connect directly to `NEXT_PUBLIC_WS_URL`.

### Structure

- `frontend/app/` — routes, pages, and the backend proxy
- `frontend/components/` — shared presentation components
- `frontend/lib/api.ts` — typed API calls and formatting helpers
- `frontend/lib/auth.tsx` — auth provider and protected-route wrapper
- `frontend/lib/types.ts` — backend response types

Screens should use `lib/api.ts` rather than calling `fetch` directly. Keep bill mutation errors visible and refresh data after realtime events.

## Backend

The API is in `backend/` and runs on Bun:

```bash
cd backend
bun install
bun run dev
```

It uses ElysiaJS, Prisma, PostgreSQL/Neon, Cloudflare R2, and Groq for OCR. Required server variables include `DATABASE_URL` and `JWT_SECRET`; storage and OCR features also require their provider keys.

## Core flows

1. Register or sign in.
2. Create a bill and add items manually or through receipt OCR.
3. Generate an invite code and share it.
4. Assign items collaboratively over WebSocket.
5. Review optimized debts, generate PromptPay QR, and upload a payment slip.
