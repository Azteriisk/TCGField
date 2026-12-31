#!/usr/bin/env node
/**
 * TCGField — Zero-Dependency LAN WebSocket Relay (RFC 6455)
 *
 * Bridges Phone 1, Phone 2, and the Tier 3 ESP32-S3 Duel Console on local Wi-Fi
 * using only Node built-ins (no npm install required).
 *
 * Usage:
 *   node firmware/relay.mjs
 *   PORT=8787 node firmware/relay.mjs
 */

import crypto from 'node:crypto';
import http from 'node:http';
import os from 'node:os';

const PORT = Number(process.env.PORT || 8787);
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

/** @type {Map<string, Set<{ socket: import('node:net').Socket, client: string, room: string }>>} */
const rooms = new Map();

function encodeFrame(opcode, payloadBuf) {
  const len = payloadBuf.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payloadBuf]);
}

function sendText(socket, text) {
  if (socket.destroyed || !socket.writable) return;
  socket.write(encodeFrame(0x1, Buffer.from(text, 'utf8')));
}

function broadcast(room, senderSocket, text, senderLabel) {
  const set = rooms.get(room);
  if (!set) return;
  let delivered = 0;
  for (const peer of set) {
    if (peer.socket !== senderSocket && !peer.socket.destroyed) {
      sendText(peer.socket, text);
      delivered++;
    }
  }
  const preview = text.length > 140 ? `${text.slice(0, 140)}…` : text;
  console.log(`[ROOM ${room}] ${senderLabel} -> ${delivered} peer(s): ${preview}`);
}

function listLanUrls(port) {
  const urls = [];
  const ifaces = os.networkInterfaces();
  for (const list of Object.values(ifaces)) {
    for (const info of list || []) {
      if (info.family === 'IPv4' && !info.internal) {
        urls.push(`ws://${info.address}:${port}/ws`);
      }
    }
  }
  return urls;
}

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  const summary = Array.from(rooms.entries())
    .map(([r, s]) => `${r}: ${s.size} client(s)`)
    .join('\n');
  res.end(`TCGField LAN WebSocket Relay OK\n${summary || 'No active rooms'}\n`);
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || typeof key !== 'string') {
    socket.destroy();
    return;
  }

  const reqUrl = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
  if (reqUrl.pathname !== '/ws' && reqUrl.pathname !== '/') {
    socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
    socket.destroy();
    return;
  }

  const room = (reqUrl.searchParams.get('room') || 'DUEL-4821').trim().toUpperCase();
  const client = (reqUrl.searchParams.get('client') || 'peer').trim();

  const accept = crypto
    .createHash('sha1')
    .update(key + WS_GUID)
    .digest('base64');

  socket.write(
    [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '\r\n',
    ].join('\r\n'),
  );

  const entry = { socket, client, room };
  if (!rooms.has(room)) rooms.set(room, new Set());
  rooms.get(room).add(entry);
  console.log(`[JOIN] room=${room} client=${client} total=${rooms.get(room).size}`);

  let rxBuf = Buffer.alloc(0);

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    const set = rooms.get(room);
    if (!set) return;
    set.delete(entry);
    console.log(`[LEAVE] room=${room} client=${client} total=${set.size}`);
    if (set.size === 0) rooms.delete(room);
  };

  socket.on('close', cleanup);
  socket.on('end', cleanup);
  socket.on('error', () => cleanup());

  socket.on('data', (chunk) => {
    rxBuf = Buffer.concat([rxBuf, chunk]);

    while (rxBuf.length >= 2) {
      const b0 = rxBuf[0];
      const b1 = rxBuf[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (rxBuf.length < 4) return;
        payloadLen = rxBuf.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (rxBuf.length < 10) return;
        const bigLen = rxBuf.readBigUInt64BE(2);
        if (bigLen > 65536n) {
          socket.destroy();
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      if (payloadLen > 65536) {
        socket.destroy();
        return;
      }

      const maskLen = masked ? 4 : 0;
      const frameLen = offset + maskLen + payloadLen;
      if (rxBuf.length < frameLen) return;

      const mask = masked ? rxBuf.subarray(offset, offset + 4) : null;
      const rawPayload = rxBuf.subarray(offset + maskLen, frameLen);
      rxBuf = rxBuf.subarray(frameLen);

      const payload = Buffer.alloc(payloadLen);
      for (let i = 0; i < payloadLen; i++) {
        payload[i] = mask ? rawPayload[i] ^ mask[i & 3] : rawPayload[i];
      }

      if (opcode === 0x8) {
        // Close
        socket.end(encodeFrame(0x8, Buffer.alloc(0)));
        cleanup();
        return;
      } else if (opcode === 0x9) {
        // Ping -> Pong
        if (!socket.destroyed && socket.writable) {
          socket.write(encodeFrame(0xA, payload));
        }
      } else if (opcode === 0x1) {
        const text = payload.toString('utf8');
        // Swallow JSON heartbeat PING quietly while keeping socket alive
        if (text.includes('"type":"PING"') || text.includes('"type": "PING"')) {
          continue;
        }
        broadcast(room, socket, text, client);
      }
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n=== TCGField LAN WebSocket Relay listening on port ${PORT} ===`);
  const urls = listLanUrls(PORT);
  if (urls.length > 0) {
    console.log('Use one of these URLs in TCGField (WS / ESP32) and ESP32 SET_WS:');
    for (const u of urls) console.log(`  ${u}`);
  } else {
    console.log(`  ws://localhost:${PORT}/ws`);
  }
  console.log('');
});
