import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import type { ConnectionStatus } from '../sync/transport';
import type { PlayerId } from '../types';

interface QuickInviteDialogProps {
  open: boolean;
  onClose: () => void;
  roomCode: string;
  onNewRoomCode: () => void;
  wsUrl: string;
  gameId: string;
  gameName: string;
  player: PlayerId;
  connectionStatus: ConnectionStatus;
  onOpenAdvancedPairing: () => void;
}

export function QuickInviteDialog({
  open,
  onClose,
  roomCode,
  onNewRoomCode,
  wsUrl,
  gameId,
  gameName,
  player,
  connectionStatus,
  onOpenAdvancedPairing,
}: QuickInviteDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const lastAnnouncementRef = useRef('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [copyAnnouncement, setCopyAnnouncement] = useState('');

  const otherSeat: PlayerId = player === 'p1' ? 'p2' : 'p1';
  const joinUrl = (() => {
    if (typeof window === 'undefined') return '';
    const trimmedWs = wsUrl.trim();
    const u = new URL(window.location.href);
    u.search = '';
    u.searchParams.set('room', roomCode);
    u.searchParams.set('seat', otherSeat);
    u.searchParams.set('game', gameId);
    u.searchParams.set('mode', 'ws');
    if (trimmedWs) {
      u.searchParams.set('ws', trimmedWs);
    }
    u.searchParams.set('online', '1');
    return u.toString();
  })();

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);

  useEffect(() => {
    if (!open || !joinUrl) {
      setQrDataUrl('');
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
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [joinUrl, open]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const reportCopy = (ok: boolean) => {
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    let msg = ok ? 'Copied' : 'Copy failed';
    if (msg === lastAnnouncementRef.current) msg += '\u00A0';
    lastAnnouncementRef.current = msg;
    setCopyState(ok ? 'copied' : 'failed');
    setCopyAnnouncement('');
    requestAnimationFrame(() => setCopyAnnouncement(msg));
    copyTimerRef.current = window.setTimeout(() => {
      setCopyState('idle');
      setCopyAnnouncement('');
    }, 2000);
  };

  const handleCopyInvite = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      reportCopy(true);
    } catch {
      reportCopy(false);
    }
  };

  const handleShare = async () => {
    if (!canShare || !joinUrl) return;
    try {
      await navigator.share({
        title: 'Join my TCGField match',
        text: `Join room ${roomCode}`,
        url: joinUrl,
      });
    } catch {
      // User cancelled share sheet or platform rejected
    }
  };

  const statusLabel =
    connectionStatus === 'connected'
      ? 'LINKED'
      : connectionStatus === 'connecting'
        ? 'CONNECTING'
        : 'CLOUD RELAY';

  return (
    <dialog
      ref={dialogRef}
      className="tcg-dialog quick-invite-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="dialog-head">
        <div>
          <div className="eyebrow">
            INVITE FRIEND // SEAT {otherSeat.toUpperCase()}
          </div>
          <h2>{gameName}</h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close invite dialog">
          ×
        </button>
      </div>

      <div className="quick-invite-body">
        <div className="quick-invite-meta">
          <span className={`conn-chip ${connectionStatus}`}>
            <span className={`status-dot ${connectionStatus}`} aria-hidden="true" />
            {statusLabel}
          </span>
          <span className="rack-index">1-SCAN HANDHELD JOIN</span>
        </div>

        <div className="quick-invite-room-row">
          <div>
            <div className="eyebrow" style={{ marginBottom: 2 }}>ROOM CODE</div>
            <div className="quick-invite-code">{roomCode}</div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onNewRoomCode}>
            NEW CODE
          </button>
        </div>

        <div className="quick-invite-qr-frame">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt="Scan to join TCGField match" width={184} height={184} />
          ) : (
            <span className="muted-note">Generating QR…</span>
          )}
        </div>

        <div className="quick-invite-actions">
          <span className="copy-wrap">
            <button
              type="button"
              className="btn btn-primary"
              data-copied={copyState === 'copied' ? '' : undefined}
              data-failed={copyState === 'failed' ? '' : undefined}
              onClick={() => void handleCopyInvite()}
            >
              {copyState === 'copied' ? 'COPIED LINK ✓' : 'COPY INVITE LINK'}
            </button>
            <span
              className={`copy-status-pill ${copyAnnouncement ? 'visible' : ''} ${copyState === 'failed' ? 'failed' : ''}`}
              role="status"
            >
              {copyAnnouncement}
            </span>
          </span>

          {canShare && (
            <button type="button" className="btn" onClick={() => void handleShare()}>
              SHARE…
            </button>
          )}
        </div>

        <div className="quick-invite-footer">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              onClose();
              onOpenAdvancedPairing();
            }}
          >
            ADVANCED PAIRING / ESP32
          </button>
        </div>
      </div>
    </dialog>
  );
}
