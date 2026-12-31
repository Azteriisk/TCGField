export const CATALOG_PAGE_SIZE = 24;

export interface CatalogFilters {
  query: string;
  sort: string;
  // Yu-Gi-Oh!
  ygoType?: string;
  ygoAttribute?: string;
  ygoRace?: string;
  ygoLevel?: string;
  // Magic: The Gathering
  mtgColors?: string[];
  mtgType?: string;
  mtgRarity?: string;
  mtgCmc?: string;
  // Pokémon TCG
  pkmnSupertype?: string;
  pkmnType?: string;
  pkmnSubtype?: string;
  // Standard Playing Cards
  pcSuit?: string;
}

export function buildYgoCatalogUrl(
  baseUrl: string,
  filters: CatalogFilters,
  page: number,
  pageSize = CATALOG_PAGE_SIZE,
): string {
  const safePage = Math.max(1, Math.floor(page));
  const safeSize = Math.max(1, Math.min(48, Math.floor(pageSize)));
  const url = new URL(baseUrl || 'https://db.ygoprodeck.com/api/v7/cardinfo.php');
  url.searchParams.set('num', String(safeSize));
  url.searchParams.set('offset', String((safePage - 1) * safeSize));

  const q = filters.query.trim();
  if (q) {
    if (/^\d{5,10}$/.test(q)) url.searchParams.set('id', q);
    else url.searchParams.set('fname', q);
  }
  if (filters.ygoType) url.searchParams.set('type', filters.ygoType);
  if (filters.ygoAttribute) url.searchParams.set('attribute', filters.ygoAttribute);
  if (filters.ygoRace) url.searchParams.set('race', filters.ygoRace);
  if (filters.ygoLevel) url.searchParams.set('level', filters.ygoLevel);
  if (filters.sort && filters.sort !== 'name') url.searchParams.set('sort', filters.sort);
  else url.searchParams.set('sort', 'name');

  return url.toString();
}

export function buildScryfallQuery(filters: CatalogFilters): string {
  const parts: string[] = [];
  const q = filters.query.trim();
  if (q) parts.push(q);
  if (filters.mtgColors && filters.mtgColors.length > 0) {
    const colorLetters = filters.mtgColors.join('').toLowerCase();
    parts.push(`c:${colorLetters}`);
  }
  if (filters.mtgType) parts.push(`t:${filters.mtgType.toLowerCase()}`);
  if (filters.mtgRarity) parts.push(`r:${filters.mtgRarity.toLowerCase()}`);
  if (filters.mtgCmc) parts.push(`cmc${filters.mtgCmc}`);
  if (parts.length === 0) parts.push('game:paper');
  return parts.join(' ');
}

export function buildPokemonQuery(filters: CatalogFilters): string {
  const parts: string[] = [];
  const q = filters.query.trim().replace(/["\\]/g, '');
  if (q) parts.push(`name:"*${q}*"`);
  if (filters.pkmnSupertype) {
    const val = filters.pkmnSupertype;
    parts.push(val.includes(' ') ? `supertype:"${val}"` : `supertype:${val}`);
  }
  if (filters.pkmnType) parts.push(`types:${filters.pkmnType}`);
  if (filters.pkmnSubtype) {
    const sub = filters.pkmnSubtype;
    parts.push(sub.includes(' ') ? `subtypes:"${sub}"` : `subtypes:${sub}`);
  }
  return parts.join(' ');
}
