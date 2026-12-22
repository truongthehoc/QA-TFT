import type {
  ActiveTraitStatus,
  ChampionDefinition,
  CompRecommendation,
  GameState,
  MetaDataset,
  ShopAction,
  ShopSlotRecommendation,
} from '@qa-tft/shared-types';
import { findUnlockedTraitBreakpoints } from './trait-analyzer.js';

function countOwnedCopies(state: GameState, dataset: MetaDataset): Map<string, number> {
  const { copiesPerStar } = dataset.config;
  const counts = new Map<string, number>();

  for (const unit of [...state.boardUnits, ...state.benchUnits]) {
    const copies = copiesPerStar[unit.star] ?? 1;
    counts.set(unit.championId, (counts.get(unit.championId) ?? 0) + copies);
  }
  return counts;
}

function getInterestBreakpointDropped(gold: number, cost: number, breakpoints: number[]): number | null {
  const after = gold - cost;
  if (after < 0) return null;

  for (let i = breakpoints.length - 1; i >= 0; i--) {
    const bp = breakpoints[i];
    if (gold >= bp && after < bp) {
      return bp;
    }
  }
  return null;
}

/**
 * Evaluates all 5 shop slots based on upgrade pairs, target primary/pivot comps,
 * active trait synergies, and economy interest breakpoints.
 */
export function evaluateShop(
  state: GameState,
  dataset: MetaDataset,
  topComps: CompRecommendation[],
  activeTraits: ActiveTraitStatus[] = [],
): ShopSlotRecommendation[] {
  const champById = new Map<string, ChampionDefinition>(dataset.champions.map((c) => [c.id, c]));
  const ownedCopies = countOwnedCopies(state, dataset);
  const breakpoints = dataset.config.interestBreakpoints;

  const primaryComp = topComps[0]?.comp;
  const pivotComps = topComps.slice(1).map((r) => r.comp);

  const primaryUnitRoles = new Map(primaryComp?.units.map((u) => [u.championId, u.role]) ?? []);
  const primaryUnitTargetStars = new Map(primaryComp?.units.map((u) => [u.championId, u.targetStar]) ?? []);
  const pivotUnitSet = new Set(pivotComps.flatMap((c) => c.units.map((u) => u.championId)));

  const activeTraitSet = new Set<string>();
  for (const unit of state.boardUnits) {
    const def = champById.get(unit.championId);
    if (!def) continue;
    for (const trait of def.traits) {
      activeTraitSet.add(trait);
    }
  }

  return state.shopSlots.map((slot) => {
    if (!slot.championId || slot.purchased) {
      return {
        slotIndex: slot.slotIndex,
        championId: null,
        championName: null,
        cost: 0,
        action: 'SKIP' as ShopAction,
        priority: 0,
        shouldBuy: false,
        reasons: [slot.purchased ? 'Đã mua' : 'Ô trống'],
      };
    }

    const champ = champById.get(slot.championId);
    const champName = champ?.name ?? slot.championId;
    const cost = champ?.cost ?? 1;
    const copiesHeld = ownedCopies.get(slot.championId) ?? 0;
    const primaryRole = primaryUnitRoles.get(slot.championId);
    const targetStar = primaryUnitTargetStars.get(slot.championId) ?? 2;
    const inPivot = pivotUnitSet.has(slot.championId);
    const unlockedTraits =
      activeTraits.length > 0
        ? findUnlockedTraitBreakpoints(slot.championId, state, dataset, activeTraits)
        : [];

    const reasons: string[] = [];
    let action: ShopAction = 'SKIP';
    let priority = 0;

    if (copiesHeld >= 8) {
      action = 'UPGRADE_3STAR';
      priority = 100;
      reasons.push(`Mua để lên ${champName} 3★!`);
    } else if (copiesHeld === 2) {
      action = 'UPGRADE_2STAR';
      priority = primaryRole ? 95 : 82;
      reasons.push(
        primaryRole
          ? `Lên ${champName} 2★ (tướng khung bài chính)`
          : `Lên ${champName} 2★ để giữ máu`,
      );
    } else if (primaryRole === 'carry' || primaryRole === 'tank') {
      action = 'CORE';
      priority = targetStar === 3 ? 88 : 85;
      reasons.push(`Chủ lực/chống chịu của ${primaryComp?.name ?? 'bài chính'}`);
    } else if (primaryRole === 'core' || primaryRole === 'flex') {
      action = 'CORE';
      priority = primaryRole === 'core' ? 75 : 62;
      reasons.push(`Tướng khung của ${primaryComp?.name ?? 'bài chính'}`);
    } else if (inPivot) {
      action = 'PIVOT';
      priority = 55;
      reasons.push('Giữ để mở hướng xoay bài dự phòng');
    } else if (unlockedTraits.length > 0) {
      action = 'TRAIT_FLEX';
      priority = 58;
      reasons.push(
        `Kích hoạt mốc ${unlockedTraits.map((t) => `${t.name} (${t.newBreakpoint})`).join(', ')}`,
      );
    } else if (copiesHeld === 1 && cost <= 3 && state.level <= 6) {
      action = 'PAIR';
      priority = 48;
      reasons.push('Tạo cặp nâng cấp đầu/giữa game');
    } else if (champ?.traits.some((t) => activeTraitSet.has(t)) && state.boardUnits.length < state.level) {
      action = 'TRAIT_FLEX';
      priority = 40;
      reasons.push('Bổ sung tạm kích hệ khi còn slot trống');
    } else {
      action = 'SKIP';
      priority = 10;
      reasons.push('Không thuộc bài chính hoặc hướng xoay ưu tiên');
    }

    if (unlockedTraits.length > 0 && action !== 'TRAIT_FLEX') {
      priority = Math.min(100, priority + 6);
      reasons.push(
        `Mở mốc ${unlockedTraits.map((t) => `${t.name} (${t.newBreakpoint})`).join(', ')}`,
      );
    }

    const canAfford = state.gold >= cost;
    const droppedBp = getInterestBreakpointDropped(state.gold, cost, breakpoints);
    let econWarning: string | undefined;

    if (!canAfford) {
      econWarning = `Thiếu vàng (cần ${cost} vàng, hiện có ${state.gold})`;
    } else if (droppedBp !== null && action !== 'UPGRADE_3STAR' && action !== 'UPGRADE_2STAR') {
      econWarning = `Cảnh báo lợi tức: mua sẽ tụt mốc ${droppedBp} vàng`;
    }

    const shouldBuy =
      canAfford &&
      action !== 'SKIP' &&
      (action === 'UPGRADE_3STAR' ||
        action === 'UPGRADE_2STAR' ||
        action === 'CORE' ||
        (action === 'PIVOT' && droppedBp === null) ||
        (action === 'PAIR' && droppedBp === null));

    return {
      slotIndex: slot.slotIndex,
      championId: slot.championId,
      championName: champName,
      cost,
      action,
      priority,
      shouldBuy,
      econWarning,
      reasons,
    };
  });
}
