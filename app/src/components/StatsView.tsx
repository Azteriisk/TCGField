import { useMemo, useState } from 'react';
import { BUILT_IN_GAMES } from '../games/registry';
import { computeStatsSummary, exportMatchesJson } from '../stats/matchStats';
import type { LibraryCard, MatchRecord } from '../types';

interface StatsViewProps {
  matches: MatchRecord[];
  libraryCards: LibraryCard[];
  onClearHistory: () => Promise<void>;
  onLaunchSetup: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m > 0 ? `${m}m ${String(rem).padStart(2, '0')}s` : `${rem}s`;
}

function gameLabel(id: string): string {
  return BUILT_IN_GAMES.find((g) => g.id === id)?.name ?? id;
}

export function StatsView({
  matches,
  libraryCards,
  onClearHistory,
  onLaunchSetup,
}: StatsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState('');

  const summary = useMemo(
    () => computeStatsSummary(matches, libraryCards),
    [matches, libraryCards],
  );

  const handleExport = async () => {
    const json = await exportMatchesJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tcgfield-stats-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`Exported ${matches.length} match record(s) to JSON.`);
  };

  const handleClear = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    await onClearHistory();
    setConfirmClear(false);
    setNotice('Cleared match history.');
  };

  return (
    <div className="rack-panel stats-page-shell">
      <div className="rack-head">
        <div className="row-gap wrap">
          <span className="rack-index">03 // MATCH TELEMETRY &amp; LEDGER</span>
          <span className="rack-meta">LOCAL INDEXEDDB · UPRIGHT</span>
        </div>
        <div className="row-gap wrap">
          <button
            type="button"
            className="btn btn-sm"
            disabled={matches.length === 0}
            onClick={() => void handleExport()}
          >
            Export Stats JSON
          </button>
          <button
            type="button"
            className={confirmClear ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-ghost'}
            disabled={matches.length === 0}
            onClick={() => void handleClear()}
            onBlur={() => setConfirmClear(false)}
          >
            {confirmClear ? 'Confirm Clear?' : 'Clear History'}
          </button>
        </div>
      </div>

      {notice && <p className="muted-note">{notice}</p>}

      {/* KPI Tiles */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Matches</span>
          <strong className="kpi-val">{summary.totalMatches}</strong>
          <span className="kpi-sub">
            {summary.localWins}W · {summary.localLosses}L · {summary.draws}D
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Win Rate</span>
          <strong className="kpi-val">{summary.winRatePct}%</strong>
          <span className="kpi-sub">{summary.completedMatches} decided</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Avg Turns</span>
          <strong className="kpi-val">{summary.avgTurns}</strong>
          <span className="kpi-sub">Total dmg {summary.totalDamage.toLocaleString()}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Biggest Hit</span>
          <strong className="kpi-val">
            {summary.biggestHit ? summary.biggestHit.amount.toLocaleString() : '—'}
          </strong>
          <span className="kpi-sub">
            {summary.biggestHit ? summary.biggestHit.cardName : 'No hits yet'}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Library</span>
          <strong className="kpi-val">{summary.libraryTotal}</strong>
          <span className="kpi-sub">Saved locally</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">NFC Linked</span>
          <strong className="kpi-val">{summary.nfcLinkedCount}</strong>
          <span className="kpi-sub">NTAG215 tags</span>
        </div>
      </div>

      {matches.length === 0 ? (
        <div className="stats-empty">
          <p className="muted-note">
            No duels recorded yet. Finish a match or tap <strong>EXIT</strong> inside the arena to save the scoreboard, winning player, biggest hit, and ruling log here.
          </p>
          <button type="button" className="keycap keycap-signal" onClick={onLaunchSetup}>
            GO TO 01 SETUP →
          </button>
        </div>
      ) : (
        <div className="bench-grid">
          {/* By-Game Breakdown */}
          <section className="stack stats-subpanel">
            <div className="rack-head">
              <span className="rack-index">BY GAME</span>
              <span className="rack-meta">{summary.byGame.length} ACTIVE</span>
            </div>
            <div className="stack">
              {summary.byGame.map((g) => (
                <div key={g.gameId} className="stat-bar-row">
                  <div className="row-between">
                    <strong>{gameLabel(g.gameId)}</strong>
                    <span className="rack-meta">
                      {g.wins}W–{g.losses}L{g.draws > 0 ? `–${g.draws}D` : ''} · {g.winRatePct}% ({g.matches})
                    </span>
                  </div>
                  <div className="bar-track" aria-hidden="true">
                    <div
                      className="bar-fill"
                      style={{ width: `${Math.max(g.winRatePct, g.matches > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Most-Played Cards */}
          <section className="stack stats-subpanel">
            <div className="rack-head">
              <span className="rack-index">MOST-PLAYED CARDS</span>
              <span className="rack-meta">TOP {summary.topCards.length}</span>
            </div>
            {summary.topCards.length === 0 ? (
              <p className="muted-note">Summon or scan cards during matches to populate the leaderboard.</p>
            ) : (
              <div className="stack">
                {summary.topCards.map((c) => (
                  <div key={`${c.gameId}-${c.name}`} className="row-between top-card-row">
                    <div className="row-gap" style={{ minWidth: 0 }}>
                      <strong className="top-card-name">{c.name}</strong>
                      <span className="badge">{gameLabel(c.gameId)}</span>
                    </div>
                    <span className="rack-meta">
                      {c.plays}× · {c.wins}W
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Recent Match Ledger */}
      {matches.length > 0 && (
        <section className="stack stats-subpanel">
          <div className="rack-head">
            <span className="rack-index">RECENT MATCHES</span>
            <span className="rack-meta">{matches.length} RECORDED</span>
          </div>
          <div className="stack">
            {matches.map((m) => {
              const isWin = m.winner === m.localPlayer;
              const isLoss = m.winner !== 'draw' && m.winner !== 'unfinished' && !isWin;
              const outcomeText =
                m.winner === 'draw'
                  ? 'DRAW'
                  : m.winner === 'unfinished'
                    ? 'UNFINISHED'
                    : isWin
                      ? `WIN (${m.winner.toUpperCase()})`
                      : `LOSS (${m.winner.toUpperCase()})`;
              return (
                <details key={m.id} className="match-row">
                  <summary className="match-summary">
                    <div className="row-gap wrap">
                      <span
                        className={`badge ${
                          isWin ? 'badge-ok' : isLoss ? 'badge-danger' : 'badge-warn'
                        }`}
                      >
                        {outcomeText}
                      </span>
                      <strong>{gameLabel(m.gameId)}</strong>
                      <span className="rack-meta">{m.variant}</span>
                    </div>
                    <div className="row-gap wrap rack-meta">
                      <span>
                        P1 {m.finalLife.p1} : {m.finalLife.p2} P2
                      </span>
                      <span>T{m.turns}</span>
                      <span>{formatDuration(m.durationSec)}</span>
                      <span>{new Date(m.endedAt).toLocaleDateString()}</span>
                    </div>
                  </summary>
                  <div className="match-detail stack">
                    <div className="row-gap wrap rack-meta">
                      <span>Damage P1: {m.totalDamageDealt.p1}</span>
                      <span>Damage P2: {m.totalDamageDealt.p2}</span>
                      <span>Actions: {m.actionCount}</span>
                      {m.biggestHit && (
                        <span>
                          Biggest Hit: {m.biggestHit.amount} ({m.biggestHit.cardName})
                        </span>
                      )}
                    </div>
                    {m.cardsPlayed.length > 0 && (
                      <div className="chip-row">
                        {m.cardsPlayed.map((cp) => (
                          <span key={`${cp.player}-${cp.name}`} className="chip">
                            {cp.player.toUpperCase()}: {cp.name}
                            {cp.count > 1 ? ` ×${cp.count}` : ''}
                          </span>
                        ))}
                      </div>
                    )}
                    {m.logSnapshot.length > 0 && (
                      <div className="log-snapshot">
                        {m.logSnapshot.slice(0, 8).map((entry) => (
                          <div key={entry.id} className="log-snapshot-row">
                            <span className="rack-meta">
                              T{entry.turn} · {entry.actor.toUpperCase()}
                            </span>
                            <span>{entry.summary}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </details>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
