import { DurableObject } from 'cloudflare:workers';

interface Env {
  ROOMS: DurableObjectNamespace<DuelRoom>;
}

const MAX_CLIENTS_PER_ROOM = 6;
const MAX_PAYLOAD_BYTES = 65536;

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function sanitizeRoomCode(raw: string | null): string {
  const cleaned = (raw ?? 'DUEL-4821').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleaned.length < 2) return 'DUEL-4821';
  return cleaned.slice(0, 24);
}

/**
 * Cloudflare Durable Object room using the SQLite-backed Free-Tier
 * WebSocket Hibernation API (`acceptWebSocket`). Sleeps at zero CPU cost
 * between messages while keeping Phone 1, Phone 2, and ESP32-S3 connected.
 */
export class DuelRoom extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const active = this.ctx.getWebSockets();
    if (active.length >= MAX_CLIENTS_PER_ROOM) {
      return new Response('Room is full (max 6 clients)', { status: 429 });
    }

    const url = new URL(request.url);
    const clientTag = (url.searchParams.get('client') ?? 'peer').trim().slice(0, 32) || 'peer';

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    this.ctx.acceptWebSocket(server, [clientTag]);

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const text = typeof message === 'string' ? message : new TextDecoder().decode(message);
    if (text.length > MAX_PAYLOAD_BYTES) {
      ws.close(1009, 'Payload too large');
      return;
    }

    // Swallow JSON keepalive PING frames quietly (matches firmware/relay.mjs)
    if (text.includes('"type":"PING"') || text.includes('"type": "PING"')) {
      return;
    }

    for (const peer of this.ctx.getWebSockets()) {
      if (peer === ws) continue;
      try {
        peer.send(text);
      } catch {
        try {
          peer.close(1011, 'Send failed');
        } catch {
          // Already closed
        }
      }
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string, _wasClean: boolean): Promise<void> {
    try {
      ws.close(code, reason);
    } catch {
      // Already closed
    }
  }

  async webSocketError(ws: WebSocket, _error: unknown): Promise<void> {
    try {
      ws.close(1011, 'WebSocket error');
    } catch {
      // Already closed
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === '/ws' || (url.pathname === '/' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket')) {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return new Response('Expected Upgrade: websocket', { status: 426, headers: CORS_HEADERS });
      }
      const room = sanitizeRoomCode(url.searchParams.get('room'));
      const id = env.ROOMS.idFromName(room);
      const stub = env.ROOMS.get(id);
      return stub.fetch(request);
    }

    if (url.pathname === '/' || url.pathname === '/health') {
      return new Response(
        JSON.stringify({
          ok: true,
          service: 'tcgfield-relay',
          protocol: 'wss',
          endpoint: '/ws?room=DUEL-4821',
        }),
        {
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
        },
      );
    }

    return new Response('Not found', { status: 404, headers: CORS_HEADERS });
  },
} satisfies ExportedHandler<Env>;
