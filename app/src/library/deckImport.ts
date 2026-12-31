export interface DeckEntry {
  query: string;
  count: number;
  ygoPasscode?: string;
}

const MAX_UNIQUE_DECK_ENTRIES = 60;

const SECTION_HEADER_RE =
  /^(?:#.*|\/\/.*|!.*|(?:main|extra|side|deck|sideboard|commander|companion|pokemon|trainer|energy|pokémon)\b:?)$/i;

/**
 * Parses Yu-Gi-Oh! `.ydk` passcode lists as well as plain-text MTG/Pokémon/generic
 * decklists (e.g., `4 Lightning Bolt`, `3x Dark Magician`, `2 Charizard ex (OBF 125)`).
 * Deduplicates entries and caps at 60 unique cards per batch.
 */
export function parseDecklist(raw: string): DeckEntry[] {
  const byKey = new Map<string, DeckEntry>();
  const lines = raw.split(/\r?\n/);

  for (const original of lines) {
    const line = original.trim();
    if (!line) continue;
    if (SECTION_HEADER_RE.test(line)) continue;

    // 1. Numeric Yu-Gi-Oh! .ydk passcode
    if (/^\d{5,10}$/.test(line)) {
      const key = `ydk:${line}`;
      const existing = byKey.get(key);
      if (existing) existing.count += 1;
      else byKey.set(key, { query: line, count: 1, ygoPasscode: line });
      continue;
    }

    // 2. Quantity prefix: "3x Dark Magician", "4 Lightning Bolt", "2x Charizard ex"
    let count = 1;
    let namePart = line;
    const qtyMatch = line.match(/^(\d+)\s*[xX]?\s+(.+)$/);
    if (qtyMatch) {
      count = Math.max(1, Number(qtyMatch[1]) || 1);
      namePart = qtyMatch[2].trim();
    }

    // Strip trailing set/collector codes like "(OBF 125)", "[M21]", "SVI 166", "PH"
    namePart = namePart
      .replace(/\s*\([A-Za-z0-9-]{2,8}(?:\s+\d+[A-Za-z0-9/-]*)?\)\s*$/, '')
      .replace(/\s*\[[A-Za-z0-9-]{2,8}\]\s*$/, '')
      .replace(/\s+[A-Z]{2,5}\s+\d+[A-Za-z0-9/-]*(?:\s+PH)?\s*$/, '')
      .trim();

    if (namePart.length < 2) continue;

    const key = `name:${namePart.toLowerCase()}`;
    const existing = byKey.get(key);
    if (existing) existing.count += count;
    else byKey.set(key, { query: namePart, count });
  }

  return Array.from(byKey.values()).slice(0, MAX_UNIQUE_DECK_ENTRIES);
}
