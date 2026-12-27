import { useEffect, useRef, useState } from 'react';
import type { DuelState, GameConfig, PlayerId } from '../types';

interface ExitMatchDialogProps {
  open: boolean;
  onClose: () => void;
  duel: DuelState;
  game: GameConfig;
  localPlayer: PlayerId;
  onSaveAndExit: (dest: 'stats' | 'setup', winner: PlayerId | 'draw' | 'unfinished') => void;
  onSaveAndRematch: (winner: PlayerId | 'draw' | 'unfinished') => void;
  onDiscardAndExit: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m > 0 ? `${m}m ${String(rem).padStart(2, '0')}s` : `${rem}s`;
}

export function ExitMatchDialog({
  open,
  onClose,
  duel,
  game,
  localPlayer,
  onSaveAndExit,
  onSaveAndRematch,
  onDiscardAndExit,
}: ExitMatchDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [chosenWinner, setChosenWinner] = useState<PlayerId | 'draw' | 'unfinished'>(
    duel.winner ?? 'unfinished',
  );

  useEffect(() => {
    if (open) {
      setChosenWinner(duel.winner ?? 'unfinished');
    }
  }, [duel.winner, open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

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

  const enemyId: PlayerId = localPlayer === 'p1' ? 'p2' : 'p1';
  const durationSec = Math.max(0, Math.round((Date.now() - (duel.startedAt || Date.now())) / 1000));
  const titleText = duel.winner
    ? duel.winner === 'draw'
      ? 'Match Complete — Draw'
      : `Match Complete — ${duel.winner.toUpperCase()} Victory`
    : 'Exit Active Match?';

  return (
    <dialog
      ref={dialogRef}
      id="exit-match-dialog"
      aria-labelledby="exit-title"
      className="tcg-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-header">
        <h1 id="exit-title">{titleText}</h1>
        <form method="dialog">
          <button type="submit" className="btn btn-ghost" autoFocus>
            Resume
          </button>
        </form>
      </div>

      <div className="exit-summary-grid">
        <div className="kpi-card">
          <span className="kpi-label">
            YOU ({localPlayer.toUpperCase()}) · {game.lifeLabel}
          </span>
          <strong className="kpi-val">{duel.life[localPlayer]}</strong>
          <span className="kpi-sub">
            Dmg dealt {duel.damageDealt?.[localPlayer] ?? 0} · GY {duel.graveyard?.[localPlayer]?.length ?? 0}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">
            OPP ({enemyId.toUpperCase()}) · {game.lifeLabel}
          </span>
          <strong className="kpi-val">{duel.life[enemyId]}</strong>
          <span className="kpi-sub">
            Dmg dealt {duel.damageDealt?.[enemyId] ?? 0} · GY {duel.graveyard?.[enemyId]?.length ?? 0}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Turns / Time</span>
          <strong className="kpi-val">T{duel.turnNumber ?? 1}</strong>
          <span className="kpi-sub">{formatDuration(durationSec)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Biggest Hit</span>
          <strong className="kpi-val">
            {duel.biggestHit ? duel.biggestHit.amount.toLocaleString() : '—'}
          </strong>
          <span className="kpi-sub">
            {duel.biggestHit ? duel.biggestHit.cardName : `${duel.actionLog?.length ?? 0} actions`}
          </span>
        </div>
      </div>

      <div className="dialog-section stack">
        <span className="label">Record Result (Override for Concessions)</span>
        <div className="segmented">
          {(['p1', 'p2', 'draw', 'unfinished'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              className={chosenWinner === opt ? 'seg active' : 'seg'}
              onClick={() => setChosenWinner(opt)}
            >
              {opt === 'p1'
                ? 'P1 Won'
                : opt === 'p2'
                  ? 'P2 Won'
                  : opt === 'draw'
                    ? 'Draw'
                    : 'Unfinished'}
            </button>
          ))}
        </div>
      </div>

      <div className="dialog-section row-gap wrap">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            dialogRef.current?.close();
            onSaveAndExit('stats', chosenWinner);
          }}
        >
          Save &amp; View Stats
        </button>
        <button
          type="button"
          className="btn btn-active"
          onClick={() => {
            dialogRef.current?.close();
            onSaveAndRematch(chosenWinner);
          }}
        >
          Save &amp; Rematch
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            dialogRef.current?.close();
            onSaveAndExit('setup', chosenWinner);
          }}
        >
          Save &amp; Setup
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            dialogRef.current?.close();
            onDiscardAndExit();
          }}
        >
          Discard &amp; Setup
        </button>
      </div>
    </dialog>
  );
}
