import { getToken } from "@/lib/api";

function wsBaseUrl() {
  let configured = process.env.NEXT_PUBLIC_WS_URL?.trim() || "";
  if (configured) {
    configured = configured.replace(/\/$/, "");
    // HTTPS pages cannot open ws:// — upgrade mixed-content URLs.
    if (typeof window !== "undefined" && window.location.protocol === "https:" && configured.startsWith("ws://")) {
      configured = `wss://${configured.slice("ws://".length)}`;
    }
    return configured;
  }
  if (typeof window === "undefined") return "";
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.hostname}:3000`;
}

export type BillRealtimeMessage = {
  type: string;
  [key: string]: unknown;
};

/** Subscribe to bill-room WebSocket events. Returns an unsubscribe function. */
export function subscribeBillRealtime(
  billId: string,
  onMessage: (message: BillRealtimeMessage) => void,
) {
  if (typeof window === "undefined") return () => undefined;

  const token = getToken();
  if (!token) return () => undefined;

  const base = wsBaseUrl();
  if (!base) return () => undefined;

  let closed = false;
  let socket: WebSocket | null = null;
  let retryTimer = 0;
  let attempt = 0;

  const connect = () => {
    if (closed) return;
    const url = `${base}/ws/bills/${billId}?token=${encodeURIComponent(token)}`;
    try {
      socket = new WebSocket(url);
    } catch {
      // Mixed-content / invalid URL must never crash the assign page.
      socket = null;
      return;
    }

    socket.onopen = () => {
      attempt = 0;
    };

    socket.onmessage = (event) => {
      try {
        const message = JSON.parse(String(event.data)) as BillRealtimeMessage;
        if (!message?.type || message.type === "error") return;
        onMessage(message);
      } catch {
        // ignore malformed payloads
      }
    };

    socket.onclose = () => {
      socket = null;
      if (closed) return;
      attempt += 1;
      const delay = Math.min(8000, 500 * 2 ** Math.min(attempt, 4));
      retryTimer = window.setTimeout(connect, delay);
    };

    socket.onerror = () => {
      socket?.close();
    };
  };

  connect();

  return () => {
    closed = true;
    if (retryTimer) window.clearTimeout(retryTimer);
    socket?.close();
    socket = null;
  };
}
