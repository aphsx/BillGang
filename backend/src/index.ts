import "./env";
import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { openapi } from "@elysiajs/openapi";
import { AuthModule } from "./modules/auth";
import { BillModule } from "./modules/bills";
import { PaymentModule } from "./modules/payments";
import { UsersModule } from "./modules/users";
import { WsModule } from "./modules/ws";
import { rateLimit, clientIp } from "./modules/utils/rate-limit";

const isProd = process.env.NODE_ENV === "production";

// Comma-separated list, e.g. CORS_ORIGINS=https://billgang.app,https://www.billgang.app
const corsOrigins = (process.env.CORS_ORIGINS ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

if (isProd) {
  if (!process.env.JWT_SECRET) {
    console.error("FATAL: JWT_SECRET must be set in production.");
    process.exit(1);
  } else if (process.env.JWT_SECRET.length < 32) {
    console.warn("WARN: JWT_SECRET should ideally be >= 32 chars for best security.");
  }
  if (corsOrigins.length === 0) {
    console.warn("WARN: CORS_ORIGINS is not set; allowing all origins.");
  }
}

const MAX_BODY_BYTES = Number(process.env.MAX_BODY_BYTES) || 12 * 1024 * 1024;

const app = new Elysia()
  .use(rateLimit)
  .use(
    cors({
      origin: corsOrigins.length > 0 ? corsOrigins : true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
      exposeHeaders: ["Retry-After", "X-RateLimit-Limit", "X-RateLimit-Remaining", "X-RateLimit-Reset"],
      credentials: true,
      maxAge: 86400,
    }),
  )
  .onAfterHandle(({ set }) => {
    set.headers["X-Content-Type-Options"] = "nosniff";
    set.headers["X-Frame-Options"] = "DENY";
    set.headers["Referrer-Policy"] = "no-referrer";
    set.headers["Cross-Origin-Resource-Policy"] = "cross-origin";
    if (isProd) {
      set.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
    }
  })
  .onError(({ code, error, set, request }) => {
    if (code === "NOT_FOUND") {
      set.status = 404;
      return { message: "Not found" };
    }
    if (code === "VALIDATION") {
      set.status = 422;
      return { message: "Invalid request" };
    }
    if (code === "PARSE") {
      set.status = 400;
      return { message: "Malformed request body" };
    }
    // Never leak internals in production.
    console.error(`[error] ${request.method} ${new URL(request.url).pathname}`, error);
    set.status = 500;
    return { message: isProd ? "Internal server error" : String((error as Error)?.message ?? error) };
  })
  .onAfterResponse(({ request, set }) => {
    if (!isProd) return;
    const path = new URL(request.url).pathname;
    if (path === "/health") return;
    console.log(
      JSON.stringify({
        t: new Date().toISOString(),
        method: request.method,
        path,
        status: set.status,
        ip: clientIp(request),
      }),
    );
  });

// API docs expose the full surface; keep them off in production unless opted in.
if (!isProd || process.env.ENABLE_DOCS === "true") {
  app.use(
    openapi({
      path: "/docs",
      provider: "scalar",
      documentation: {
        info: {
          title: "BillGang API",
          version: "1.0.0",
          description: "API docs for BillGang backend",
        },
      },
    }),
  );
}

app
  .use(AuthModule)
  .use(BillModule)
  .use(PaymentModule)
  .use(UsersModule)
  .use(WsModule)
  .get("/health", () => ({ status: "ok", uptime: Math.round(process.uptime()) }))
  .get("/", () => (isProd ? "BillGang API" : "Hello Elysia - API docs at /docs"))
  .listen({
    port: Number(process.env.PORT) || 3000,
    hostname: "0.0.0.0",
    maxRequestBodySize: MAX_BODY_BYTES,
  });

console.log(
  `🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port} (${isProd ? "production" : "development"})`,
);

const shutdown = (signal: string) => {
  console.log(`${signal} received, shutting down...`);
  void app.stop().finally(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref?.();
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
