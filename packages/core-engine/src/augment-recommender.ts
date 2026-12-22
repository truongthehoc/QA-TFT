import type {
  AugmentRecommendation,
  CompRecommendation,
  GameState,
  MetaDataset,
} from '@qa-tft/shared-types';

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function getActiveBoardTraits(state: GameState, dataset: MetaDataset): Map<string, number> {
  const champById = new Map(dataset.champions.map((c) => [c.id, c]));
  const uniqueUnits = new Set(state.boardUnits.map((u) => u.championId));
  const traitCounts = new Map<string, number>();

  for (const champId of uniqueUnits) {
    const champ = champById.get(champId);
    if (!champ) continue;
    for (const traitId of champ.traits) {
      traitCounts.set(traitId, (traitCounts.get(traitId) ?? 0) + 1);
    }
  }
  return traitCounts;
}

/**
 * Ranks the currently offered augment choices using base meta rating,
 * synergy with top recommended comps / active traits, stage affinity,
 * and current HP/economy situation.
 */
export function recommendAugments(
  state: GameState,
  dataset: MetaDataset,
  topComps: CompRecommendation[],
): AugmentRecommendation[] {
  if (state.augmentChoices.length === 0) return [];

  const augById = new Map(dataset.augments.map((a) => [a.id, a]));
  const traitById = new Map(dataset.traits.map((t) => [t.id, t]));
  const activeTraits = getActiveBoardTraits(state, dataset);
  const primaryComp = topComps[0]?.comp;
  const topCompIds = new Set(topComps.map((c) => c.comp.id));

  const results: AugmentRecommendation[] = state.augmentChoices.map((augmentId) => {
    const augment = augById.get(augmentId) ?? {
      id: augmentId,
      name: augmentId,
      tier: 'gold',
      category: 'combat',
      baseMetaScore: 60,
    };

    const baseMeta = augment.baseMetaScore;
    let compSynergy = 0;
    let traitSynergy = 0;
    let situationBonus = 0;
    const reasons: string[] = [];

    if (primaryComp) {
      if (primaryComp.preferredAugments?.includes(augment.id)) {
        compSynergy += 22;
        reasons.push(`Lõi chuẩn cho bài ${primaryComp.name}`);
      } else if (augment.synergyCompIds?.includes(primaryComp.id)) {
        compSynergy += 18;
        reasons.push(`Rất hợp bài ${primaryComp.name}`);
      } else if (augment.synergyCompIds?.some((id) => topCompIds.has(id))) {
        compSynergy += 10;
        reasons.push('Hỗ trợ tốt các phương án xoay bài');
      }

      if (augment.synergyPlaystyles?.includes(primaryComp.playstyle)) {
        compSynergy += 8;
      }
    }

    if (augment.synergyTraits && augment.synergyTraits.length > 0) {
      let bestTraitCount = 0;
      let bestTraitName = '';
      for (const traitId of augment.synergyTraits) {
        const count = activeTraits.get(traitId) ?? 0;
        if (count > bestTraitCount) {
          bestTraitCount = count;
          bestTraitName = traitById.get(traitId)?.name ?? traitId;
        }
      }
      if (bestTraitCount >= 2) {
        traitSynergy = Math.min(18, bestTraitCount * 6);
        reasons.push(`Cộng hưởng mốc ${bestTraitName} (${bestTraitCount} tướng)`);
      } else if (bestTraitCount === 1) {
        traitSynergy = 6;
      }
    }

    const affinity = augment.stageAffinity?.[state.stage] ?? 1.0;
    const stageFit = round1((affinity - 1.0) * 60);
    if (stageFit >= 6) {
      reasons.push(`Mạnh ở vòng ${state.stage}`);
    } else if (stageFit <= -8) {
      reasons.push(`Hơi muộn khi chọn ở vòng ${state.stage}`);
    }

    // Situation heuristics: HP pressure & economy state
    if (state.hp <= 40) {
      if (augment.category === 'combat' || augment.category === 'item') {
        situationBonus += 10;
        reasons.push('Ưu tiên sức mạnh giao tranh để giữ máu thấp');
      } else if (augment.category === 'econ' || augment.category === 'reroll') {
        situationBonus -= 10;
        reasons.push('Máu thấp, hạn chế chọn lõi kinh tế thuần');
      }
    } else if (state.stage === '2-1' && augment.category === 'econ') {
      situationBonus += 8;
      reasons.push('Đầu game tốt để tích lũy kinh tế');
    }

    if (augment.category === 'reroll' && state.gold < 20 && state.stage === '4-2') {
      situationBonus -= 6;
    }

    if (reasons.length === 0) {
      reasons.push(`Điểm meta nền ổn định (${baseMeta}/100)`);
    }

    const totalScore = round1(Math.max(0, Math.min(100, baseMeta * 0.72 + compSynergy + traitSynergy + stageFit + situationBonus + 12)));

    return {
      augment,
      rank: 0,
      totalScore,
      breakdown: {
        baseMeta: round1(baseMeta),
        compSynergy: round1(compSynergy),
        traitSynergy: round1(traitSynergy),
        stageFit: round1(stageFit),
        situationBonus: round1(situationBonus),
      },
      reasons,
    };
  });

  results.sort((a, b) => b.totalScore - a.totalScore);
  return results.map((item, idx) => ({ ...item, rank: idx + 1 }));
}
