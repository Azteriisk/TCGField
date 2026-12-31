import { useEffect, useRef } from 'react';
import {
  DEFAULT_PLAYING_CARD_THEME,
  isLightHex,
  resolvePlayingCardSuitInk,
  type PlayingCardTheme,
} from '../games/playingCardTheme';
import type { ActiveCard } from '../types';
import { NfcOwnedBadge, NfcOwnedPill } from './NfcOwnedBadge';

export interface InspectableCard extends ActiveCard {
  gameId: string;
  thumbUrl?: string;
  rarity?: string;
  setLabel?: string;
}

interface CardDetailDialogProps {
  card: InspectableCard | null;
  gameName: string;
  ownedCount: number;
  isSaved: boolean;
  activeDeckName: string | null;
  qtyInDeck: number;
  hideDeckControls?: boolean;
  playingCardTheme?: PlayingCardTheme;
  onClose: () => void;
  onAdjustDeck: (delta: number) => void;
  onSaveToCollection: () => void;
  onSummon: () => void;
}

export function CardDetailDialog({
  card,
  gameName,
  ownedCount,
  isSaved,
  activeDeckName,
  qtyInDeck,
  hideDeckControls = false,
  playingCardTheme,
  onClose,
  onAdjustDeck,
  onSaveToCollection,
  onSummon,
}: CardDetailDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (card && !dialog.open) dialog.showModal();
    else if (!card && dialog.open) dialog.close();
  }, [card]);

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

  const imgSrc = card?.imageUrl ?? card?.thumbUrl ?? card?.scanThumbUrl;
  const statEntries = card
    ? Object.entries(card.stats).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '' && v !== '-')
    : [];

  return (
    <dialog
      ref={dialogRef}
      id="card-detail-dialog"
      aria-labelledby="card-detail-title"
      className="tcg-dialog tcg-dialog-wide"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      {card && (
        <div className="stack" style={{ gap: 14 }}>
          <div className="dialog-header">
            <h1 id="card-detail-title">{card.name}</h1>
            <form method="dialog">
              <button type="submit" className="btn btn-ghost" autoFocus>
                Close
              </button>
            </form>
          </div>

          <div className="card-detail-layout">
            <div className="card-detail-art-wrap">
              {imgSrc ? (
                <img
                  src={imgSrc}
                  alt={card.name}
                  referrerPolicy="no-referrer"
                  className="card-detail-art"
                />
              ) : card.gameId === 'playing-cards' ? (
                (() => {
                  const t = playingCardTheme ?? DEFAULT_PLAYING_CARD_THEME;
                  const rankRaw = String(card.stats.rank ?? 'A').toUpperCase();
                  const isJoker = rankRaw.includes('JOKER') || card.name.toLowerCase().includes('joker');
                  const suit = String(card.stats.suit ?? '♠').slice(0, 1);
                  const ink = resolvePlayingCardSuitInk(t, suit, isJoker);
                  const light = isLightHex(t.stockHex);
                  return (
                    <div
                      className="pc-card-preview pc-card-preview-lg"
                      style={{
                        background: t.stockHex,
                        borderColor: ink,
                        color: ink,
                      }}
                    >
                      <span className="pc-corner-tl">
                        <strong>{isJoker ? '★' : rankRaw}</strong>
                        <small>{isJoker ? 'W' : suit}</small>
                      </span>
                      <div
                        className="pc-well"
                        style={{
                          background: t.wellHex,
                          borderColor: light ? 'rgba(20,20,19,0.22)' : `${t.accentHex}55`,
                        }}
                      >
                        <span className="pc-center-pip">{isJoker ? '✦' : suit}</span>
                        {isJoker && <small style={{ color: t.accentHex }}>WILD</small>}
                      </div>
                      <span className="pc-corner-br">
                        <strong>{isJoker ? '★' : rankRaw}</strong>
                        <small>{isJoker ? 'W' : suit}</small>
                      </span>
                    </div>
                  );
                })()
              ) : (
                <div
                  className="catalog-art-fallback"
                  style={{ borderColor: card.accentColor ?? 'var(--rule)' }}
                >
                  <span>{card.stats.rank ? String(card.stats.rank) : card.name.slice(0, 2).toUpperCase()}</span>
                  <small>{card.stats.suit ? String(card.stats.suit) : card.type ?? gameName}</small>
                </div>
              )}
              {ownedCount > 0 && <NfcOwnedBadge count={ownedCount} size="md" />}
            </div>

            <div className="stack grow" style={{ gap: 12 }}>
              <div className="chip-row">
                <span className="badge">{gameName}</span>
                {card.type && <span className="badge">{card.type}</span>}
                {card.rarity && <span className="badge">{card.rarity}</span>}
                {card.setLabel && <span className="badge">{card.setLabel}</span>}
                {ownedCount > 0 ? (
                  <NfcOwnedPill count={ownedCount} />
                ) : (
                  <span className="badge">VIRTUAL · NO NFC TAG</span>
                )}
              </div>

              {statEntries.length > 0 && (
                <div className="card-detail-stats">
                  {statEntries.map(([key, val]) => (
                    <div key={key} className="stat-tile">
                      <span className="stat-tile-label">{key.toUpperCase()}</span>
                      <strong className="stat-tile-value">{String(val)}</strong>
                    </div>
                  ))}
                </div>
              )}

              <div className="card-detail-effect">
                <span className="label">Card Text / Effect</span>
                <p>
                  {card.effect?.trim() ||
                    'No rules or effect text returned for this card yet.'}
                </p>
              </div>

              <div className="row-gap wrap" style={{ marginTop: 'auto', paddingTop: 4 }}>
                {!hideDeckControls &&
                  (qtyInDeck > 0 ? (
                    <div className="copy-stepper">
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onAdjustDeck(-1)}
                      >
                        −
                      </button>
                      <span className="copy-qty">
                        ×{qtyInDeck} {activeDeckName ? `in ${activeDeckName}` : ''}
                      </span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onAdjustDeck(1)}
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => onAdjustDeck(1)}
                    >
                      + Add to {activeDeckName ? `"${activeDeckName}"` : 'Virtual Deck'}
                    </button>
                  ))}

                <button
                  type="button"
                  className={hideDeckControls ? 'btn btn-primary' : 'btn'}
                  onClick={onSaveToCollection}
                >
                  {isSaved ? 'Saved in Collection ✓' : 'Save to Collection'}
                </button>

                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    dialogRef.current?.close();
                    onSummon();
                  }}
                >
                  Summon in Arena →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
