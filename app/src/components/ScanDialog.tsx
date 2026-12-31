import { useCallback, useEffect, useRef, useState } from 'react';
import { lookupCard } from '../games/adapters';
import { findLibraryCardByVisualHash, toActiveCard } from '../library/cardLibrary';
import {
  analyzeImageFile,
  captureBurstScan,
  type ScanFrameAnalysis,
} from '../scanner/cardScanner';
import type { ActiveCard, GameConfig, LibraryCard, PlayerId } from '../types';

export interface PeerScanNotice {
  player: PlayerId;
  artScore: number;
  ts: number;
}

interface ScanDialogProps {
  open: boolean;
  onClose: () => void;
  game: GameConfig;
  player: PlayerId;
  autoTrigger: boolean;
  initialAnalysis?: ScanFrameAnalysis | null;
  peerScanResult: PeerScanNotice | null;
  onBeforeBurst: () => void;
  onAfterBurst: () => void;
  onScanFlash: () => void;
  onBroadcastScanResult: (artScore: number, matchedCardId?: string, visualHash?: string) => void;
  onSummonResolved: (card: ActiveCard) => void;
}

export function ScanDialog({
  open,
  onClose,
  game,
  player,
  autoTrigger,
  initialAnalysis = null,
  peerScanResult,
  onBeforeBurst,
  onAfterBurst,
  onScanFlash,
  onBroadcastScanResult,
  onSummonResolved,
}: ScanDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const autoRanRef = useRef(false);
  const [apply45Unwarp, setApply45Unwarp] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [analysis, setAnalysis] = useState<ScanFrameAnalysis | null>(null);
  const [visualMatch, setVisualMatch] = useState<{ card: LibraryCard; distance: number } | null>(null);
  const [cardQuery, setCardQuery] = useState('');
  const [busyLookup, setBusyLookup] = useState(false);
  const [status, setStatus] = useState('Rest your card against your 45° glass pane and tap Burst Scan.');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      autoRanRef.current = false;
    }
  }, [open]);

  // Progressive-enhancement light dismiss fallback for browsers lacking closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = '';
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
    };
  }, [onClose]);

  const handleAnalysis = useCallback(
    async (res: ScanFrameAnalysis) => {
      setAnalysis(res);
      const match = await findLibraryCardByVisualHash(game.id, res.visualHash, 12);
      setVisualMatch(match);
      onBroadcastScanResult(res.artScore, match?.card.id, res.visualHash);
      if (match) {
        setStatus(`Matched saved card "${match.card.name}" (visual delta ${match.distance}/64).`);
      } else if (res.isLikelyCardArt) {
        setStatus('Card artwork detected! Enter its name once to link it & save to your library.');
      } else {
        setStatus('Low artwork detail — looks like a card back or blank glass. Adjust card or retry.');
      }
    },
    [game.id, onBroadcastScanResult],
  );

  const runBurstScan = useCallback(async () => {
    if (scanning) return;
    setScanning(true);
    setVisualMatch(null);
    setStatus('Waking front camera for ~1s burst scan...');
    onBeforeBurst();
    try {
      const res = await captureBurstScan({
        apply45DegUnwarp: apply45Unwarp,
        durationMs: 700,
        onFlash: onScanFlash,
      });
      await handleAnalysis(res);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Camera scan failed. Try uploading a photo.');
    } finally {
      setScanning(false);
      onAfterBurst();
    }
  }, [apply45Unwarp, handleAnalysis, onAfterBurst, onBeforeBurst, onScanFlash, scanning]);

  useEffect(() => {
    if (open && initialAnalysis) {
      void handleAnalysis(initialAnalysis);
    } else if (open && autoTrigger && !autoRanRef.current) {
      autoRanRef.current = true;
      void runBurstScan();
    }
  }, [autoTrigger, handleAnalysis, initialAnalysis, open, runBurstScan]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanning(true);
    setVisualMatch(null);
    setStatus('Analyzing photo...');
    try {
      const res = await analyzeImageFile(file, apply45Unwarp);
      await handleAnalysis(res);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not read image.');
    } finally {
      setScanning(false);
    }
  };

  const handleConfirmMatch = () => {
    if (!visualMatch) return;
    const card = toActiveCard(visualMatch.card);
    onSummonResolved({
      ...card,
      visualHash: analysis?.visualHash ?? card.visualHash,
      scanThumbUrl: analysis?.previewDataUrl ?? card.scanThumbUrl,
    });
    dialogRef.current?.close();
  };

  const handleResolveByName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardQuery.trim()) return;
    setBusyLookup(true);
    setStatus('Looking up card & saving to your library...');
    try {
      const card = await lookupCard(game, cardQuery);
      onSummonResolved({
        ...card,
        visualHash: analysis?.visualHash ?? card.visualHash,
        scanThumbUrl: analysis?.previewDataUrl ?? card.scanThumbUrl,
      });
      setCardQuery('');
      dialogRef.current?.close();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Card lookup failed.');
    } finally {
      setBusyLookup(false);
    }
  };

  const recentPeer =
    peerScanResult && Date.now() - peerScanResult.ts < 5000 ? peerScanResult : null;

  return (
    <dialog
      ref={dialogRef}
      id="scan-dialog"
      aria-labelledby="scan-title"
      className="tcg-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-header">
        <h1 id="scan-title">Glass-Tap Card Scan ({player.toUpperCase()})</h1>
        <form method="dialog">
          <button type="submit" className="btn btn-ghost" autoFocus>
            Close
          </button>
        </form>
      </div>

      <p className="muted-note">{status}</p>

      <div className="row-gap wrap">
        <button
          type="button"
          className="btn btn-primary"
          disabled={scanning}
          onClick={() => void runBurstScan()}
        >
          {scanning ? 'Scanning...' : '1s Burst Scan'}
        </button>

        <label className="btn file-btn">
          Upload / Photo
          <input type="file" accept="image/*" hidden onChange={(e) => void handleFileChange(e)} />
        </label>

        <label className="check-inline">
          <input
            type="checkbox"
            checked={apply45Unwarp}
            onChange={(e) => setApply45Unwarp(e.target.checked)}
          />
          <span>45° Unwarp (1.41×)</span>
        </label>
      </div>

      {analysis && (
        <div className="dialog-section scan-preview-grid">
          <img
            src={analysis.previewDataUrl}
            alt="Unwarped card scan preview"
            className="scan-thumb"
          />
          <div className="stack grow">
            <div className="row-between">
              <span className="label">Artwork Detection</span>
              <span className={analysis.isLikelyCardArt ? 'badge badge-ok' : 'badge badge-warn'}>
                {analysis.isLikelyCardArt ? 'Card Art' : 'Back / Empty'} ({analysis.artScore}/100)
              </span>
            </div>
            <div className="score-track" aria-hidden="true">
              <div
                className={analysis.isLikelyCardArt ? 'score-fill ok' : 'score-fill warn'}
                style={{ width: `${analysis.artScore}%` }}
              />
            </div>

            {recentPeer && (
              <p className="muted-note">
                Peer {recentPeer.player.toUpperCase()} score: <strong>{recentPeer.artScore}/100</strong>{' '}
                {analysis.artScore >= recentPeer.artScore
                  ? '— your phone likely sees the card face.'
                  : '— opponent phone likely sees the card face.'}
              </p>
            )}

            {visualMatch && (
              <button
                type="button"
                className="btn btn-active"
                onClick={handleConfirmMatch}
              >
                Summon Match: {visualMatch.card.name}
              </button>
            )}
          </div>
        </div>
      )}

      <form className="dialog-section stack" onSubmit={(e) => void handleResolveByName(e)}>
        <label className="stack">
          <span className="label">Identify &amp; Save to Library ({game.name})</span>
          <div className="row-gap">
            <input
              type="text"
              className="text-input grow"
              value={cardQuery}
              onChange={(e) => setCardQuery(e.target.value)}
              placeholder={
                game.cardSource.type === 'ygoprodeck'
                  ? 'e.g. Dark Magician'
                  : game.cardSource.type === 'scryfall'
                    ? 'e.g. Lightning Bolt'
                    : game.cardSource.type === 'pokemontcg'
                      ? 'e.g. Pikachu'
                      : game.cardSource.type === 'playing-cards'
                        ? 'e.g. Ace of Spades'
                        : 'Card name'
              }
            />
            <button type="submit" className="btn btn-primary" disabled={busyLookup || !cardQuery.trim()}>
              {busyLookup ? '...' : 'Summon & Save'}
            </button>
          </div>
        </label>
        <p className="muted-note">
          Saving attaches this scan&apos;s visual hash locally so future taps recognize the card offline.
        </p>
      </form>
    </dialog>
  );
}
