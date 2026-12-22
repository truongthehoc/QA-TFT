import type {
  BoardUnit,
  ChampionDefinition,
  ChampionPoolEntry,
  CompContestedInfo,
  GameState,
  LobbyScoutSummary,
  MetaComp,
  MetaDataset,
  StarLevel,
} from '@qa-tft/shared-types';

function countUnitCopies(
  units: BoardUnit[],
  copiesPerStar: Record<StarLevel, number>,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const unit of units) {
    const copies = copiesPerStar[unit.star] ?? 1;
    counts.set(unit.championId, (counts.get(unit.championId) ?? 0) + copies);
  }
  return counts;
}

function computeCompContestedInfo(
  comp: MetaComp,
  state: GameState,
  poolByChampion: Record<string, ChampionPoolEntry>,
  copiesPerStar: Record<StarLevel, number>,
): CompContestedInfo {
  const coreUnits = comp.units.filter((u) => u.role === 'carry' || u.role === 'tank' || u.role === 'core');
  const carryIds = new Set(comp.units.filter((u) => u.role === 'carry').map((u) => u.championId));
  const coreIdSet = new Set(coreUnits.map((u) => u.championId));

  const contestantNames: string[] = [];
  let opponentOverlapPenalty = 0;

  for (const opponent of state.opponents) {
    if (!opponent.isAlive) continue;

    const oppUnits = [...opponent.boardUnits, ...(opponent.benchUnits ?? [])];
    const oppCounts = countUnitCopies(oppUnits, copiesPerStar);

    let matchedCore = 0;
    let carriesHeld = 0;
    for (const unitId of coreIdSet) {
      const held = oppCounts.get(unitId) ?? 0;
      if (held > 0) {
        matchedCore += 1;
        if (carryIds.has(unitId)) {
          carriesHeld += held;
        }
      }
    }

    const overlapRatio = coreUnits.length > 0 ? matchedCore / coreUnits.length : 0;
    // Consider an opponent contesting if they share >= 40% of core units OR hold >= 2 copies of a carry
    if (overlapRatio >= 0.4 || carriesHeld >= 2) {
      contestantNames.push(opponent.summonerName);
      opponentOverlapPenalty += 18 + Math.min(20, carriesHeld * 6);
    } else if (carriesHeld === 1) {
      opponentOverlapPenalty += 8;
    }
  }

  const scarceUnits: CompContestedInfo['scarceUnits'] = [];
  let scarcityPenalty = 0;

  for (const compUnit of comp.units) {
    if (compUnit.role !== 'carry' && compUnit.role !== 'tank') continue;
    const pool = poolByChampion[compUnit.championId];
    if (!pool) continue;

    const opponentShare = pool.totalInPool > 0 ? pool.takenByOpponents / pool.totalInPool : 0;
    if (opponentShare >= 0.3 || pool.remaining <= 3) {
      scarceUnits.push({
        championId: pool.championId,
        name: pool.name,
        remaining: pool.remaining,
        totalInPool: pool.totalInPool,
      });
      scarcityPenalty += compUnit.role === 'carry' ? opponentShare * 35 : opponentShare * 18;
    }
  }

  const contestedPenalty = Math.min(100, Math.round(opponentOverlapPenalty + scarcityPenalty));

  return {
    compId: comp.id,
    contestantCount: contestantNames.length,
    contestantNames,
    contestedPenalty,
    scarceUnits,
  };
}

/**
 * Analyzes champion pool depletion and comp contestation across self + all alive opponents.
 */
export function analyzeLobbyPool(state: GameState, dataset: MetaDataset): LobbyScoutSummary {
  const { poolSizesByCost, copiesPerStar } = dataset.config;
  const champById = new Map<string, ChampionDefinition>(dataset.champions.map((c) => [c.id, c]));

  const selfCounts = countUnitCopies([...state.boardUnits, ...state.benchUnits], copiesPerStar);
  const opponentCounts = new Map<string, number>();

  let aliveOpponents = 0;
  for (const opponent of state.opponents) {
    if (!opponent.isAlive) continue;
    aliveOpponents += 1;
    const oppCounts = countUnitCopies(
      [...opponent.boardUnits, ...(opponent.benchUnits ?? [])],
      copiesPerStar,
    );
    for (const [championId, copies] of oppCounts.entries()) {
      opponentCounts.set(championId, (opponentCounts.get(championId) ?? 0) + copies);
    }
  }

  const poolByChampion: Record<string, ChampionPoolEntry> = {};
  for (const champ of dataset.champions) {
    const totalInPool = poolSizesByCost[champ.cost] ?? 10;
    const takenBySelf = selfCounts.get(champ.id) ?? 0;
    const takenByOpponents = opponentCounts.get(champ.id) ?? 0;
    const remaining = Math.max(0, totalInPool - takenBySelf - takenByOpponents);
    const depletionRatio = totalInPool > 0 ? Math.min(1, (takenBySelf + takenByOpponents) / totalInPool) : 0;

    poolByChampion[champ.id] = {
      championId: champ.id,
      name: champ.name,
      cost: champ.cost,
      totalInPool,
      takenBySelf,
      takenByOpponents,
      remaining,
      depletionRatio,
    };
  }

  // Track any unknown champion IDs seen in game state safely
  for (const champId of new Set([...selfCounts.keys(), ...opponentCounts.keys()])) {
    if (poolByChampion[champId]) continue;
    const def = champById.get(champId);
    const cost = def?.cost ?? 4;
    const totalInPool = poolSizesByCost[cost] ?? 10;
    const takenBySelf = selfCounts.get(champId) ?? 0;
    const takenByOpponents = opponentCounts.get(champId) ?? 0;
    poolByChampion[champId] = {
      championId: champId,
      name: def?.name ?? champId,
      cost,
      totalInPool,
      takenBySelf,
      takenByOpponents,
      remaining: Math.max(0, totalInPool - takenBySelf - takenByOpponents),
      depletionRatio: Math.min(1, (takenBySelf + takenByOpponents) / totalInPool),
    };
  }

  const contestedByComp: Record<string, CompContestedInfo> = {};
  for (const comp of dataset.comps) {
    contestedByComp[comp.id] = computeCompContestedInfo(comp, state, poolByChampion, copiesPerStar);
  }

  const mostContestedChampions = Object.values(poolByChampion)
    .filter((entry) => entry.takenByOpponents > 0)
    .sort((a, b) => b.depletionRatio - a.depletionRatio || b.takenByOpponents - a.takenByOpponents)
    .slice(0, 6);

  return {
    aliveOpponents,
    poolByChampion,
    contestedByComp,
    mostContestedChampions,
  };
}
