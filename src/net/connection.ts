import type { ClientAction, ClientMessage, ServerMessage } from "./protocol";

export const DEFAULT_SERVER_URL = "ws://localhost:3001/ws";

export function buildUrl(base: string, room: string, name: string): string {
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}room=${encodeURIComponent(room)}&name=${encodeURIComponent(name)}`;
}

export type ConnState = "idle" | "connecting" | "open" | "reconnecting";

export interface ConnectionHandlers {
  onMessage(msg: ServerMessage, recvTime: number): void;
  onState(state: ConnState): void;
}

export class Connection {
  private ws: WebSocket | null = null;
  private seq = 0;
  private pingTs = 0;
  private pingSent = new Map<number, number>();
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private attempts = 0;
  private wanted = false;
  private url = "";
  get currentSeq(): number {
    return this.seq;
  }
  rttMs: number | null = null;
  state: ConnState = "idle";

  constructor(private handlers: ConnectionHandlers) {}

  connect(room: string, name: string): void {
    const base = (import.meta.env.VITE_SERVER_URL as string | undefined) || DEFAULT_SERVER_URL;
    this.url = buildUrl(base, room, name);
    this.wanted = true;
    this.attempts = 0;
    this.open();
  }

  disconnect(): void {
    this.wanted = false;
    this.clearTimers();
    this.ws?.close();
    this.ws = null;
    this.setState("idle");
  }

  private setState(s: ConnState): void {
    this.state = s;
    this.handlers.onState(s);
  }

  private clearTimers(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.pingTimer = null;
    this.retryTimer = null;
  }

  private open(): void {
    this.setState(this.attempts === 0 ? "connecting" : "reconnecting");
    const ws = new WebSocket(this.url);
    this.ws = ws;
    ws.addEventListener("open", () => {
      this.attempts = 0;
      this.seq = 0;
      this.setState("open");
      this.pingTimer = setInterval(() => this.ping(), 1000);
      this.ping();
    });
    ws.addEventListener("message", (ev) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(ev.data as string) as ServerMessage;
      } catch {
        return;
      }
      const now = performance.now();
      if (msg.type === "pong") {
        const sent = this.pingSent.get(msg.ts);
        if (sent !== undefined) {
          this.rttMs = now - sent;
          this.pingSent.delete(msg.ts);
        }
      }
      this.handlers.onMessage(msg, now);
    });
    ws.addEventListener("close", () => {
      if (this.ws !== ws) return;
      this.clearTimers();
      this.ws = null;
      if (!this.wanted) return;
      this.attempts += 1;
      this.setState("reconnecting");
      this.retryTimer = setTimeout(() => this.open(), Math.min(5000, 500 * this.attempts));
    });
    ws.addEventListener("error", () => ws.close());
  }

  private send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  private ping(): void {
    this.pingTs += 1;
    this.pingSent.set(this.pingTs, performance.now());
    if (this.pingSent.size > 10) this.pingSent.delete(this.pingSent.keys().next().value as number);
    this.send({ type: "ping", ts: this.pingTs });
  }

  /** Envia a ação e devolve o seq usado. */
  sendAction(action: ClientAction): number {
    this.seq += 1;
    this.send({ type: "input", seq: this.seq, action });
    return this.seq;
  }
}
