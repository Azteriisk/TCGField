import customTemplateJson from '@games/custom-template/game.json';
import mtgJson from '@games/mtg/game.json';
import playingCardsJson from '@games/playing-cards/game.json';
import pokemonJson from '@games/pokemon/game.json';
import yugiohJson from '@games/yugioh/game.json';
import type { CustomCardDef, GameConfig } from '../types';

const CUSTOM_CARDS_STORAGE_KEY = 'tcgfield.customCards.v1';
const CUSTOM_GAMES_STORAGE_KEY = 'tcgfield.customGames.v1';

export const BUILT_IN_GAMES: GameConfig[] = [
  yugiohJson as GameConfig,
  mtgJson as GameConfig,
  pokemonJson as GameConfig,
  playingCardsJson as GameConfig,
  customTemplateJson as GameConfig,
];

function readCustomGames(): GameConfig[] {
  try {
    const raw = localStorage.getItem(CUSTOM_GAMES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as GameConfig[]) : [];
  } catch {
    return [];
  }
}

function writeCustomGames(games: GameConfig[]): void {
  try {
    localStorage.setItem(CUSTOM_GAMES_STORAGE_KEY, JSON.stringify(games));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function getAllGames(): GameConfig[] {
  const builtInIds = new Set(BUILT_IN_GAMES.map((g) => g.id));
  const userGames = readCustomGames().filter((g) => g?.id && !builtInIds.has(g.id));
  return [...BUILT_IN_GAMES, ...userGames];
}

export function isCustomGameId(id: string): boolean {
  return !BUILT_IN_GAMES.some((g) => g.id === id);
}

export function saveUserGame(game: GameConfig): void {
  const builtInIds = new Set(BUILT_IN_GAMES.map((g) => g.id));
  if (builtInIds.has(game.id)) {
    throw new Error('Built-in game cartridges cannot be overwritten. Use a new ID.');
  }
  const existing = readCustomGames();
  const idx = existing.findIndex((g) => g.id === game.id);
  if (idx >= 0) existing[idx] = game;
  else existing.push(game);
  writeCustomGames(existing);
}

export function deleteUserGame(id: string): void {
  const next = readCustomGames().filter((g) => g.id !== id);
  writeCustomGames(next);
}

export function exportUserGameJson(game: GameConfig): string {
  return JSON.stringify(
    {
      $schema: 'https://tcgfield.azterisk.net/games/schema.json',
      ...game,
    },
    null,
    2,
  );
}

export function importUserGameJson(raw: string): GameConfig {
  const parsed = JSON.parse(raw) as Partial<GameConfig>;
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid game JSON.');
  if (!parsed.id || !parsed.name || !parsed.lifeLabel || typeof parsed.startingLife !== 'number') {
    throw new Error('Game JSON must include id, name, startingLife, and lifeLabel.');
  }
  if (!Array.isArray(parsed.statFields) || parsed.statFields.length === 0) {
    throw new Error('Game JSON must include at least one statField.');
  }
  if (!parsed.cardSource || !parsed.cardSource.type) {
    throw new Error('Game JSON must include cardSource.type.');
  }
  const safeId = parsed.id
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const game: GameConfig = {
    id: isCustomGameId(safeId) ? safeId : `${safeId}-custom`,
    name: parsed.name.trim(),
    startingLife: Math.max(1, Math.round(parsed.startingLife)),
    lifeVariants: parsed.lifeVariants,
    lifeLabel: parsed.lifeLabel.trim().toUpperCase(),
    zones: parsed.zones?.length
      ? parsed.zones
      : [{ id: 'play', label: 'Active Zone', slots: 1 }],
    statFields: parsed.statFields,
    voiceTriggers: parsed.voiceTriggers ?? {
      play: ['i play'],
      attack: ['attack'],
      defend: ['defend'],
      activate: ['activate'],
    },
    cardSource: parsed.cardSource,
    vfxTheme: parsed.vfxTheme ?? {
      primary: '#FF5422',
      secondary: '#E5A93B',
      accent: '#2FC27B',
      defaultSummonVfx: 'portal-vortex',
      defaultAttackVfx: 'beam-lance',
    },
    customCards: parsed.customCards ?? [],
  };
  saveUserGame(game);
  return game;
}

function readCustomCardMap(): Record<string, CustomCardDef[]> {
  try {
    const raw = localStorage.getItem(CUSTOM_CARDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, CustomCardDef[]>) : {};
  } catch {
    return {};
  }
}

function writeCustomCardMap(map: Record<string, CustomCardDef[]>): void {
  try {
    localStorage.setItem(CUSTOM_CARDS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function getCustomCardsForGame(gameId: string): CustomCardDef[] {
  const base = getAllGames().find((g) => g.id === gameId)?.customCards ?? [];
  const saved = readCustomCardMap()[gameId] ?? [];
  const merged = new Map<string, CustomCardDef>();
  for (const card of base) merged.set(card.id, card);
  for (const card of saved) merged.set(card.id, card);
  return Array.from(merged.values());
}

export function saveCustomCard(gameId: string, card: CustomCardDef): void {
  const map = readCustomCardMap();
  const list = map[gameId] ? [...map[gameId]] : [];
  const idx = list.findIndex((c) => c.id === card.id);
  if (idx >= 0) list[idx] = card;
  else list.unshift(card);
  map[gameId] = list;
  writeCustomCardMap(map);
}

export function bindNfcUidToCard(gameId: string, cardId: string, nfcUid: string): CustomCardDef | null {
  const normalizedUid = nfcUid.trim().toUpperCase();
  const existing = getCustomCardsForGame(gameId).find((c) => c.id === cardId);
  if (!existing) return null;
  const updated: CustomCardDef = { ...existing, nfcUid: normalizedUid };
  saveCustomCard(gameId, updated);
  return updated;
}

export function getGameById(id: string): GameConfig {
  const all = getAllGames();
  const base = all.find((g) => g.id === id) ?? all[0];
  return {
    ...base,
    customCards: getCustomCardsForGame(base.id),
  };
}
