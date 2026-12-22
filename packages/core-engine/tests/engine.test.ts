import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { GameState, MetaDataset } from '@qa-tft/shared-types';
import {
  RecommendationEngine,
  analyzeActiveTraits,
  analyzeLobbyPool,
  evaluateShop,
  findUnlockedTraitBreakpoints,
  recommendAugments,
  recommendComps,
  recommendItems,
} from '../src/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataset = JSON.parse(
  readFileSync(resolve(__dirname, '../../../data/snapshots/sample-meta.json'), 'utf-8'),
) as MetaDataset;

function baseState(overrides: Partial<GameState> = {}): GameState {
  return {
    patch: dataset.config.patch,
    setNumber: dataset.config.setNumber,
    stage: '3-2',
    hp: 70,
    gold: 30,
    level: 6,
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
    ...overrides,
  };
}

describe('analyzeLobbyPool', () => {
  it('subtracts self and alive opponent copies correctly (2-star = 3 copies)', () => {
    const state = baseState({
      boardUnits: [{ championId: 'champ_ahri', star: 1, items: [] }],
      opponents: [
        {
          playerId: 'o1',
          summonerName: 'A',
          hp: 50,
          level: 7,
          isAlive: true,
          boardUnits: [{ championId: 'champ_ahri', star: 2, items: [] }],
        },
        {
          playerId: 'o2',
          summonerName: 'Dead',
          hp: 0,
          level: 6,
          isAlive: false,
          boardUnits: [{ championId: 'champ_ahri', star: 2, items: [] }],
        },
      ],
    });

    const scout = analyzeLobbyPool(state, dataset);
    const ahri = scout.poolByChampion['champ_ahri'];
    expect(ahri.totalInPool).toBe(10);
    expect(ahri.takenBySelf).toBe(1);
    expect(ahri.takenByOpponents).toBe(3); // dead opponent excluded
    expect(ahri.remaining).toBe(6);
  });

  it('flags heavily contested comps', () => {
    const state = baseState({
      opponents: [
        {
          playerId: 'o1',
          summonerName: 'Contest1',
          hp: 70,
          level: 7,
          isAlive: true,
          boardUnits: [
            { championId: 'champ_ahri', star: 2, items: [] },
            { championId: 'champ_swain', star: 2, items: [] },
            { championId: 'champ_sejuani', star: 1, items: [] },
          ],
        },
        {
          playerId: 'o2',
          summonerName: 'Contest2',
          hp: 65,
          level: 7,
          isAlive: true,
          boardUnits: [
            { championId: 'champ_ahri', star: 1, items: [] },
            { championId: 'champ_orianna', star: 1, items: [] },
            { championId: 'champ_swain', star: 1, items: [] },
          ],
        },
      ],
    });

    const scout = analyzeLobbyPool(state, dataset);
    const ahriContested = scout.contestedByComp['comp_arcanist_ahri'];
    expect(ahriContested.contestantCount).toBe(2);
    expect(ahriContested.contestedPenalty).toBeGreaterThan(40);
  });
});

describe('recommendComps', () => {
  it('recommends pivoting away when primary comp is heavily contested', () => {
    const state = baseState({
      completedItems: ['item_guinsoo', 'item_ie'],
      boardUnits: [
        { championId: 'champ_poppy', star: 2, items: [] },
        { championId: 'champ_sejuani', star: 1, items: [] },
      ],
      opponents: [
        {
          playerId: 'o1',
          summonerName: 'Ahri1',
          hp: 80,
          level: 7,
          isAlive: true,
          boardUnits: [
            { championId: 'champ_ahri', star: 2, items: [] },
            { championId: 'champ_swain', star: 2, items: [] },
            { championId: 'champ_orianna', star: 1, items: [] },
          ],
        },
        {
          playerId: 'o2',
          summonerName: 'Ahri2',
          hp: 75,
          level: 7,
          isAlive: true,
          boardUnits: [
            { championId: 'champ_ahri', star: 2, items: [] },
            { championId: 'champ_swain', star: 1, items: [] },
            { championId: 'champ_lux', star: 2, items: [] },
          ],
        },
      ],
    });

    const scout = analyzeLobbyPool(state, dataset);
    const comps = recommendComps(state, dataset, scout);
    expect(comps[0].comp.id).toBe('comp_marksman_aphelios');
    expect(comps[0].isPrimary).toBe(true);
  });
});

describe('recommendAugments', () => {
  it('prefers combat augments over econ augments when HP is critically low', () => {
    const state = baseState({
      stage: '4-2',
      hp: 25,
      gold: 18,
      augmentChoices: ['aug_rich_get_richer', 'aug_cybernetic_bulk'],
    });

    const scout = analyzeLobbyPool(state, dataset);
    const comps = recommendComps(state, dataset, scout);
    const augs = recommendAugments(state, dataset, comps);
    expect(augs[0].augment.id).toBe('aug_cybernetic_bulk');
    expect(augs[0].rank).toBe(1);
  });
});

describe('evaluateShop', () => {
  it('prioritizes 2-star upgrades and warns about breaking interest breakpoints', () => {
    const state = baseState({
      gold: 30,
      boardUnits: [
        { championId: 'champ_lux', star: 1, items: [] },
        { championId: 'champ_ahri', star: 1, items: [] },
      ],
      benchUnits: [{ championId: 'champ_lux', star: 1, items: [] }],
      shopSlots: [
        { slotIndex: 0, championId: 'champ_lux' },
        { slotIndex: 1, championId: 'champ_aphelios' },
        { slotIndex: 2, championId: 'champ_trundle' },
      ],
      committedCompId: 'comp_arcanist_ahri',
    });

    const scout = analyzeLobbyPool(state, dataset);
    const comps = recommendComps(state, dataset, scout);
    const shop = evaluateShop(state, dataset, comps);

    expect(shop[0].action).toBe('UPGRADE_2STAR');
    expect(shop[0].shouldBuy).toBe(true);
    expect(shop[0].econWarning).toBeUndefined(); // upgrades bypass soft econ guard warning

    expect(shop[1].action).toBe('PIVOT');
    expect(shop[1].econWarning).toContain('30 vàng');
  });
});

describe('analyzeActiveTraits', () => {
  it('counts unique champions toward traits and computes next breakpoints', () => {
    const state = baseState({
      boardUnits: [
        { championId: 'champ_lux', star: 2, items: [] },
        { championId: 'champ_lux', star: 1, items: [] }, // duplicate should NOT count twice
        { championId: 'champ_zyra', star: 1, items: [] },
        { championId: 'champ_swain', star: 1, items: [] },
      ],
    });

    const traits = analyzeActiveTraits(state, dataset);
    const arcanist = traits.find((t) => t.traitId === 'trait_arcanist');
    expect(arcanist?.count).toBe(3);
    expect(arcanist?.isActive).toBe(true);
    expect(arcanist?.activeBreakpoint).toBe(2);
    expect(arcanist?.activeStyle).toBe('bronze');
    expect(arcanist?.nextBreakpoint).toBe(4);
    expect(arcanist?.unitsNeededForNext).toBe(1);

    const unlocks = findUnlockedTraitBreakpoints('champ_ahri', state, dataset, traits);
    expect(unlocks.some((u) => u.traitId === 'trait_arcanist' && u.newBreakpoint === 4)).toBe(true);
  });
});

describe('recommendItems', () => {
  it('suggests BIS craftable items and carousel component priorities', () => {
    const state = baseState({
      componentItems: ['item_rod', 'item_bow', 'item_belt'],
      completedItems: [],
      boardUnits: [{ championId: 'champ_aphelios', star: 1, items: [] }],
      committedCompId: 'comp_marksman_aphelios',
    });

    const scout = analyzeLobbyPool(state, dataset);
    const comps = recommendComps(state, dataset, scout);
    const { itemRecommendations, carouselPriorities } = recommendItems(state, dataset, comps);

    expect(itemRecommendations[0].itemId).toBe('item_guinsoo');
    expect(itemRecommendations[0].isBisMatch).toBe(true);
    expect(itemRecommendations[0].targetChampionName).toBe('Aphelios');
    expect(carouselPriorities.length).toBeGreaterThan(0);
    // Belt + Belt = Warmog or Bow/Glove for LW/IE
    expect(carouselPriorities.some((c) => c.componentId === 'item_glove' || c.componentId === 'item_belt')).toBe(true);
  });
});

describe('RecommendationEngine', () => {
  it('returns complete recommendations including traits and items quickly (< 25ms)', () => {
    const engine = new RecommendationEngine(dataset);
    const result = engine.recommend(
      baseState({
        boardUnits: [
          { championId: 'champ_lux', star: 2, items: [] },
          { championId: 'champ_zyra', star: 1, items: [] },
        ],
        componentItems: ['item_rod', 'item_bow'],
        augmentChoices: ['aug_jeweled_lotus', 'aug_rich_get_richer', 'aug_trade_sector'],
        shopSlots: [{ slotIndex: 0, championId: 'champ_ahri' }],
      }),
    );

    expect(result.recommendedComps.length).toBeGreaterThan(0);
    expect(result.augmentRecommendations.length).toBe(3);
    expect(result.shopRecommendations.length).toBe(1);
    expect(result.activeTraits.length).toBeGreaterThan(0);
    expect(result.itemRecommendations.length).toBeGreaterThan(0);
    expect(result.computationMs).toBeLessThan(25);
  });
});
