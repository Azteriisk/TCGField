import 'esp-web-tools';
import QRCode from 'qrcode';
import { createElement, useCallback, useEffect, useRef, useState } from 'react';
import { DirectP2PTransport, type ConnectionStatus } from '../sync/transport';
import type { PlayerId, SyncMode } from '../types';

interface DetectedBarcodeLike {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcodeLike[]>;
}

type BarcodeDetectorCtor = new (opts?: { formats?: string[] }) => BarcodeDetectorLike;

interface PairingDialogProps {
  open: boolean;
  onClose: () => void;
  syncMode: SyncMode;
  onSyncModeChange: (mode: SyncMode) => void;
  roomCode: string;
  onRoomCodeChange: (code: string) => void;
  wsUrl: string;
  onWsUrlChange: (url: string) => void;
  gameId: string;
  player: PlayerId;
  internetMode?: boolean;
  initialOfferToken?: string;
  connectionStatus: ConnectionStatus;
  statusDetail: string;
  onConnectLocal: () => void;
  onConnectWs: () => void;
  onAttachP2P: (transport: DirectP2PTransport) => void;
}

export function PairingDialog({
  open,
  onClose,
  syncMode,
  onSyncModeChange,
  roomCode,
  onRoomCodeChange,
  wsUrl,
  onWsUrlChange,
  gameId,
  player,
  internetMode = false,
  initialOfferToken = '',
  connectionStatus,
  statusDetail,
  onConnectLocal,
  onConnectWs,
  onAttachP2P,
}: PairingDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const p2pRef = useRef<DirectP2PTransport | null>(null);
  const qrVideoRef = useRef<HTMLVideoElement | null>(null);
  const qrStreamRef = useRef<MediaStream | null>(null);
  const qrTimerRef = useRef<number | null>(null);
  const [p2pRole, setP2pRole] = useState<'host' | 'join'>('host');
  const [localToken, setLocalToken] = useState('');
  const [remoteToken, setRemoteToken] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [joinQrDataUrl, setJoinQrDataUrl] = useState('');
  const [qrScanActive, setQrScanActive] = useState(false);
  const [p2pMessage, setP2pMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedJoin, setCopiedJoin] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Browser Web Serial ESP32-S3 Wi-Fi & Room setup
  const [espSsid, setEspSsid] = useState('');
  const [espPass, setEspPass] = useState('');
  const [espBusy, setEspBusy] = useState(false);
  const [espStatus, setEspStatus] = useState('');
  const webSerialSupported = typeof navigator !== 'undefined' && 'serial' in navigator;

  const sendEsp32UsbCommands = async (commands: string[]) => {
    const serialApi = (
      navigator as unknown as {
        serial?: {
          requestPort: () => Promise<{
            open: (opts: { baudRate: number }) => Promise<void>;
            close: () => Promise<void>;
            writable: WritableStream<Uint8Array> | null;
            readable: ReadableStream<Uint8Array> | null;
          }>;
        };
      }
    ).serial;
    if (!serialApi) {
      setEspStatus('Web Serial requires Chrome or Edge on desktop.');
      return;
    }
    setEspBusy(true);
    setEspStatus('Select your ESP32-S3 serial port (UART / CH343 / CP210x)…');
    let port: Awaited<ReturnType<typeof serialApi.requestPort>> | null = null;
    try {
      port = await serialApi.requestPort();
      await port.open({ baudRate: 115200 });
      const writer = port.writable?.getWriter();
      const encoder = new TextEncoder();
      if (writer) {
        try {
          for (const cmd of commands) {
            await writer.write(encoder.encode(`${cmd}\n`));
            await new Promise((r) => window.setTimeout(r, 220));
          }
        } finally {
          writer.releaseLock();
        }
      }
      // Read reply lines briefly (~2.2s)
      let log = '';
      if (port.readable) {
        const reader = port.readable.getReader();
        const decoder = new TextDecoder();
        const timer = window.setTimeout(() => {
          void reader.cancel().catch(() => {});
        }, 2200);
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value) log += decoder.decode(value, { stream: true });
          }
        } catch {
          // cancelled after timeout
        } finally {
          window.clearTimeout(timer);
          reader.releaseLock();
        }
      }
      const lines = log
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const statusLine = lines.find((l) => l.startsWith('[STATUS]')) ?? lines[lines.length - 1];
      setEspStatus(statusLine || 'Sent to ESP32-S3! Watch the onboard RGB LED turn emerald.');
      setEspPass('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'USB serial setup cancelled.';
      setEspStatus(msg);
    } finally {
      if (port) {
        try {
          await port.close();
        } catch {
          // ignore close error
        }
      }
      setEspBusy(false);
    }
  };

  const handleSaveEsp32Wifi = async () => {
    const trimmed = wsUrl.trim();
    const isWss = trimmed.toLowerCase().startsWith('wss://');
    let host = '192.168.1.50';
    let portNum = isWss ? '443' : '8787';
    try {
      const parsed = new URL(trimmed);
      host = parsed.hostname || host;
      portNum = parsed.port || (parsed.protocol === 'wss:' ? '443' : '8787');
    } catch {
      const cleaned = trimmed.replace(/^wss?:\/\//i, '').split('/')[0];
      const [h, p] = cleaned.split(':');
      if (h) host = h;
      if (p) portNum = p;
    }
    const cmds: string[] = [];
    if (espSsid.trim()) {
      cmds.push(`SET_WIFI ${espSsid.trim()}|${espPass}`);
    }
    cmds.push(`SET_WS ${host} ${portNum} ${roomCode.trim().toUpperCase() || 'DUEL-4821'}`);
    cmds.push('STATUS');
    await sendEsp32UsbCommands(cmds);
  };

  // Auto-switch to Join with prefilled offer token when opening a shared invite link
  useEffect(() => {
    if (open && initialOfferToken.trim()) {
      setP2pRole('join');
      setRemoteToken(initialOfferToken.trim());
      setP2pMessage('Invite offer loaded! Tap "2. Generate Answer Code" to join.');
    }
  }, [initialOfferToken, open]);

  const inviteUrl = (() => {
    if (typeof window === 'undefined' || !localToken || p2pRole !== 'host') return '';
    const u = new URL(window.location.href.split('?')[0]);
    u.searchParams.set('join', roomCode.toUpperCase());
    u.searchParams.set('seat', 'p2');
    u.searchParams.set('game', gameId);
    u.searchParams.set('mode', 'p2p');
    u.searchParams.set('online', internetMode ? '1' : '0');
    u.searchParams.set('offer', localToken);
    return u.toString();
  })();

  const shareInviteLink = async () => {
    if (!inviteUrl) return;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Join TCGField Room ${roomCode}`,
          text: `Accept my 1v1 duel invite in room ${roomCode}!`,
          url: inviteUrl,
        });
        return;
      } catch {
        // User cancelled or share failed; fall back to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 1800);
    } catch {
      // Clipboard may be blocked on plain HTTP
    }
  };

  const otherSeat: PlayerId = player === 'p1' ? 'p2' : 'p1';
  const joinUrl = (() => {
    if (typeof window === 'undefined') return '';
    const u = new URL(window.location.href.split('?')[0]);
    u.searchParams.set('room', roomCode.toUpperCase());
    u.searchParams.set('seat', otherSeat);
    u.searchParams.set('game', gameId);
    u.searchParams.set('mode', syncMode === 'ws' ? 'ws' : 'local');
    if (syncMode === 'ws' && wsUrl.trim()) {
      u.searchParams.set('ws', wsUrl.trim());
    }
    return u.toString();
  })();

  useEffect(() => {
    if (!open || syncMode === 'p2p' || !joinUrl) {
      setJoinQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(joinUrl, {
      margin: 2,
      width: 220,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setJoinQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setJoinQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [joinUrl, open, syncMode]);

  const copyJoinLink = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopiedJoin(true);
      window.setTimeout(() => setCopiedJoin(false), 1600);
    } catch {
      // Clipboard may be blocked on plain HTTP
    }
  };

  const stopQrScanner = useCallback(() => {
    if (qrTimerRef.current !== null) {
      window.clearInterval(qrTimerRef.current);
      qrTimerRef.current = null;
    }
    if (qrStreamRef.current) {
      for (const track of qrStreamRef.current.getTracks()) track.stop();
      qrStreamRef.current = null;
    }
    if (qrVideoRef.current) {
      qrVideoRef.current.srcObject = null;
    }
    setQrScanActive(false);
  }, []);

  const toggleQrScanner = useCallback(async () => {
    if (qrScanActive) {
      stopQrScanner();
      return;
    }
    const Ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
    if (!Ctor) {
      setP2pMessage('Live QR scan is unavailable in this browser — use copy/paste or a phone camera.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setP2pMessage('Camera unavailable — paste the pairing code instead.');
      return;
    }
    try {
      const detector = new Ctor({ formats: ['qr_code'] });
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      qrStreamRef.current = stream;
      setQrScanActive(true);
      window.setTimeout(() => {
        if (qrVideoRef.current && qrStreamRef.current) {
          qrVideoRef.current.srcObject = qrStreamRef.current;
          void qrVideoRef.current.play();
        }
      }, 40);
      setP2pMessage('Point camera at the other phone’s pairing QR code...');
      qrTimerRef.current = window.setInterval(() => {
        const video = qrVideoRef.current;
        if (!video || video.readyState < 2) return;
        detector
          .detect(video)
          .then((codes) => {
            const val = codes.find((c) => c.rawValue)?.rawValue?.trim();
            if (val) {
              setRemoteToken(val);
              stopQrScanner();
              setP2pMessage('QR code scanned! Tap the button below to complete pairing.');
            }
          })
          .catch(() => {
            // Keep scanning quietly
          });
      }, 260);
    } catch {
      stopQrScanner();
      setP2pMessage('Camera permission denied — paste the pairing code instead.');
    }
  }, [qrScanActive, stopQrScanner]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Progressive-enhancement light dismiss fallback for browsers lacking closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      stopQrScanner();
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    let cleanupPointer = () => {};
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) dialog.close();
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupPointer = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupPointer();
      stopQrScanner();
    };
  }, [onClose, stopQrScanner]);

  useEffect(() => {
    if (!localToken) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(localToken, {
      margin: 2,
      width: 240,
      errorCorrectionLevel: 'L',
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [localToken]);

  const handleCreateOffer = async () => {
    try {
      setP2pMessage(internetMode ? 'Gathering online STUN candidates...' : 'Gathering local network candidates...');
      const transport = new DirectP2PTransport(internetMode);
      p2pRef.current = transport;
      onAttachP2P(transport);
      const token = await transport.createHostOffer();
      setLocalToken(token);
      setP2pMessage('Share this code (or QR) with Player 2, then paste their Answer below.');
    } catch (err) {
      setP2pMessage(err instanceof Error ? err.message : 'Failed to create offer.');
    }
  };

  const handleAcceptAnswer = async () => {
    if (!p2pRef.current || !remoteToken.trim()) return;
    try {
      await p2pRef.current.acceptAnswer(remoteToken);
      setP2pMessage('Answer accepted — connecting directly over local Wi-Fi!');
    } catch (err) {
      setP2pMessage(err instanceof Error ? err.message : 'Invalid answer code.');
    }
  };

  const handleJoinOffer = async () => {
    if (!remoteToken.trim()) return;
    try {
      setP2pMessage(internetMode ? 'Building online Answer code...' : 'Building direct Answer code...');
      const transport = new DirectP2PTransport(internetMode);
      p2pRef.current = transport;
      onAttachP2P(transport);
      const answerToken = await transport.acceptOfferAndCreateAnswer(remoteToken);
      setLocalToken(answerToken);
      setP2pMessage('Send this Answer code back to Player 1 to complete the link.');
    } catch (err) {
      setP2pMessage(err instanceof Error ? err.message : 'Invalid offer code.');
    }
  };

  const copyToken = async () => {
    if (!localToken) return;
    try {
      await navigator.clipboard.writeText(localToken);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be blocked on plain HTTP
    }
  };

  return (
    <dialog
      ref={dialogRef}
      id="pairing-dialog"
      aria-labelledby="pairing-title"
      className="tcg-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-header">
        <div className="row-gap wrap">
          <h1 id="pairing-title">Connect Phones</h1>
          <span className="badge">{internetMode ? 'INTERNET STUN P2P' : 'LAN BRIDGE P2P'}</span>
        </div>
        <form method="dialog">
          <button type="submit" className="btn btn-ghost" autoFocus>
            Close
          </button>
        </form>
      </div>

      <p className="status-line">
        <span className={`dot dot-${connectionStatus}`} />
        <span>{statusDetail || connectionStatus}</span>
      </p>

      <div className="segmented" role="tablist" aria-label="Sync mode">
        <button
          type="button"
          className={syncMode === 'p2p' ? 'seg active' : 'seg'}
          onClick={() => onSyncModeChange('p2p')}
        >
          Direct P2P (No Server)
        </button>
        <button
          type="button"
          className={syncMode === 'local' ? 'seg active' : 'seg'}
          onClick={() => onSyncModeChange('local')}
        >
          2-Tab Local Test
        </button>
        <button
          type="button"
          className={syncMode === 'ws' ? 'seg active' : 'seg'}
          onClick={() => onSyncModeChange('ws')}
        >
          WebSocket / ESP32
        </button>
      </div>

      {syncMode === 'p2p' && (
        <div className="dialog-section">
          <p className="muted-note">
            Pairs both phones directly over local Wi-Fi using WebRTC DataChannels. Zero internet relay server required.
          </p>
          <div className="row-gap">
            <button
              type="button"
              className={p2pRole === 'host' ? 'btn btn-primary' : 'btn'}
              onClick={() => {
                stopQrScanner();
                setP2pRole('host');
                setLocalToken('');
                setRemoteToken('');
                setP2pMessage('');
              }}
            >
              Host (Player 1)
            </button>
            <button
              type="button"
              className={p2pRole === 'join' ? 'btn btn-primary' : 'btn'}
              onClick={() => {
                stopQrScanner();
                setP2pRole('join');
                setLocalToken('');
                setRemoteToken('');
                setP2pMessage('');
              }}
            >
              Join (Player 2)
            </button>
          </div>

          {p2pRole === 'host' ? (
            <div className="stack">
              <button type="button" className="btn btn-primary" onClick={() => void handleCreateOffer()}>
                1. Generate Host Offer Code
              </button>
              {localToken && (
                <div className="stack">
                  <div className="row-between wrap" style={{ gap: 6 }}>
                    <span className="label">Offer Code (compressed)</span>
                    <div className="row-gap" style={{ gap: 6 }}>
                      <button type="button" className="btn btn-sm btn-primary" onClick={() => void shareInviteLink()}>
                        {copiedInvite ? 'Link Copied!' : 'Share Invite Link'}
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => void copyToken()}>
                        {copied ? 'Copied!' : 'Copy Offer'}
                      </button>
                    </div>
                  </div>
                  <textarea readOnly className="code-box" value={localToken} rows={3} />
                  {qrDataUrl && <img src={qrDataUrl} alt="WebRTC offer QR code" className="qr-preview" />}
                </div>
              )}
              <div className="stack">
                <div className="row-between">
                  <span className="label">2. Paste or Scan Player 2 Answer Code</span>
                  <button
                    type="button"
                    className={qrScanActive ? 'btn btn-sm btn-active' : 'btn btn-sm'}
                    onClick={() => void toggleQrScanner()}
                  >
                    {qrScanActive ? 'Stop Camera' : 'Scan QR'}
                  </button>
                </div>
                {qrScanActive && (
                  <video ref={qrVideoRef} muted playsInline className="qr-video" />
                )}
                <textarea
                  className="code-box"
                  value={remoteToken}
                  onChange={(e) => setRemoteToken(e.target.value)}
                  placeholder="Paste answer token here..."
                  rows={2}
                />
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!localToken || !remoteToken.trim()}
                onClick={() => void handleAcceptAnswer()}
              >
                Complete Direct Link
              </button>
            </div>
          ) : (
            <div className="stack">
              <div className="stack">
                <div className="row-between">
                  <span className="label">1. Paste or Scan Host Offer Code</span>
                  <button
                    type="button"
                    className={qrScanActive ? 'btn btn-sm btn-active' : 'btn btn-sm'}
                    onClick={() => void toggleQrScanner()}
                  >
                    {qrScanActive ? 'Stop Camera' : 'Scan QR'}
                  </button>
                </div>
                {qrScanActive && (
                  <video ref={qrVideoRef} muted playsInline className="qr-video" />
                )}
                <textarea
                  className="code-box"
                  value={remoteToken}
                  onChange={(e) => setRemoteToken(e.target.value)}
                  placeholder="Paste offer token from Player 1..."
                  rows={2}
                />
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!remoteToken.trim()}
                onClick={() => void handleJoinOffer()}
              >
                2. Generate Answer Code
              </button>
              {localToken && (
                <div className="stack">
                  <div className="row-between">
                    <span className="label">Answer Code (send to Host)</span>
                    <button type="button" className="btn btn-sm" onClick={() => void copyToken()}>
                      {copied ? 'Copied!' : 'Copy Answer'}
                    </button>
                  </div>
                  <textarea readOnly className="code-box" value={localToken} rows={3} />
                  {qrDataUrl && <img src={qrDataUrl} alt="WebRTC answer QR code" className="qr-preview" />}
                </div>
              )}
            </div>
          )}

          {p2pMessage && <p className="muted-note">{p2pMessage}</p>}
        </div>
      )}

      {syncMode === 'local' && (
        <div className="dialog-section stack">
          <p className="muted-note">
            Uses <code>BroadcastChannel</code> so two browser tabs on this device stay in sync instantly.
          </p>
          <label className="stack">
            <span className="label">Room Code</span>
            <input
              type="text"
              className="text-input"
              value={roomCode}
              onChange={(e) => onRoomCodeChange(e.target.value.toUpperCase())}
              maxLength={12}
            />
          </label>
          <button type="button" className="btn btn-primary" onClick={onConnectLocal}>
            Activate Local Room
          </button>
          {joinQrDataUrl && (
            <div className="dialog-section stack">
              <div className="row-between">
                <span className="label">Quick Join Link ({otherSeat.toUpperCase()})</span>
                <button type="button" className="btn btn-sm" onClick={() => void copyJoinLink()}>
                  {copiedJoin ? 'Copied!' : 'Copy Link'}
                </button>
              </div>
              <img src={joinQrDataUrl} alt="Quick join room QR code" className="qr-preview" />
              <p className="muted-note">
                Scan on a second tab/device to open straight into room <code>{roomCode}</code> as{' '}
                <strong>{otherSeat.toUpperCase()}</strong>.
              </p>
            </div>
          )}
        </div>
      )}

      {syncMode === 'ws' && (
        <div className="dialog-section stack">
          <div className="row-between wrap" style={{ gap: 6 }}>
            <span className="badge">
              {wsUrl.trim().toLowerCase().startsWith('wss://') ? 'CLOUD WSS://' : 'LAN WS://'}
            </span>
            <div className="row-gap" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onWsUrlChange('wss://tcgfield-relay.azteriisk.workers.dev/ws')}
              >
                Use Cloud Relay
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onWsUrlChange('ws://localhost:8787/ws')}
              >
                Use Local LAN
              </button>
            </div>
          </div>
          <p className="muted-note">
            Use a free Cloudflare Workers <code>wss://</code> relay (see <code>relay-worker/</code>) so phones &amp; ESP32-S3 pair directly with zero PC needed — or use <code>node firmware/relay.mjs</code> on local Wi-Fi.
          </p>
          <label className="stack">
            <span className="label">WebSocket Server URL</span>
            <input
              type="url"
              className="text-input"
              value={wsUrl}
              onChange={(e) => onWsUrlChange(e.target.value)}
              placeholder="wss://tcgfield-relay.azteriisk.workers.dev/ws"
            />
          </label>
          <label className="stack">
            <span className="label">Room Code</span>
            <input
              type="text"
              className="text-input"
              value={roomCode}
              onChange={(e) => onRoomCodeChange(e.target.value.toUpperCase())}
              maxLength={12}
            />
          </label>
          <button type="button" className="btn btn-primary" onClick={onConnectWs}>
            Connect WebSocket
          </button>

          <details className="fx-details">
            <summary className="fx-summary">Configure ESP32-S3 Wi-Fi &amp; Room (USB)</summary>
            <div className="fx-body stack">
              <div className="row-between wrap" style={{ gap: 8, paddingBottom: 8, borderBottom: '1px solid rgba(245,242,234,0.12)' }}>
                <span className="muted-note">
                  <strong>Step 1 (First Time):</strong> Flash firmware straight from Chrome/Edge — no PlatformIO needed.
                </span>
                {createElement(
                  'esp-web-install-button',
                  { manifest: '/firmware/manifest.json' },
                  <button type="button" slot="activate" className="btn btn-sm">
                    Install / Update ESP32-S3 Firmware (USB)
                  </button>,
                )}
              </div>
              <p className="muted-note">
                Three ways to set or update Wi-Fi: (1) right here over USB in Chrome/Edge, (2) phone-only via{' '}
                <strong>TCGField-Setup</strong> AP (hold <code>BOOT</code> 3s) or <code>http://&lt;ESP32_IP&gt;/</code>,
                or (3) <code>python firmware/setup_console.py</code>.
              </p>
              <label className="stack">
                <span className="label">2.4 GHz Wi-Fi SSID</span>
                <input
                  type="text"
                  className="text-input"
                  value={espSsid}
                  onChange={(e) => setEspSsid(e.target.value)}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="Leave blank to keep saved Wi-Fi"
                />
              </label>
              <label className="stack">
                <span className="label">Wi-Fi Password</span>
                <input
                  type="password"
                  className="text-input"
                  value={espPass}
                  onChange={(e) => setEspPass(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Stored only in ESP32 NVS flash"
                />
              </label>
              <div className="row-gap wrap">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!webSerialSupported || espBusy}
                  onClick={() => void handleSaveEsp32Wifi()}
                >
                  {espBusy ? 'Sending…' : 'Save Wi-Fi & Room to ESP32 (USB)'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={!webSerialSupported || espBusy}
                  onClick={() => void sendEsp32UsbCommands(['WIFI_PORTAL', 'STATUS'])}
                >
                  Open Setup Wi-Fi AP
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={!webSerialSupported || espBusy}
                  onClick={() => void sendEsp32UsbCommands(['RESET_WIFI', 'STATUS'])}
                >
                  Reset Wi-Fi
                </button>
              </div>
              {!webSerialSupported && (
                <p className="muted-note">
                  Web Serial isn&apos;t supported in this browser — use Chrome/Edge, the{' '}
                  <strong>TCGField-Setup</strong> Wi-Fi portal, or <code>setup_console.py</code>.
                </p>
              )}
              {espStatus && <p className="muted-note">{espStatus}</p>}
            </div>
          </details>

          {joinQrDataUrl && (
            <div className="dialog-section stack">
              <div className="row-between">
                <span className="label">One-Scan Join QR for {otherSeat.toUpperCase()}</span>
                <button type="button" className="btn btn-sm" onClick={() => void copyJoinLink()}>
                  {copiedJoin ? 'Copied!' : 'Copy Link'}
                </button>
              </div>
              <img src={joinQrDataUrl} alt="One-scan WebSocket room join QR code" className="qr-preview" />
              <p className="muted-note">
                One camera scan opens Player 2 straight into room <code>{roomCode}</code>, seat{' '}
                <strong>{otherSeat.toUpperCase()}</strong>, with your game and WebSocket relay prefilled.
              </p>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
