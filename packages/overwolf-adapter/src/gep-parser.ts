import type {
  BoardUnit,
  GameState,
  OpponentState,
  ShopSlot,
  StarLevel,
} from '@qa-tft/shared-types';

/**
 * Subset of Overwolf TFT GEP (Game ID: 21570) info payloads.
 * Kept intentionally tolerant because Riot/Overwolf occasionally rename or omit fields per patch.
 */
export interface OverwolfTftInfoPayload {
  match_info?: {
    match_id?: string;
    round_type?: string;
    round_name?: string;
    patch?: string;
    set_number?: number;
  };
  me?: {
    health?: string | number;
    gold?: string | number;
    xp?: {
      level?: number;
    };
    level?: number;
    streak?: number;
  };
  board?: Record<string, RawOverwolfUnit>;
  bench?: Record<string, RawOverwolfUnit>;
  store?: {
    shop_pieces?: Record<string, RawOverwolfShopPiece>;
  };
  roster?: Record<string, RawOverwolfOpponent>;
  augments?: {
    picked?: string[];
    offered?: string[];
  };
}

export interface RawOverwolfUnit {
  name?: string;
  champion_id?: string;
  level?: number;
  star?: number;
  items?: Array<{ name?: string; id?: string } | string>;
  cell?: { row?: number; col?: number };
}

export interface RawOverwolfShopPiece {
  name?: string;
  champion_id?: string;
  sold?: boolean;
}

export interface RawOverwolfOpponent {
  summoner_name?: string;
  name?: string;
  health?: number;
  level?: number;
  is_alive?: boolean;
  board?: Record<string, RawOverwolfUnit>;
  bench?: Record<string, RawOverwolfUnit>;
  augments?: string[];
}

function normalizeStar(raw?: number): StarLevel {
  if (raw && raw >= 3) return 3;
  if (raw === 2) return 2;
  return 1;
}

function parseNumber(raw: string | number | undefined, fallback: number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function parseItemIds(rawItems?: Array<{ name?: string; id?: string } | string>): string[] {
  if (!rawItems) return [];
  return rawItems
    .map((item) => (typeof item === 'string' ? item : item.id ?? item.name ?? ''))
    .filter(Boolean);
}

function parseUnitsMap(raw?: Record<string, RawOverwolfUnit>): BoardUnit[] {
  if (!raw) return [];
  const units: BoardUnit[] = [];
  for (const entry of Object.values(raw)) {
    const championId = entry.champion_id ?? entry.name;
    if (!championId) continue;
    units.push({
      championId,
      star: normalizeStar(entry.star ?? entry.level),
      items: parseItemIds(entry.items),
      cell:
        entry.cell?.row !== undefined && entry.cell?.col !== undefined
          ? { row: entry.cell.row, col: entry.cell.col }
          : undefined,
    });
  }
  return units;
}

function parseShopSlots(rawShop?: Record<string, RawOverwolfShopPiece>): ShopSlot[] {
  if (!rawShop) return [];
  const slots: ShopSlot[] = [];
  for (const [key, piece] of Object.entries(rawShop)) {
    const numericIndex = Number(key.replace(/\D+/g, ''));
    const slotIndex = Number.isFinite(numericIndex) ? numericIndex : slots.length;
    slots.push({
      slotIndex,
      championId: piece.champion_id ?? piece.name ?? null,
      purchased: Boolean(piece.sold),
    });
  }
  return slots.sort((a, b) => a.slotIndex - b.slotIndex);
}

function parseOpponents(rawRoster?: Record<string, RawOverwolfOpponent>): OpponentState[] {
  if (!rawRoster) return [];
  return Object.entries(rawRoster).map(([playerId, opp]) => {
    const hp = opp.health ?? 0;
    return {
      playerId,
      summonerName: opp.summoner_name ?? opp.name ?? playerId,
      hp,
      level: opp.level ?? 1,
      isAlive: opp.is_alive ?? hp > 0,
      boardUnits: parseUnitsMap(opp.board),
      benchUnits: parseUnitsMap(opp.bench),
      augmentsChosen: opp.augments,
    };
  });
}

/**
 * Merges an Overwolf GEP info snapshot/update into the normalized GameState.
 */
export function mergeOverwolfPayloadIntoState(
  prev: GameState | null,
  payload: OverwolfTftInfoPayload,
  defaults: { patch: string; setNumber: number },
): GameState {
  const base: GameState = prev ?? {
    patch: defaults.patch,
    setNumber: defaults.setNumber,
    stage: '1-1',
    hp: 100,
    gold: 0,
    level: 1,
    streak: 0,
    boardUnits: [],
    benchUnits: [],
    shopSlots: [],
    componentItems: [],
    completedItems: [],
    augmentsChosen: [],
    augmentChoices: [],
    opponents: [],
    timestamp: Date.now(),
  };

  return {
    ...base,
    matchId: payload.match_info?.match_id ?? base.matchId,
    patch: payload.match_info?.patch ?? base.patch,
    setNumber: payload.match_info?.set_number ?? base.setNumber,
    stage: payload.match_info?.round_name ?? base.stage,
    hp: payload.me?.health !== undefined ? parseNumber(payload.me.health, base.hp) : base.hp,
    gold: payload.me?.gold !== undefined ? parseNumber(payload.me.gold, base.gold) : base.gold,
    level: payload.me?.xp?.level ?? payload.me?.level ?? base.level,
    streak: payload.me?.streak ?? base.streak,
    boardUnits: payload.board ? parseUnitsMap(payload.board) : base.boardUnits,
    benchUnits: payload.bench ? parseUnitsMap(payload.bench) : base.benchUnits,
    shopSlots: payload.store?.shop_pieces ? parseShopSlots(payload.store.shop_pieces) : base.shopSlots,
    augmentsChosen: payload.augments?.picked ?? base.augmentsChosen,
    augmentChoices: payload.augments?.offered ?? base.augmentChoices,
    opponents: payload.roster ? parseOpponents(payload.roster) : base.opponents,
    timestamp: Date.now(),
  };
}
