import customTemplateJson from '@games/custom-template/game.json';
import mtgJson from '@games/mtg/game.json';
import playingCardsJson from '@games/playing-cards/game.json';
import pokemonJson from '@games/pokemon/game.json';
import yugiohJson from '@games/yugioh/game.json';
import type { CustomCardDef, GameConfig } from '../types';

const CUSTOM_CARDS_STORAGE_KEY = 'tcgfield.customCards.v1';

export const BUILT_IN_GAMES: GameConfig[] = [
  yugiohJson as GameConfig,
  mtgJson as GameConfig,
  pokemonJson as GameConfig,
  playingCardsJson as GameConfig,
  customTemplateJson as GameConfig,
];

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
  const base = BUILT_IN_GAMES.find((g) => g.id === gameId)?.customCards ?? [];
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
  const base = BUILT_IN_GAMES.find((g) => g.id === id) ?? BUILT_IN_GAMES[0];
  return {
    ...base,
    customCards: getCustomCardsForGame(base.id),
  };
}
