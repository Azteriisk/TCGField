import { useEffect, useRef, useState } from 'react';
import { getQuickCards, lookupCard } from '../games/adapters';
import { bindNfcUidToCard, saveCustomCard } from '../games/registry';
import type { ActiveCard, GameConfig, PlayerId, VfxKind } from '../types';

interface ActionDialogProps {
  open: boolean;
  onClose: () => void;
  game: GameConfig;
  player: PlayerId;
  onSummon: (player: PlayerId, card: ActiveCard) => void;
  onDrawRandomCard?: (target: PlayerId) => void;
  onTriggerVfx: (kind: VfxKind) => void;
  onLifeDelta: (player: PlayerId, delta: number) => void;
  onCustomSaved: () => void;
}

export function ActionDialog({
  open,
  onClose,
  game,
  player,
  onSummon,
  onDrawRandomCard,
  onTriggerVfx,
  onLifeDelta,
  onCustomSaved,
}: ActionDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [targetPlayer, setTargetPlayer] = useState<PlayerId>(player);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [customName, setCustomName] = useState('');
  const [customStat1, setCustomStat1] = useState('40');
  const [customStat2, setCustomStat2] = useState('25');
  const [customEffect, setCustomEffect] = useState('');
  const [customUid, setCustomUid] = useState('');
  const [customModelUrl, setCustomModelUrl] = useState('');
  const [customColor, setCustomColor] = useState(game.vfxTheme.primary);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setTargetPlayer(player);
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, player]);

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

  const quickCards = getQuickCards(game);
  const firstStat = game.statFields[0]?.key ?? 'power';
  const secondStat = game.statFields[1]?.key ?? 'shield';
  const lifeStep = game.startingLife >= 1000 ? 500 : game.startingLife > 50 ? 10 : 1;

  const handleSummonSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNote('Looking up card...');
    try {
      const card = await lookupCard(game, query);
      onSummon(targetPlayer, card);
      setNote(`Summoned ${card.name} for ${targetPlayer.toUpperCase()} (${card.source}).`);
      setQuery('');
      dialogRef.current?.close();
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const id = `custom-${customName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
    const cardDef = {
      id,
      nfcUid: customUid.trim().toUpperCase() || undefined,
      name: customName.trim(),
      type: 'Custom Card',
      stats: {
        [firstStat]: Number.isNaN(Number(customStat1)) ? customStat1 : Number(customStat1),
        [secondStat]: Number.isNaN(Number(customStat2)) ? customStat2 : Number(customStat2),
      },
      effect: customEffect.trim() || undefined,
      ledColor: customColor,
      model3d: customModelUrl.trim() ? { url: customModelUrl.trim(), scale: 1 } : undefined,
    };
    saveCustomCard(game.id, cardDef);
    if (cardDef.nfcUid) bindNfcUidToCard(game.id, id, cardDef.nfcUid);
    onCustomSaved();
    onSummon(targetPlayer, {
      id: cardDef.id,
      name: cardDef.name,
      type: cardDef.type,
      stats: cardDef.stats,
      effect: cardDef.effect,
      accentColor: cardDef.ledColor,
      nfcUid: cardDef.nfcUid,
      model3d: cardDef.model3d,
      source: 'custom',
    });
    setCustomName('');
    setCustomEffect('');
    setCustomUid('');
    setCustomModelUrl('');
    setNote('Saved custom card locally!');
    dialogRef.current?.close();
  };

  return (
    <dialog
      ref={dialogRef}
      id="action-dialog"
      aria-labelledby="action-title"
      className="tcg-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-header">
        <h1 id="action-title">Actions — {game.name}</h1>
        <form method="dialog">
          <button type="submit" className="btn btn-ghost" autoFocus>
            Close
          </button>
        </form>
      </div>

      <form className="dialog-section stack" onSubmit={(e) => void handleSummonSearch(e)}>
        <div className="row-between wrap">
          <span className="label">Target Seat (1v1 Testing / Tabletop)</span>
          <div className="segmented" style={{ flex: '0 0 auto' }}>
            <button
              type="button"
              className={targetPlayer === 'p1' ? 'seg active' : 'seg'}
              onClick={() => setTargetPlayer('p1')}
            >
              P1 {player === 'p1' ? '(YOU)' : '(OPP)'}
            </button>
            <button
              type="button"
              className={targetPlayer === 'p2' ? 'seg active' : 'seg'}
              onClick={() => setTargetPlayer('p2')}
            >
              P2 {player === 'p2' ? '(YOU)' : '(OPP)'}
            </button>
          </div>
        </div>

        <label className="stack">
          <span className="label">Summon for {targetPlayer.toUpperCase()} by Name or NFC UID</span>
          <div className="row-gap">
            <input
              type="text"
              className="text-input grow"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                game.cardSource.type === 'ygoprodeck'
                  ? 'e.g. Dark Magician'
                  : game.cardSource.type === 'scryfall'
                    ? 'e.g. Shivan Dragon'
                    : game.cardSource.type === 'pokemontcg'
                      ? 'e.g. Charizard'
                      : game.cardSource.type === 'playing-cards'
                        ? 'e.g. Ace of Spades or QH'
                        : 'e.g. Spark Cat or 04:AA:...'
              }
            />
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? '...' : 'Summon'}
            </button>
          </div>
        </label>

        {game.cardSource.type === 'playing-cards' && onDrawRandomCard && (
          <button
            type="button"
            className="btn btn-active"
            onClick={() => {
              onDrawRandomCard(targetPlayer);
              dialogRef.current?.close();
            }}
          >
            Draw Next Card from Shuffled Shoe ({targetPlayer.toUpperCase()})
          </button>
        )}

        {quickCards.length > 0 && (
          <div className="chip-row">
            {quickCards.slice(0, 6).map((card) => (
              <button
                key={card.id}
                type="button"
                className="chip"
                onClick={() => {
                  onSummon(targetPlayer, card);
                  dialogRef.current?.close();
                }}
              >
                {card.name}
              </button>
            ))}
          </div>
        )}
      </form>

      <div className="dialog-section stack">
        <span className="label">Trigger Synced VFX</span>
        <div className="row-gap wrap">
          <button
            type="button"
            className="btn"
            onClick={() => {
              onTriggerVfx('scan');
              dialogRef.current?.close();
            }}
          >
            Scan
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onTriggerVfx('attack');
              dialogRef.current?.close();
            }}
          >
            Attack
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              onTriggerVfx('defend');
              dialogRef.current?.close();
            }}
          >
            Defend
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              onTriggerVfx('activate');
              dialogRef.current?.close();
            }}
          >
            Activate
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              onTriggerVfx('counter');
              dialogRef.current?.close();
            }}
          >
            Counter
          </button>
        </div>
      </div>

      <div className="dialog-section stack">
        <span className="label">
          Adjust {game.lifeLabel} (±{lifeStep})
        </span>
        <div className="row-gap wrap">
          <button type="button" className="btn" onClick={() => onLifeDelta('p1', -lifeStep)}>
            P1 -{lifeStep}
          </button>
          <button type="button" className="btn" onClick={() => onLifeDelta('p1', lifeStep)}>
            P1 +{lifeStep}
          </button>
          <button type="button" className="btn" onClick={() => onLifeDelta('p2', -lifeStep)}>
            P2 -{lifeStep}
          </button>
          <button type="button" className="btn" onClick={() => onLifeDelta('p2', lifeStep)}>
            P2 +{lifeStep}
          </button>
        </div>
      </div>

      <form className="dialog-section stack" onSubmit={handleSaveCustom}>
        <span className="label">Add Custom Card / Bind NFC UID (Saved Locally)</span>
        <div className="row-gap wrap">
          <input
            type="text"
            className="text-input grow"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Card name"
          />
          <input
            type="color"
            className="color-input"
            value={customColor}
            onChange={(e) => setCustomColor(e.target.value)}
            aria-label="Hologram accent color"
          />
        </div>
        <div className="row-gap">
          <input
            type="text"
            className="text-input grow"
            value={customStat1}
            onChange={(e) => setCustomStat1(e.target.value)}
            placeholder={game.statFields[0]?.label ?? 'Stat 1'}
          />
          <input
            type="text"
            className="text-input grow"
            value={customStat2}
            onChange={(e) => setCustomStat2(e.target.value)}
            placeholder={game.statFields[1]?.label ?? 'Stat 2'}
          />
        </div>
        <textarea
          className="code-box"
          rows={3}
          value={customEffect}
          onChange={(e) => setCustomEffect(e.target.value)}
          placeholder="Card description / attacks / trigger effects (used for rules tracking & card face)..."
          aria-label="Custom card description"
        />
        <input
          type="text"
          className="text-input"
          value={customModelUrl}
          onChange={(e) => setCustomModelUrl(e.target.value)}
          placeholder="Optional 3D model URL (https://.../*.glb)"
        />
        <div className="row-gap">
          <input
            type="text"
            className="text-input grow"
            value={customUid}
            onChange={(e) => setCustomUid(e.target.value)}
            placeholder="Optional NFC UID (04:AA:BB:...)"
          />
          <button type="submit" className="btn btn-primary" disabled={!customName.trim()}>
            Save &amp; Summon
          </button>
        </div>
      </form>

      {note && <p className="muted-note">{note}</p>}
    </dialog>
  );
}
