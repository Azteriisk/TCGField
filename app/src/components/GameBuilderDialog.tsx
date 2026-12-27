import { useEffect, useRef, useState } from 'react';
import {
  deleteUserGame,
  exportUserGameJson,
  importUserGameJson,
  isCustomGameId,
  saveUserGame,
} from '../games/registry';
import type { CardSource, GameConfig } from '../types';

interface GameBuilderDialogProps {
  open: boolean;
  editingGame: GameConfig | null;
  onClose: () => void;
  onSaved: (game: GameConfig) => void;
  onDeleted: (id: string) => void;
}

function slugifyId(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

export function GameBuilderDialog({
  open,
  editingGame,
  onClose,
  onSaved,
  onDeleted,
}: GameBuilderDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [name, setName] = useState('');
  const [startingLife, setStartingLife] = useState('30');
  const [lifeLabel, setLifeLabel] = useState('HP');
  const [sourceType, setSourceType] = useState<CardSource['type']>('custom');
  const [primaryColor, setPrimaryColor] = useState('#FF5422');
  const [accentColor, setAccentColor] = useState('#E5A93B');
  const [stat1Label, setStat1Label] = useState('ATK');
  const [stat2Label, setStat2Label] = useState('DEF');
  const [stat3Label, setStat3Label] = useState('COST');
  const [playPhrases, setPlayPhrases] = useState('i play, i summon, deploy');
  const [attackPhrases, setAttackPhrases] = useState('attack, strike, fire');
  const [defendPhrases, setDefendPhrases] = useState('defend, block, guard');
  const [activatePhrases, setActivatePhrases] = useState('activate, trigger, ability');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open) return;
    setNotice('');
    if (editingGame) {
      setName(editingGame.name);
      setStartingLife(String(editingGame.startingLife));
      setLifeLabel(editingGame.lifeLabel);
      setSourceType(editingGame.cardSource.type);
      setPrimaryColor(editingGame.vfxTheme.primary);
      setAccentColor(editingGame.vfxTheme.accent);
      setStat1Label(editingGame.statFields[0]?.label ?? 'ATK');
      setStat2Label(editingGame.statFields[1]?.label ?? 'DEF');
      setStat3Label(editingGame.statFields[2]?.label ?? '');
      setPlayPhrases((editingGame.voiceTriggers.play ?? []).join(', '));
      setAttackPhrases((editingGame.voiceTriggers.attack ?? []).join(', '));
      setDefendPhrases((editingGame.voiceTriggers.defend ?? []).join(', '));
      setActivatePhrases((editingGame.voiceTriggers.activate ?? []).join(', '));
    } else {
      setName('');
      setStartingLife('30');
      setLifeLabel('HP');
      setSourceType('custom');
      setPrimaryColor('#FF5422');
      setAccentColor('#E5A93B');
      setStat1Label('ATK');
      setStat2Label('DEF');
      setStat3Label('COST');
      setPlayPhrases('i play, i summon, deploy');
      setAttackPhrases('attack, strike, fire');
      setDefendPhrases('defend, block, guard');
      setActivatePhrases('activate, trigger, ability');
    }
  }, [editingGame, open]);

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

  const splitPhrases = (raw: string) =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const buildDraft = (): GameConfig => {
    const rawSlug = slugifyId(name) || `custom-game-${Date.now().toString(36)}`;
    const id = editingGame?.id ?? (isCustomGameId(rawSlug) ? rawSlug : `${rawSlug}-custom`);
    const statFields = [stat1Label, stat2Label, stat3Label]
      .map((lbl) => lbl.trim())
      .filter(Boolean)
      .map((lbl) => ({
        key: lbl.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
        label: lbl.toUpperCase(),
        type: 'number' as const,
      }));
    if (statFields.length === 0) {
      statFields.push({ key: 'power', label: 'PWR', type: 'number' });
    }
    const lifeNum = Math.max(1, Number.parseInt(startingLife, 10) || 20);
    return {
      id,
      name: name.trim(),
      startingLife: lifeNum,
      lifeLabel: (lifeLabel.trim() || 'HP').toUpperCase(),
      zones: editingGame?.zones ?? [
        { id: 'play', label: 'Active Card', slots: 2 },
        { id: 'support', label: 'Support', slots: 3 },
      ],
      statFields,
      voiceTriggers: {
        play: splitPhrases(playPhrases),
        attack: splitPhrases(attackPhrases),
        defend: splitPhrases(defendPhrases),
        activate: splitPhrases(activatePhrases),
        counter: ['counter', 'response'],
      },
      cardSource: { type: sourceType },
      vfxTheme: {
        primary: primaryColor,
        secondary: '#1A1A18',
        accent: accentColor,
        defaultSummonVfx: 'portal-vortex',
        defaultAttackVfx: 'beam-lance',
      },
      customCards: editingGame?.customCards ?? [],
    };
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const built = buildDraft();
      saveUserGame(built);
      onSaved(built);
      dialogRef.current?.close();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not save cartridge.');
    }
  };

  const handleExport = () => {
    if (!name.trim()) return;
    const built = buildDraft();
    const blob = new Blob([exportUserGameJson(built)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${built.id}.game.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`Exported ${built.id}.game.json`);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const imported = importUserGameJson(await file.text());
      onSaved(imported);
      dialogRef.current?.close();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Invalid game JSON file.');
    }
  };

  const handleDelete = () => {
    if (!editingGame) return;
    deleteUserGame(editingGame.id);
    onDeleted(editingGame.id);
    dialogRef.current?.close();
  };

  return (
    <dialog
      ref={dialogRef}
      id="game-builder-dialog"
      aria-labelledby="game-builder-title"
      className="tcg-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="dialog-header">
        <h1 id="game-builder-title">
          {editingGame ? `Edit Cartridge — ${editingGame.name}` : 'New Custom Game Cartridge'}
        </h1>
        <form method="dialog">
          <button type="submit" className="btn btn-ghost" autoFocus>
            Close
          </button>
        </form>
      </div>

      {notice && <p className="muted-note">{notice}</p>}

      <form className="stack" onSubmit={handleSave}>
        <div className="row-gap wrap">
          <label className="stack grow">
            <span className="label">Game Name</span>
            <input
              type="text"
              className="text-input"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Mech Arena, Kid Card Duel"
            />
          </label>
          <label className="stack" style={{ width: 94 }}>
            <span className="label">Start Life</span>
            <input
              type="number"
              min="1"
              className="text-input"
              value={startingLife}
              onChange={(e) => setStartingLife(e.target.value)}
            />
          </label>
          <label className="stack" style={{ width: 78 }}>
            <span className="label">Label</span>
            <input
              type="text"
              maxLength={8}
              className="text-input"
              value={lifeLabel}
              onChange={(e) => setLifeLabel(e.target.value)}
              placeholder="HP"
            />
          </label>
        </div>

        <div className="row-gap wrap">
          <label className="stack grow">
            <span className="label">Card Lookup Source</span>
            <select
              className="select-input"
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as CardSource['type'])}
            >
              <option value="custom">Custom / NFC / Local Cards</option>
              <option value="ygoprodeck">YGOProDeck API</option>
              <option value="scryfall">Scryfall API (MTG)</option>
              <option value="pokemontcg">Pokémon TCG API</option>
              <option value="playing-cards">Standard 52-Card Deck</option>
            </select>
          </label>
          <label className="stack">
            <span className="label">Primary</span>
            <input
              type="color"
              className="color-input"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
            />
          </label>
          <label className="stack">
            <span className="label">Accent</span>
            <input
              type="color"
              className="color-input"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
            />
          </label>
        </div>

        <div className="dialog-section stack">
          <span className="label">Card Stat Columns (up to 3)</span>
          <div className="row-gap">
            <input
              type="text"
              className="text-input grow"
              value={stat1Label}
              onChange={(e) => setStat1Label(e.target.value)}
              placeholder="Stat 1 (e.g. ATK)"
            />
            <input
              type="text"
              className="text-input grow"
              value={stat2Label}
              onChange={(e) => setStat2Label(e.target.value)}
              placeholder="Stat 2 (e.g. DEF)"
            />
            <input
              type="text"
              className="text-input grow"
              value={stat3Label}
              onChange={(e) => setStat3Label(e.target.value)}
              placeholder="Stat 3 (optional)"
            />
          </div>
        </div>

        <div className="dialog-section stack">
          <span className="label">Voice Triggers (comma-separated)</span>
          <input
            type="text"
            className="text-input"
            value={playPhrases}
            onChange={(e) => setPlayPhrases(e.target.value)}
            placeholder="Play triggers: i play, i summon"
            aria-label="Play voice triggers"
          />
          <input
            type="text"
            className="text-input"
            value={attackPhrases}
            onChange={(e) => setAttackPhrases(e.target.value)}
            placeholder="Attack triggers: attack, strike"
            aria-label="Attack voice triggers"
          />
          <input
            type="text"
            className="text-input"
            value={defendPhrases}
            onChange={(e) => setDefendPhrases(e.target.value)}
            placeholder="Defend triggers: defend, block"
            aria-label="Defend voice triggers"
          />
          <input
            type="text"
            className="text-input"
            value={activatePhrases}
            onChange={(e) => setActivatePhrases(e.target.value)}
            placeholder="Activate triggers: activate, ability"
            aria-label="Activate voice triggers"
          />
        </div>

        <div className="dialog-section row-between wrap">
          <div className="row-gap wrap">
            <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
              Save Cartridge
            </button>
            <button type="button" className="btn" disabled={!name.trim()} onClick={handleExport}>
              Export .json
            </button>
            <label className="btn file-btn">
              Import .json
              <input type="file" accept="application/json" hidden onChange={(e) => void handleImport(e)} />
            </label>
          </div>
          {editingGame && (
            <button type="button" className="btn btn-ghost" onClick={handleDelete}>
              Delete
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
