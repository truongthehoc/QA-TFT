import type {
  CompRecommendation,
  GameState,
  ItemDefinition,
  LobbyScoutSummary,
  MetaComp,
  MetaDataset,
} from '@qa-tft/shared-types';

export interface PivotWeights {
  metaStrength: number;
  unitMatch: number;
  itemMatch: number;
  augmentFit: number;
  contestedPenalty: number;
  commitmentBonus: number;
}

export const DEFAULT_PIVOT_WEIGHTS: PivotWeights = {
  metaStrength: 0.32,
  unitMatch: 0.28,
  itemMatch: 0.22,
  augmentFit: 0.18,
  contestedPenalty: 0.42,
  commitmentBonus: 5.5,
};

function computeUnitMatchScore(
  comp: MetaComp,
  state: GameState,
): { score: number; matchedUnitIds: string[]; missingCoreUnitIds: string[] } {
  const ownedUnits = [...state.boardUnits, ...state.benchUnits];
  const bestStarByChamp = new Map<string, number>();

  for (const unit of ownedUnits) {
    const prev = bestStarByChamp.get(unit.championId) ?? 0;
    if (unit.star > prev) {
      bestStarByChamp.set(unit.championId, unit.star);
    }
  }

  let weightedTotal = 0;
  let weightedHit = 0;
  const matchedUnitIds: string[] = [];
  const missingCoreUnitIds: string[] = [];

  for (const compUnit of comp.units) {
    const roleDefaultWeight =
      compUnit.role === 'carry' ? 1.8 : compUnit.role === 'tank' ? 1.4 : compUnit.role === 'core' ? 1.1 : 0.7;
    const weight = compUnit.importance ?? roleDefaultWeight;
    weightedTotal += weight;

    const ownedStar = bestStarByChamp.get(compUnit.championId);
    if (ownedStar) {
      matchedUnitIds.push(compUnit.championId);
      // Extra credit for holding 2-star or 3-star copies
      const starMultiplier = ownedStar >= 3 ? 1.25 : ownedStar === 2 ? 1.1 : 0.85;
      weightedHit += weight * Math.min(1, starMultiplier);
    } else if (compUnit.role === 'carry' || compUnit.role === 'tank' || compUnit.role === 'core') {
      missingCoreUnitIds.push(compUnit.championId);
    }
  }

  const score = weightedTotal > 0 ? Math.min(100, (weightedHit / weightedTotal) * 100) : 0;
  return { score, matchedUnitIds, missingCoreUnitIds };
}

function collectPlayerItems(state: GameState): {
  completedCounts: Map<string, number>;
  componentCounts: Map<string, number>;
} {
  const completedCounts = new Map<string, number>();
  const componentCounts = new Map<string, number>();

  for (const itemId of state.completedItems) {
    completedCounts.set(itemId, (completedCounts.get(itemId) ?? 0) + 1);
  }
  for (const unit of state.boardUnits) {
    for (const itemId of unit.items) {
      completedCounts.set(itemId, (completedCounts.get(itemId) ?? 0) + 1);
    }
  }
  for (const itemId of state.componentItems) {
    componentCounts.set(itemId, (componentCounts.get(itemId) ?? 0) + 1);
  }

  return { completedCounts, componentCounts };
}

function computeItemMatchScore(
  comp: MetaComp,
  state: GameState,
  itemById: Map<string, ItemDefinition>,
): number {
  const recommendedItems: string[] = [];
  for (const unit of comp.units) {
    if (unit.recommendedItems && (unit.role === 'carry' || unit.role === 'tank')) {
      recommendedItems.push(...unit.recommendedItems);
    }
  }
  if (recommendedItems.length === 0) return 50;

  const { completedCounts, componentCounts } = collectPlayerItems(state);
  const availCompleted = new Map(completedCounts);
  const availComponents = new Map(componentCounts);

  let matchedPoints = 0;
  for (const targetItemId of recommendedItems) {
    const completedLeft = availCompleted.get(targetItemId) ?? 0;
    if (completedLeft > 0) {
      matchedPoints += 1;
      availCompleted.set(targetItemId, completedLeft - 1);
      continue;
    }

    const def = itemById.get(targetItemId);
    if (def?.components) {
      const [c1, c2] = def.components;
      const has1 = (availComponents.get(c1) ?? 0) > 0;
      const has2 = (availComponents.get(c2) ?? 0) > 0;
      if (has1 && has2 && (c1 !== c2 || (availComponents.get(c1) ?? 0) >= 2)) {
        matchedPoints += 0.85;
        availComponents.set(c1, (availComponents.get(c1) ?? 0) - 1);
        availComponents.set(c2, (availComponents.get(c2) ?? 0) - 1);
      } else if (has1 || has2) {
        matchedPoints += 0.4;
        const used = has1 ? c1 : c2;
        availComponents.set(used, (availComponents.get(used) ?? 0) - 1);
      }
    }
  }

  return Math.min(100, (matchedPoints / Math.min(6, recommendedItems.length)) * 100);
}

function computeAugmentFitScore(comp: MetaComp, state: GameState, dataset: MetaDataset): number {
  if (state.augmentsChosen.length === 0) return 50;

  const augById = new Map(dataset.augments.map((a) => [a.id, a]));
  const compTraitSet = new Set(comp.keyTraits);
  const preferredSet = new Set(comp.preferredAugments ?? []);

  let totalFit = 0;
  for (const augId of state.augmentsChosen) {
    if (preferredSet.has(augId)) {
      totalFit += 95;
      continue;
    }
    const aug = augById.get(augId);
    if (!aug) {
      totalFit += 50;
      continue;
    }
    let score = 45;
    if (aug.synergyCompIds?.includes(comp.id)) score += 45;
    if (aug.synergyTraits?.some((t) => compTraitSet.has(t))) score += 25;
    if (aug.synergyPlaystyles?.includes(comp.playstyle)) score += 18;
    totalFit += Math.min(100, score);
  }

  return totalFit / state.augmentsChosen.length;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

/**
 * Ranks all meta comps for the current game state and lobby scouting info.
 * Includes hysteresis (`committedCompId`) so recommendations do not oscillate needlessly.
 */
export function recommendComps(
  state: GameState,
  dataset: MetaDataset,
  lobbyScout: LobbyScoutSummary,
  weights: PivotWeights = DEFAULT_PIVOT_WEIGHTS,
  topN = 3,
): CompRecommendation[] {
  const itemById = new Map(dataset.items.map((item) => [item.id, item]));

  const scored: CompRecommendation[] = dataset.comps.map((comp) => {
    const metaStrength = comp.metaScore;
    const { score: unitMatch, matchedUnitIds, missingCoreUnitIds } = computeUnitMatchScore(comp, state);
    const itemMatch = computeItemMatchScore(comp, state, itemById);
    const augmentFit = computeAugmentFitScore(comp, state, dataset);
    const contested = lobbyScout.contestedByComp[comp.id] ?? {
      compId: comp.id,
      contestantCount: 0,
      contestantNames: [],
      contestedPenalty: 0,
      scarceUnits: [],
    };
    const commitmentBonus = state.committedCompId === comp.id ? weights.commitmentBonus : 0;

    const rawScore =
      metaStrength * weights.metaStrength +
      unitMatch * weights.unitMatch +
      itemMatch * weights.itemMatch +
      augmentFit * weights.augmentFit -
      contested.contestedPenalty * weights.contestedPenalty +
      commitmentBonus;

    const totalScore = round1(Math.max(0, Math.min(100, rawScore)));

    const reasons: string[] = [];
    reasons.push(`Meta hạng ${comp.tier} (${metaStrength}/100)`);
    if (unitMatch >= 40) {
      reasons.push(`Khớp ${matchedUnitIds.length}/${comp.units.length} tướng khung`);
    }
    if (itemMatch >= 55) {
      reasons.push('Trang bị hiện tại rất phù hợp');
    }
    if (augmentFit >= 75 && state.augmentsChosen.length > 0) {
      reasons.push('Cộng hưởng tốt với Lõi đã chọn');
    }
    if (contested.contestantCount >= 2) {
      reasons.push(`Cảnh báo: ${contested.contestantCount} đối thủ đang tranh bài (${contested.contestantNames.join(', ')})`);
    } else if (contested.contestantCount === 1) {
      reasons.push(`Có 1 đối thủ trùng bài (${contested.contestantNames[0]})`);
    } else {
      reasons.push('Đường bài trống, ít bị tranh');
    }

    if (contested.scarceUnits.length > 0) {
      const scarceText = contested.scarceUnits
        .slice(0, 2)
        .map((u) => `${u.name} còn ${u.remaining}/${u.totalInPool}`)
        .join(', ');
      reasons.push(`Bể tướng cạn: ${scarceText}`);
    }

    return {
      comp,
      totalScore,
      isPrimary: false,
      isPivotOption: false,
      breakdown: {
        metaStrength: round1(metaStrength),
        unitMatch: round1(unitMatch),
        itemMatch: round1(itemMatch),
        augmentFit: round1(augmentFit),
        contestedPenalty: round1(contested.contestedPenalty),
        commitmentBonus: round1(commitmentBonus),
      },
      contested,
      matchedUnitIds,
      missingCoreUnitIds,
      reasons,
    };
  });

  scored.sort((a, b) => b.totalScore - a.totalScore);

  return scored.slice(0, topN).map((rec, index) => ({
    ...rec,
    isPrimary: index === 0,
    isPivotOption: index > 0,
  }));
}
