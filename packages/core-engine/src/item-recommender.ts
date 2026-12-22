import type {
  CarouselPriorityItem,
  ChampionDefinition,
  CompRecommendation,
  GameState,
  ItemCraftRecommendation,
  ItemDefinition,
  MetaDataset,
} from '@qa-tft/shared-types';

function countComponents(componentIds: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const id of componentIds) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

function canCraft(
  components: [string, string],
  available: Map<string, number>,
): boolean {
  const [c1, c2] = components;
  if (c1 === c2) {
    return (available.get(c1) ?? 0) >= 2;
  }
  return (available.get(c1) ?? 0) >= 1 && (available.get(c2) ?? 0) >= 1;
}

function collectEquippedOrBenchCompletedItems(state: GameState): Map<string, number> {
  const counts = new Map<string, number>();
  for (const itemId of state.completedItems) {
    counts.set(itemId, (counts.get(itemId) ?? 0) + 1);
  }
  for (const unit of state.boardUnits) {
    for (const itemId of unit.items) {
      counts.set(itemId, (counts.get(itemId) ?? 0) + 1);
    }
  }
  return counts;
}

export interface ItemAnalysisResult {
  itemRecommendations: ItemCraftRecommendation[];
  carouselPriorities: CarouselPriorityItem[];
}

/**
 * Recommends optimal completed items to craft from bench components and
 * ranks missing components to prioritize on carousel (Vòng đi chợ).
 */
export function recommendItems(
  state: GameState,
  dataset: MetaDataset,
  topComps: CompRecommendation[],
): ItemAnalysisResult {
  const itemById = new Map<string, ItemDefinition>(dataset.items.map((i) => [i.id, i]));
  const champById = new Map<string, ChampionDefinition>(dataset.champions.map((c) => [c.id, c]));
  const availableComponents = countComponents(state.componentItems);
  const ownedCompleted = collectEquippedOrBenchCompletedItems(state);

  const primaryComp = topComps[0]?.comp;
  const completedItems = dataset.items.filter((i) => !i.isComponent && i.components);

  // Map target BIS items from primary comp (and secondary comps at lower weight)
  const targetMetaByItemId = new Map<
    string,
    { championId: string; championName: string; role: 'carry' | 'tank' | 'core' | 'flex'; isPrimary: boolean }
  >();

  topComps.slice(0, 2).forEach((rec, compIdx) => {
    const isPrimary = compIdx === 0;
    for (const unit of rec.comp.units) {
      if (!unit.recommendedItems) continue;
      for (const itemId of unit.recommendedItems) {
        if (!targetMetaByItemId.has(itemId)) {
          targetMetaByItemId.set(itemId, {
            championId: unit.championId,
            championName: champById.get(unit.championId)?.name ?? unit.championId,
            role: unit.role,
            isPrimary,
          });
        }
      }
    }
  });

  // 1. Craftable completed items right now
  const craftable: ItemCraftRecommendation[] = [];

  for (const item of completedItems) {
    const comps = item.components!;
    if (!canCraft(comps, availableComponents)) continue;

    const target = targetMetaByItemId.get(item.id);
    const alreadyHave = ownedCompleted.get(item.id) ?? 0;
    const compNames: [string, string] = [
      itemById.get(comps[0])?.name ?? comps[0],
      itemById.get(comps[1])?.name ?? comps[1],
    ];

    let priority = 35;
    let isBisMatch = false;
    let reason = `Có thể ghép linh hoạt từ ${compNames[0]} + ${compNames[1]}`;

    if (target) {
      isBisMatch = target.isPrimary;
      const roleBoost = target.role === 'carry' ? 50 : target.role === 'tank' ? 40 : 25;
      const primaryBoost = target.isPrimary ? 12 : 0;
      const duplicatePenalty = alreadyHave > 0 ? 20 : 0;
      priority = Math.max(10, Math.min(100, 38 + roleBoost + primaryBoost - duplicatePenalty));

      const roleLabel =
        target.role === 'carry'
          ? 'chủ lực'
          : target.role === 'tank'
            ? 'chống chịu'
            : 'khung';
      reason = target.isPrimary
        ? `Đồ chuẩn (BIS) cho ${roleLabel} ${target.championName}`
        : `Hợp hướng xoay bài cho ${target.championName}`;
      if (alreadyHave > 0) {
        reason += ` (đã có ${alreadyHave} cái)`;
      }
    } else if (state.hp <= 40) {
      priority = 52;
      reason = 'Nên ghép sớm để giữ máu khi HP thấp';
    }

    craftable.push({
      itemId: item.id,
      name: item.name,
      components: comps,
      componentNames: compNames,
      targetChampionId: target?.championId,
      targetChampionName: target?.championName,
      targetRole: target?.role,
      isBisMatch,
      priority,
      reason,
    });
  }

  craftable.sort((a, b) => b.priority - a.priority || a.name.localeCompare(b.name, 'vi'));

  // 2. Carousel priorities (missing component pieces to finish primary comp BIS)
  const carouselScore = new Map<string, { score: number; neededFor: Set<string> }>();

  if (primaryComp) {
    for (const unit of primaryComp.units) {
      if (!unit.recommendedItems || (unit.role !== 'carry' && unit.role !== 'tank')) continue;
      for (const itemId of unit.recommendedItems) {
        if ((ownedCompleted.get(itemId) ?? 0) > 0) continue;
        const def = itemById.get(itemId);
        if (!def?.components) continue;

        const [c1, c2] = def.components;
        const has1 = (availableComponents.get(c1) ?? 0) > 0;
        const has2 = (availableComponents.get(c2) ?? 0) > 0;
        const weight = unit.role === 'carry' ? 28 : 18;

        const addNeed = (compId: string, bonus: number) => {
          const entry = carouselScore.get(compId) ?? { score: 0, neededFor: new Set<string>() };
          entry.score += bonus;
          entry.neededFor.add(def.name);
          carouselScore.set(compId, entry);
        };

        if (c1 === c2) {
          if ((availableComponents.get(c1) ?? 0) === 1) {
            addNeed(c1, weight + 14); // 1 piece away!
          } else if ((availableComponents.get(c1) ?? 0) === 0) {
            addNeed(c1, weight);
          }
        } else {
          if (has1 && !has2) {
            addNeed(c2, weight + 14); // 1 piece away from completing BIS!
          } else if (!has1 && has2) {
            addNeed(c1, weight + 14);
          } else if (!has1 && !has2) {
            addNeed(c1, Math.round(weight * 0.6));
            addNeed(c2, Math.round(weight * 0.6));
          }
        }
      }
    }
  }

  const carouselPriorities: CarouselPriorityItem[] = [...carouselScore.entries()]
    .map(([componentId, data]) => ({
      componentId,
      name: itemById.get(componentId)?.name ?? componentId,
      neededForItems: [...data.neededFor],
      priority: data.score,
    }))
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 4);

  return {
    itemRecommendations: craftable,
    carouselPriorities,
  };
}
