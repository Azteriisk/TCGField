import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { playKeyClick, playSummon } from '../audio/sfx';
import { getQuickCards, lookupCard } from '../games/adapters';
import {
  bindOrRemapNfcUid,
  findLibraryCardByNfcUid,
  normalizeNfcUid,
  upsertScannedCard,
} from '../library/cardLibrary';
import type { ActiveCard, GameConfig, PendingNfcAssign, PlayerId } from '../types';

interface NdefReadingEventLike {
  serialNumber?: string;
}
interface NdefReaderLike {
  scan(): Promise<void>;
  onreading: ((ev: NdefReadingEventLike) => void) | null;
}
type NdefReaderCtor = new () => NdefReaderLike;

interface NfcAssignDialogProps {
  open: boolean;
  onClose: () => void;
  game: GameConfig;
  player: PlayerId;
  activeCard: ActiveCard | null;
  pending: PendingNfcAssign | null;
  onAssignedAndSummon: (card: ActiveCard, uid: string, owner: PlayerId, summon: boolean) => void;
  onLibraryChanged: () => void;
  onRequestListenUid: (listening: boolean) => void;
}

export function NfcAssignDialog({
  open,
  onClose,
  game,
  player,
  activeCard,
  pending,
  onAssignedAndSummon,
  onLibraryChanged,
  onRequestListenUid,
}: NfcAssignDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const uidInputId = useId();
  const uidHintId = useId();
  const uidErrId = useId();
  const queryInputId = useId();

  const [uid, setUid] = useState('');
  const [query, setQuery] = useState('');
  const [targetPlayer, setTargetPlayer] = useState<PlayerId>(player);
  const [listening, setListening] = useState(false);
  const [existingOwner, setExistingOwner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Tap an NFC tag on your PN532 reader or phone, or enter its UID below.');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setTargetPlayer(pending?.owner ?? player);
      if (pending?.uid) {
        const norm = normalizeNfcUid(pending.uid);
        setUid(norm);
        setExistingOwner(pending.existingCardName ?? null);
        setListening(false);
        setStatus(
          pending.existingCardName
            ? `Tag ${norm} is currently linked to "${pending.existingCardName}". Choose a card below to remap it.`
            : `Read new tag ${norm}. Pick your active card or search below to bind & summon it.`,
        );
      } else {
        setExistingOwner(null);
        setStatus('Tap a blank or existing NFC tag to read its UID, or enter a UID manually.');
      }
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
      setListening(false);
      onRequestListenUid(false);
    }
  }, [onRequestListenUid, open, pending, player]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = '';
      setListening(false);
      onRequestListenUid(false);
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
  }, [onClose, onRequestListenUid]);

  const checkExistingForUid = useCallback(
    async (raw: string) => {
      const norm = normalizeNfcUid(raw);
      if (norm.length < 4) {
        setExistingOwner(null);
        return;
      }
      const hit = await findLibraryCardByNfcUid(norm, game.id);
      setExistingOwner(hit?.name ?? null);
    },
    [game.id],
  );

  const handleToggleListen = async () => {
    playKeyClick();
    if (listening) {
      setListening(false);
      onRequestListenUid(false);
      setStatus('Stopped listening for NFC taps.');
      return;
    }
    setListening(true);
    onRequestListenUid(true);
    setStatus('Listening for next NFC tap (ESP32 PN532 or phone Web NFC)...');

    const NdefCtor = (window as unknown as { NDEFReader?: NdefReaderCtor }).NDEFReader;
    if (NdefCtor) {
      try {
        const reader = new NdefCtor();
        reader.onreading = (ev) => {
          if (ev.serialNumber) {
            const norm = normalizeNfcUid(ev.serialNumber);
            setUid(norm);
            setListening(false);
            onRequestListenUid(false);
            playKeyClick();
            void checkExistingForUid(norm);
            setStatus(`Read NFC tag ${norm}. Now select a card to assign.`);
          }
        };
        await reader.scan();
      } catch {
        setStatus('Waiting for ESP32 PN532 tap (phone Web NFC unavailable or blocked).');
      }
    }
  };

  const finalizeBind = async (card: ActiveCard, summonNow: boolean) => {
    const norm = normalizeNfcUid(uid);
    if (!norm) {
      setStatus('Tap or enter an NFC UID first before binding.');
      return;
    }
    setBusy(true);
    try {
      const saved = await upsertScannedCard(game, card, { nfcUid: norm, incrementScan: false });
      await bindOrRemapNfcUid(saved.id, norm);
      onLibraryChanged();
      playSummon();
      onAssignedAndSummon({ ...card, nfcUid: norm }, norm, targetPlayer, summonNow);
      setQuery('');
      setUid('');
      dialogRef.current?.close();
    } finally {
      setBusy(false);
    }
  };

  const handleSearchAssign = async (e: React.FormEvent, summonNow: boolean) => {
    e.preventDefault();
    const norm = normalizeNfcUid(uid);
    if (!norm) {
      setStatus('Enter or tap an NFC tag UID first.');
      document.getElementById(uidInputId)?.focus();
      return;
    }
    if (!query.trim()) {
      setStatus('Enter a card name to search & assign.');
      document.getElementById(queryInputId)?.focus();
      return;
    }
    setBusy(true);
    setStatus(`Looking up "${query.trim()}" in ${game.name}...`);
    try {
      const card = await lookupCard(game, query.trim());
      await finalizeBind(card, summonNow);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Card lookup failed.');
      setBusy(false);
    }
  };

  const quickCards = getQuickCards(game);
  const webNfcSupported = typeof window !== 'undefined' && 'NDEFReader' in window;

  return (
    <dialog
      ref={dialogRef}
      id="nfc-assign-dialog"
      aria-labelledby="nfc-assign-title"
      className="tcg-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-header">
        <h1 id="nfc-assign-title">Read &amp; Assign NFC Tag</h1>
        <form method="dialog">
          <button type="submit" className="btn btn-ghost" autoFocus>
            Close
          </button>
        </form>
      </div>

      <p className="nfc-status-banner" role="status" aria-live="polite">
        <span className={`dot ${listening ? 'dot-connecting' : uid ? 'dot-connected' : 'dot-idle'}`} />
        <span>{status}</span>
      </p>

      <div className="dialog-section stack">
        <div className="row-between wrap">
          <label htmlFor={uidInputId} className="label">
            1. Tag UID <span aria-hidden="true">*</span>
          </label>
          <span className="rack-meta">
            {webNfcSupported ? 'WEB NFC + ESP32 READY' : 'ESP32 / MANUAL UID'}
          </span>
        </div>
        <span id={uidHintId} className="muted-note">
          Format example: <code>04:AA:BB:CC:DD:EE:FF</code> (NTAG215)
        </span>
        <div className="row-gap wrap">
          <input
            id={uidInputId}
            name="nfc-uid"
            type="text"
            className="text-input grow uid-input"
            value={uid}
            onChange={(e) => {
              const v = e.target.value;
              setUid(v);
              void checkExistingForUid(v);
            }}
            required
            pattern="[0-9A-Fa-f:\-\s]{4,}"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-describedby={uidHintId}
            placeholder="04:AA:BB:CC:DD..."
            {...({ 'data-error': uidErrId } as Record<string, string>)}
          />
          <button
            type="button"
            className={listening ? 'btn btn-active' : 'btn'}
            onClick={() => void handleToggleListen()}
          >
            {listening ? 'Listening…' : 'Read Tag'}
          </button>
        </div>
        <div id={uidErrId} className="field-error-msg">
          Enter hex characters (e.g. 04:AA:BB:CC) or tap Read Tag.
        </div>
        {existingOwner && (
          <p className="muted-note">
            Currently assigned to <strong>{existingOwner}</strong> — binding a new card will remap it cleanly.
          </p>
        )}
      </div>

      {activeCard && activeCard.id !== 'hidden-card' && activeCard.id !== 'hidden-opp' && (
        <div className="dialog-section stack">
          <span className="label">2a. Quick-Bind Active Hologram</span>
          <div className="row-between wrap" style={{ gap: 8 }}>
            <div>
              <strong>{activeCard.name}</strong>
              <div className="muted-note">{game.name}</div>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !uid.trim()}
              onClick={() => void finalizeBind(activeCard, false)}
            >
              Bind to Active Card
            </button>
          </div>
        </div>
      )}

      <form
        className="dialog-section stack"
        aria-labelledby="nfc-assign-search-label"
        onSubmit={(e) => void handleSearchAssign(e, true)}
      >
        <div className="row-between wrap">
          <label id="nfc-assign-search-label" htmlFor={queryInputId} className="label">
            2{activeCard ? 'b' : ''}. Assign to Any {game.name} Card
          </label>
          <div className="segmented" style={{ flex: '0 0 auto' }}>
            <button
              type="button"
              className={targetPlayer === 'p1' ? 'seg active' : 'seg'}
              onClick={() => setTargetPlayer('p1')}
            >
              P1
            </button>
            <button
              type="button"
              className={targetPlayer === 'p2' ? 'seg active' : 'seg'}
              onClick={() => setTargetPlayer('p2')}
            >
              P2
            </button>
          </div>
        </div>
        <div className="row-gap wrap">
          <input
            id={queryInputId}
            name="card-query"
            type="text"
            className="text-input grow"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              game.cardSource.type === 'ygoprodeck'
                ? 'e.g. Mirror Force'
                : game.cardSource.type === 'scryfall'
                  ? 'e.g. Lightning Bolt'
                  : game.cardSource.type === 'pokemontcg'
                    ? 'e.g. Charizard'
                    : 'Card name'
            }
          />
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Bind & Summon'}
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={(e) => void handleSearchAssign(e as unknown as React.FormEvent, false)}
          >
            Bind Only
          </button>
        </div>

        {quickCards.length > 0 && (
          <div className="chip-row">
            {quickCards.slice(0, 5).map((card) => (
              <button
                key={card.id}
                type="button"
                className="chip"
                disabled={busy || !uid.trim()}
                onClick={() => void finalizeBind(card, true)}
              >
                {card.name}
              </button>
            ))}
          </div>
        )}
      </form>
    </dialog>
  );
}
