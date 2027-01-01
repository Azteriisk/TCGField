export const CATALOG_PAGE_SIZE = 24;

export interface CatalogFilters {
  query: string;
  sort: string;
  // Yu-Gi-Oh!
  ygoType?: string;
  ygoAttribute?: string;
  ygoRace?: string;
  ygoLevel?: string;
  ygoArchetype?: string;
  // Magic: The Gathering
  mtgColors?: string[];
  mtgColorMatch?: 'blended' | 'exact';
  mtgColorIdentity?: string[];
  mtgCommanderOnly?: boolean;
  mtgType?: string;
  mtgSubtype?: string;
  mtgRarity?: string;
  mtgCmc?: string;
  mtgSet?: string;
  // Pokémon TCG
  pkmnSupertype?: string;
  pkmnType?: string;
  pkmnSubtype?: string;
  pkmnSet?: string;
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
  if (filters.ygoArchetype) url.searchParams.set('archetype', filters.ygoArchetype);
  if (filters.sort && filters.sort !== 'name') url.searchParams.set('sort', filters.sort);
  else url.searchParams.set('sort', 'name');

  return url.toString();
}

export function buildScryfallQuery(filters: CatalogFilters): string {
  const parts: string[] = [];
  const q = filters.query.trim();
  if (q) parts.push(q);
  if (filters.mtgCommanderOnly) parts.push('is:commander');
  if (filters.mtgColors && filters.mtgColors.length > 0) {
    const colorLetters = filters.mtgColors.join('').toLowerCase();
    if (filters.mtgColorMatch === 'blended') {
      parts.push(`id<=${colorLetters}`);
    } else {
      parts.push(`c:${colorLetters}`);
    }
  }
  if (filters.mtgColorIdentity && filters.mtgColorIdentity.length > 0) {
    const idLetters = filters.mtgColorIdentity.join('').toLowerCase();
    const token = `id<=${idLetters}`;
    if (!parts.includes(token)) parts.push(token);
  }
  if (filters.mtgType) {
    if (filters.mtgType === 'Noncreature') {
      parts.push('(t:instant OR t:sorcery OR t:enchantment OR t:artifact)');
    } else {
      parts.push(`t:${filters.mtgType.toLowerCase()}`);
    }
  }
  if (filters.mtgSubtype && filters.mtgSubtype.trim()) {
    const sub = filters.mtgSubtype.trim().toLowerCase().replace(/["\\]/g, '');
    if (sub) {
      parts.push(sub.includes(' ') ? `t:"${sub}"` : `t:${sub}`);
    }
  }
  if (filters.mtgSet) parts.push(`e:${filters.mtgSet.toLowerCase()}`);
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

export function buildTcgdexCatalogUrl(
  filters: CatalogFilters,
  page: number,
  pageSize = CATALOG_PAGE_SIZE,
): string {
  const safePage = Math.max(1, Math.floor(page));
  const safeSize = Math.max(1, Math.min(48, Math.floor(pageSize)));
  const url = new URL('https://api.tcgdex.net/v2/en/cards');
  url.searchParams.set('image', 'notnull:');
  url.searchParams.set('pagination:page', String(safePage));
  url.searchParams.set('pagination:itemsPerPage', String(safeSize));

  const q = filters.query.trim();
  if (q) url.searchParams.set('name', q);

  let category = '';
  if (filters.pkmnSupertype) {
    category = filters.pkmnSupertype === 'Pokémon' ? 'Pokemon' : filters.pkmnSupertype;
    url.searchParams.set('category', category);
  }

  if (filters.pkmnSubtype) {
    const sub = filters.pkmnSubtype;
    if (sub === 'Basic' || sub === 'VMAX' || sub === 'VSTAR' || sub === 'V') {
      url.searchParams.set('stage', sub);
    } else if (sub === 'Stage 1') {
      url.searchParams.set('stage', 'Stage1');
    } else if (sub === 'Stage 2') {
      url.searchParams.set('stage', 'Stage2');
    } else if (sub === 'Supporter' || sub === 'Item' || sub === 'Stadium') {
      category = 'Trainer';
      url.searchParams.set('category', 'Trainer');
      url.searchParams.set('trainerType', sub);
    } else if (sub === 'Special') {
      category = 'Energy';
      url.searchParams.set('category', 'Energy');
      url.searchParams.set('energyType', 'Special');
    } else if (sub === 'ex' && !q) {
      url.searchParams.set('name', 'ex');
    }
  }

  if (filters.pkmnType && category !== 'Trainer' && category !== 'Energy') {
    url.searchParams.set('types', filters.pkmnType);
  }
  if (filters.pkmnSet) {
    url.searchParams.set('set.id', filters.pkmnSet);
  }

  if (filters.sort === 'name') {
    url.searchParams.set('sort:field', 'name');
    url.searchParams.set('sort:order', 'ASC');
  } else if (filters.sort === '-hp') {
    url.searchParams.set('sort:field', 'hp');
    url.searchParams.set('sort:order', 'DESC');
  } else {
    url.searchParams.set('sort:field', 'id');
    url.searchParams.set('sort:order', 'DESC');
  }

  return url.toString();
}
