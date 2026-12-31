import type { SyncMessage, SyncMode } from '../types';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error';

export type MessageHandler = (msg: SyncMessage) => void;
export type StatusHandler = (status: ConnectionStatus, detail?: string) => void;

export interface RoomTransport {
  readonly kind: SyncMode;
  readonly status: ConnectionStatus;
  send(msg: SyncMessage): void;
  onMessage(handler: MessageHandler): () => void;
  onStatus(handler: StatusHandler): () => void;
  disconnect(): void;
}

class BaseTransport {
  protected messageHandlers = new Set<MessageHandler>();
  protected statusHandlers = new Set<StatusHandler>();
  protected _status: ConnectionStatus = 'idle';

  get status(): ConnectionStatus {
    return this._status;
  }

  protected emitMessage(msg: SyncMessage): void {
    for (const h of this.messageHandlers) h(msg);
  }

  protected setStatus(status: ConnectionStatus, detail?: string): void {
    this._status = status;
    for (const h of this.statusHandlers) h(status, detail);
  }

  onMessage(handler: MessageHandler): () => void {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  onStatus(handler: StatusHandler): () => void {
    this.statusHandlers.add(handler);
    return () => this.statusHandlers.delete(handler);
  }
}

/**
 * Same-device multi-tab transport using BroadcastChannel.
 * Ideal for instant split-tab testing on one laptop/desktop.
 */
export class SameDeviceTransport extends BaseTransport implements RoomTransport {
  readonly kind: SyncMode = 'local';
  private channel: BroadcastChannel;

  constructor(roomCode: string) {
    super();
    this.channel = new BroadcastChannel(`tcgfield-room-${roomCode.toUpperCase()}`);
    this.channel.onmessage = (event: MessageEvent<SyncMessage>) => {
      if (event.data && typeof event.data === 'object' && 'type' in event.data) {
        this.emitMessage(event.data);
      }
    };
    this.setStatus('connected', `Local room ${roomCode.toUpperCase()} ready (open a 2nd tab to sync).`);
  }

  send(msg: SyncMessage): void {
    this.channel.postMessage(msg);
  }

  disconnect(): void {
    this.channel.close();
    this.setStatus('disconnected', 'Local channel closed.');
  }
}

/**
 * Serverless local-Wi-Fi direct phone-to-phone transport via WebRTC DataChannel.
 * Uses compact SDP offer/answer strings exchanged via QR code or copy/paste —
 * zero internet relay server required!
 */
export class DirectP2PTransport extends BaseTransport implements RoomTransport {
  readonly kind: SyncMode = 'p2p';
  readonly internetMode: boolean;
  private pc: RTCPeerConnection;
  private dc: RTCDataChannel | null = null;

  constructor(internetMode = false) {
    super();
    this.internetMode = internetMode;
    // Local Bridge mode stays strictly LAN/host-only; Online mode adds public STUN servers.
    const iceServers: RTCIceServer[] = internetMode
      ? [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }]
      : [];
    this.pc = new RTCPeerConnection({ iceServers });
    this.pc.onconnectionstatechange = () => {
      const state = this.pc.connectionState;
      if (state === 'connected') {
        this.setStatus(
          'connected',
          internetMode ? 'Online P2P link active (STUN).' : 'Direct LAN Bridge link active.',
        );
      } else if (state === 'connecting' || state === 'new') {
        this.setStatus('connecting', internetMode ? 'Negotiating online link...' : 'Negotiating direct link...');
      } else if (state === 'failed') {
        this.setStatus(
          'error',
          internetMode
            ? 'Online P2P failed (strict NAT). Try WebSocket relay mode.'
            : 'P2P connection failed. Ensure both phones share Wi-Fi.',
        );
      } else if (state === 'disconnected' || state === 'closed') {
        this.setStatus('disconnected', 'Direct link closed.');
      }
    };
    this.setStatus(
      'idle',
      internetMode
        ? 'Ready to exchange online P2P pairing codes.'
        : 'Ready to create or accept a direct LAN pairing code.',
    );
  }

  private waitForIceGathering(timeoutMs = 2500): Promise<void> {
    if (this.pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const timer = window.setTimeout(cleanup, timeoutMs);
      const onChange = () => {
        if (this.pc.iceGatheringState === 'complete') cleanup();
      };
      function cleanup() {
        window.clearTimeout(timer);
        resolve();
      }
      this.pc.addEventListener('icegatheringstatechange', onChange);
      // Remove listener cleanly when done
      window.setTimeout(() => this.pc.removeEventListener('icegatheringstatechange', onChange), timeoutMs + 50);
    });
  }

  private bindDataChannel(channel: RTCDataChannel): void {
    this.dc = channel;
    channel.onopen = () => this.setStatus('connected', 'Direct P2P DataChannel open.');
    channel.onclose = () => this.setStatus('disconnected', 'Direct P2P DataChannel closed.');
    channel.onerror = () => this.setStatus('error', 'DataChannel error.');
    channel.onmessage = (event: MessageEvent<string>) => {
      try {
        const msg = JSON.parse(event.data) as SyncMessage;
        this.emitMessage(msg);
      } catch {
        // Ignore malformed packets
      }
    };
  }

  private static bytesToBase64Url(bytes: Uint8Array): string {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  private static base64UrlToBytes(str: string): Uint8Array {
    const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
    const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  private static async encodeSignal(desc: RTCSessionDescriptionInit): Promise<string> {
    const json = JSON.stringify({ t: desc.type, s: desc.sdp });
    if (typeof CompressionStream !== 'undefined') {
      try {
        const stream = new Blob([json])
          .stream()
          .pipeThrough(new CompressionStream('deflate-raw'));
        const buf = new Uint8Array(await new Response(stream).arrayBuffer());
        return `z:${DirectP2PTransport.bytesToBase64Url(buf)}`;
      } catch {
        // Fall through to legacy uncompressed encoding
      }
    }
    return btoa(json);
  }

  private static async decodeSignal(token: string): Promise<RTCSessionDescriptionInit> {
    const trimmed = token.trim();
    let json: string;
    if (trimmed.startsWith('z:')) {
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('This browser cannot decode compressed pairing links.');
      }
      const bytes = DirectP2PTransport.base64UrlToBytes(trimmed.slice(2));
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const stream = new Blob([copy])
        .stream()
        .pipeThrough(new DecompressionStream('deflate-raw'));
      json = await new Response(stream).text();
    } else {
      json = atob(trimmed);
    }
    const raw = JSON.parse(json) as { t?: RTCSdpType; s?: string };
    if (!raw.t || !raw.s) throw new Error('Invalid pairing code.');
    return { type: raw.t, sdp: raw.s };
  }

  async createHostOffer(): Promise<string> {
    this.setStatus('connecting', 'Creating direct offer...');
    const channel = this.pc.createDataChannel('tcgfield', { ordered: true });
    this.bindDataChannel(channel);
    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    await this.waitForIceGathering();
    if (!this.pc.localDescription) throw new Error('Could not gather local network candidates.');
    return await DirectP2PTransport.encodeSignal(this.pc.localDescription);
  }

  async acceptOfferAndCreateAnswer(offerToken: string): Promise<string> {
    this.setStatus('connecting', 'Joining host directly...');
    this.pc.ondatachannel = (event) => this.bindDataChannel(event.channel);
    const offerDesc = await DirectP2PTransport.decodeSignal(offerToken);
    await this.pc.setRemoteDescription(offerDesc);
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    await this.waitForIceGathering();
    if (!this.pc.localDescription) throw new Error('Could not create P2P answer.');
    return await DirectP2PTransport.encodeSignal(this.pc.localDescription);
  }

  async acceptAnswer(answerToken: string): Promise<void> {
    const answerDesc = await DirectP2PTransport.decodeSignal(answerToken);
    await this.pc.setRemoteDescription(answerDesc);
  }

  send(msg: SyncMessage): void {
    if (this.dc && this.dc.readyState === 'open') {
      this.dc.send(JSON.stringify(msg));
    }
  }

  disconnect(): void {
    this.dc?.close();
    this.pc.close();
    this.setStatus('disconnected', 'Direct link closed.');
  }
}

/**
 * WebSocket transport for LAN relay servers, Cloudflare Workers / PartyKit,
 * and the optional Tier 3 ESP32-S3 Duel Console (`esp32-pad`).
 */
export class WebSocketTransport extends BaseTransport implements RoomTransport {
  readonly kind: SyncMode = 'ws';
  private ws: WebSocket;

  constructor(url: string, roomCode: string) {
    super();
    const target = url.includes('room=')
      ? url
      : `${url}${url.includes('?') ? '&' : '?'}room=${encodeURIComponent(roomCode.toUpperCase())}`;
    this.setStatus('connecting', `Connecting to ${target}...`);
    this.ws = new WebSocket(target);
    this.ws.onopen = () => this.setStatus('connected', `WebSocket connected (${roomCode.toUpperCase()}).`);
    this.ws.onclose = () => this.setStatus('disconnected', 'WebSocket closed.');
    this.ws.onerror = () => this.setStatus('error', 'WebSocket error — check URL and relay server.');
    this.ws.onmessage = (event: MessageEvent<string>) => {
      try {
        const msg = JSON.parse(event.data) as SyncMessage;
        this.emitMessage(msg);
      } catch {
        // Ignore malformed packets
      }
    };
  }

  send(msg: SyncMessage): void {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  disconnect(): void {
    this.ws.close();
    this.setStatus('disconnected', 'WebSocket disconnected.');
  }
}
