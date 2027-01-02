import React, { useEffect } from 'react';
import type { ActiveCard } from '../types';

export interface GameCarouselItem {
  id: string;
  card?: ActiveCard;
  title: string;
  statBadge?: string;
  actionBadge?: string;
  tone?: 'default' | 'primary' | 'active' | 'danger' | 'purple' | 'amber' | 'sky';
  crestKind?: 'opponent' | 'player' | 'mode' | 'spell';
  selected?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

interface GameCardCarouselProps {
  title: string;
  countBadge?: string;
  items: GameCarouselItem[];
  onClose: () => void;
  mirrorClass?: string;
  ariaLabel?: string;
  /** Optional quick search input (used only for Deck Tutor) */
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  /** Optional primary confirmation button (e.g. TRIBUTE & SUMMON) */
  primaryAction?: {
    label: string;
    disabled?: boolean;
    onClick: () => void;
  };
  /** Optional secondary/pass button (e.g. TAKE HIT / PASS) */
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  emptyText?: string;
}

export const GameCardCarousel: React.FC<GameCardCarouselProps> = ({
  title,
  countBadge,
  items,
  onClose,
  mirrorClass = '',
  ariaLabel,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  primaryAction,
  secondaryAction,
  emptyText = 'NO CARDS AVAILABLE',
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="game-scrim-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title}
      onClick={onClose}
    >
      <div
        className={`game-carousel-stage ${mirrorClass}`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="game-carousel-head">
          <div className="game-carousel-title-row">
            <h2 className="game-carousel-title">{title}</h2>
            {countBadge && <span className="game-carousel-count">{countBadge}</span>}
          </div>
          <button
            type="button"
            className="game-close-orb"
            aria-label={`Close ${title}`}
            onClick={onClose}
          >
            ×
          </button>
        </header>

        {onSearchChange && (
          <div className="game-carousel-search-wrap">
            <input
              type="search"
              className="game-carousel-search"
              value={searchValue ?? ''}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder ?? 'FILTER CARDS...'}
              aria-label={searchPlaceholder ?? 'Filter cards'}
            />
          </div>
        )}

        <div className="game-carousel-strip" role="listbox" aria-label={title}>
          {items.length === 0 ? (
            <div className="game-carousel-empty">{emptyText}</div>
          ) : (
            items.map((item) => {
              const imgUrl = item.card?.imageUrl;
              const toneClass = item.tone ? `tone-${item.tone}` : '';
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={Boolean(item.selected)}
                  disabled={item.disabled}
                  className={[
                    'game-carousel-card',
                    toneClass,
                    item.selected ? 'selected' : '',
                    !imgUrl ? 'crest-card' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => {
                    if (!item.disabled) item.onSelect();
                  }}
                >
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt={item.title}
                      className="game-carousel-art"
                      draggable={false}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="game-carousel-crest" aria-hidden="true">
                      <span className="game-carousel-crest-glyph">
                        {item.crestKind === 'opponent'
                          ? '⚔'
                          : item.crestKind === 'player'
                            ? '♥'
                            : item.crestKind === 'mode'
                              ? '✦'
                              : '◆'}
                      </span>
                      <strong className="game-carousel-crest-name">{item.title}</strong>
                    </div>
                  )}

                  <div className="game-carousel-caption">
                    {item.actionBadge && (
                      <span className="game-carousel-action-pill">{item.actionBadge}</span>
                    )}
                    <strong className="game-carousel-card-name">{item.title}</strong>
                    {item.statBadge && (
                      <span className="game-carousel-stat">{item.statBadge}</span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {(primaryAction || secondaryAction) && (
          <footer className="game-carousel-footer">
            {secondaryAction && (
              <button
                type="button"
                className="game-big-btn ghost"
                onClick={secondaryAction.onClick}
              >
                {secondaryAction.label}
              </button>
            )}
            {primaryAction && (
              <button
                type="button"
                className="game-big-btn primary"
                disabled={primaryAction.disabled}
                onClick={primaryAction.onClick}
              >
                {primaryAction.label}
              </button>
            )}
          </footer>
        )}
      </div>
    </div>
  );
};
