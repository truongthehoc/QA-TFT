import type {
  ActiveTraitStatus,
  ChampionDefinition,
  GameState,
  MetaDataset,
  TraitDefinition,
} from '@qa-tft/shared-types';

const STYLE_RANK: Record<string, number> = {
  chromatic: 4,
  gold: 3,
  silver: 2,
  bronze: 1,
};

/**
 * Computes active and pending trait synergies on the player's board.
 * Follows TFT rules: duplicate copies of the same champion count only once toward traits.
 */
export function analyzeActiveTraits(
  state: GameState,
  dataset: MetaDataset,
): ActiveTraitStatus[] {
  const champById = new Map<string, ChampionDefinition>(dataset.champions.map((c) => [c.id, c]));
  const traitById = new Map<string, TraitDefinition>(dataset.traits.map((t) => [t.id, t]));

  const uniqueChampIds = new Set(state.boardUnits.map((u) => u.championId));
  const traitCounts = new Map<string, number>();

  for (const champId of uniqueChampIds) {
    const champ = champById.get(champId);
    if (!champ) continue;
    for (const traitId of champ.traits) {
      traitCounts.set(traitId, (traitCounts.get(traitId) ?? 0) + 1);
    }
  }

  const statuses: ActiveTraitStatus[] = [];

  for (const [traitId, count] of traitCounts.entries()) {
    const trait = traitById.get(traitId);
    const breakpoints = [...(trait?.breakpoints ?? [])].sort((a, b) => a.minUnits - b.minUnits);

    let activeBreakpoint: number | null = null;
    let activeStyle: ActiveTraitStatus['activeStyle'] = null;
    let nextBreakpoint: number | null = null;

    for (const bp of breakpoints) {
      if (count >= bp.minUnits) {
        activeBreakpoint = bp.minUnits;
        activeStyle = bp.style;
      } else if (nextBreakpoint === null) {
        nextBreakpoint = bp.minUnits;
      }
    }

    statuses.push({
      traitId,
      name: trait?.name ?? traitId,
      count,
      activeBreakpoint,
      activeStyle,
      nextBreakpoint,
      unitsNeededForNext: nextBreakpoint !== null ? nextBreakpoint - count : null,
      isActive: activeBreakpoint !== null,
    });
  }

  return statuses.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    const rankA = a.activeStyle ? STYLE_RANK[a.activeStyle] ?? 0 : 0;
    const rankB = b.activeStyle ? STYLE_RANK[b.activeStyle] ?? 0 : 0;
    if (rankA !== rankB) return rankB - rankA;
    if (a.count !== b.count) return b.count - a.count;
    return a.name.localeCompare(b.name, 'vi');
  });
}

/**
 * Returns the names of traits that would reach a new breakpoint immediately
 * if the specified champion (not already on the board) were fielded.
 */
export function findUnlockedTraitBreakpoints(
  championId: string,
  state: GameState,
  dataset: MetaDataset,
  activeTraits: ActiveTraitStatus[],
): Array<{ traitId: string; name: string; newBreakpoint: number }> {
  const alreadyOnBoard = state.boardUnits.some((u) => u.championId === championId);
  if (alreadyOnBoard) return [];

  const champ = dataset.champions.find((c) => c.id === championId);
  if (!champ) return [];

  const statusByTrait = new Map(activeTraits.map((t) => [t.traitId, t]));
  const unlocked: Array<{ traitId: string; name: string; newBreakpoint: number }> = [];

  for (const traitId of champ.traits) {
    const status = statusByTrait.get(traitId);
    if (status && status.unitsNeededForNext === 1 && status.nextBreakpoint !== null) {
      unlocked.push({
        traitId,
        name: status.name,
        newBreakpoint: status.nextBreakpoint,
      });
    }
  }

  return unlocked;
}
