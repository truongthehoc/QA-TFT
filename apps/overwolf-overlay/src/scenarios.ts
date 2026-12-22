import type { GameState, MetaDataset, ShopSlot } from '@qa-tft/shared-types';
import rawDataset from '../../../data/snapshots/sample-meta.json';

export const META_DATASET = rawDataset as unknown as MetaDataset;

export interface ScenarioPreset {
  id: string;
  label: string;
  description: string;
  createState: () => GameState;
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'contested-3-2',
    label: 'Bị tranh bài (3-2)',
    description: '2 đối thủ cùng giữ Ahri — kiểm tra thuật toán xoay bài & cảnh báo lợi tức',
    createState: () => ({
      matchId: 'sim-contested-32',
      patch: META_DATASET.config.patch,
      setNumber: META_DATASET.config.setNumber,
      stage: '3-2',
      hp: 68,
      gold: 31,
      level: 6,
      streak: 2,
      boardUnits: [
        { championId: 'champ_lux', star: 2, items: ['item_shojin'] },
        { championId: 'champ_zyra', star: 1, items: [] },
        { championId: 'champ_swain', star: 1, items: ['item_warmog'] },
        { championId: 'champ_poppy', star: 2, items: [] },
        { championId: 'champ_vi', star: 1, items: [] },
        { championId: 'champ_caitlyn', star: 1, items: [] },
      ],
      benchUnits: [
        { championId: 'champ_swain', star: 1, items: [] },
        { championId: 'champ_vayne', star: 1, items: [] },
      ],
      shopSlots: [
        { slotIndex: 0, championId: 'champ_swain' },
        { slotIndex: 1, championId: 'champ_ahri' },
        { slotIndex: 2, championId: 'champ_aphelios' },
        { slotIndex: 3, championId: 'champ_trundle' },
        { slotIndex: 4, championId: 'champ_jinx' },
      ],
      componentItems: ['item_rod', 'item_bow', 'item_glove'],
      completedItems: ['item_shojin', 'item_warmog'],
      augmentsChosen: ['aug_arcanist_crest'],
      augmentChoices: ['aug_jeweled_lotus', 'aug_rich_get_richer', 'aug_trade_sector'],
      opponents: [
        {
          playerId: 'opp_1',
          summonerName: 'Kỳ Thủ A',
          hp: 75,
          level: 6,
          isAlive: true,
          boardUnits: [
            { championId: 'champ_ahri', star: 2, items: ['item_shojin'] },
            { championId: 'champ_swain', star: 2, items: [] },
            { championId: 'champ_orianna', star: 1, items: [] },
            { championId: 'champ_lux', star: 2, items: [] },
          ],
        },
        {
          playerId: 'opp_2',
          summonerName: 'Kỳ Thủ B',
          hp: 62,
          level: 6,
          isAlive: true,
          boardUnits: [
            { championId: 'champ_ahri', star: 1, items: ['item_rabadon'] },
            { championId: 'champ_sejuani', star: 1, items: [] },
            { championId: 'champ_swain', star: 1, items: [] },
            { championId: 'champ_syndra', star: 1, items: [] },
          ],
        },
        {
          playerId: 'opp_3',
          summonerName: 'Kỳ Thủ C',
          hp: 80,
          level: 6,
          isAlive: true,
          boardUnits: [
            { championId: 'champ_jinx', star: 2, items: ['item_guinsoo'] },
            { championId: 'champ_vi', star: 2, items: [] },
          ],
        },
      ],
      committedCompId: 'comp_arcanist_ahri',
      timestamp: Date.now(),
    }),
  },
  {
    id: 'early-2-1',
    label: 'Đầu game (2-1)',
    description: 'Máu cao, ưu tiên tích lũy kinh tế và chọn lõi mở hướng bài',
    createState: () => ({
      matchId: 'sim-early-21',
      patch: META_DATASET.config.patch,
      setNumber: META_DATASET.config.setNumber,
      stage: '2-1',
      hp: 96,
      gold: 12,
      level: 4,
      streak: 1,
      boardUnits: [
        { championId: 'champ_caitlyn', star: 1, items: [] },
        { championId: 'champ_poppy', star: 1, items: [] },
        { championId: 'champ_vi', star: 1, items: [] },
      ],
      benchUnits: [{ championId: 'champ_caitlyn', star: 1, items: [] }],
      shopSlots: [
        { slotIndex: 0, championId: 'champ_caitlyn' },
        { slotIndex: 1, championId: 'champ_jinx' },
        { slotIndex: 2, championId: 'champ_lux' },
        { slotIndex: 3, championId: 'champ_trundle' },
        { slotIndex: 4, championId: 'champ_zyra' },
      ],
      componentItems: ['item_bow', 'item_bf_sword', 'item_vest'],
      completedItems: [],
      augmentsChosen: [],
      augmentChoices: ['aug_rich_get_richer', 'aug_trade_sector', 'aug_cybernetic_bulk'],
      opponents: [
        {
          playerId: 'opp_1',
          summonerName: 'Kỳ Thủ D',
          hp: 100,
          level: 4,
          isAlive: true,
          boardUnits: [
            { championId: 'champ_lux', star: 2, items: [] },
            { championId: 'champ_zyra', star: 1, items: [] },
          ],
        },
      ],
      timestamp: Date.now(),
    }),
  },
  {
    id: 'low-hp-4-2',
    label: 'Máu thấp (4-2)',
    description: 'Ưu tiên lõi giao tranh, nâng cấp 2★ giữ máu và tránh tranh bài',
    createState: () => ({
      matchId: 'sim-lowhp-42',
      patch: META_DATASET.config.patch,
      setNumber: META_DATASET.config.setNumber,
      stage: '4-2',
      hp: 28,
      gold: 42,
      level: 8,
      streak: -3,
      boardUnits: [
        { championId: 'champ_fiora', star: 1, items: ['item_bt', 'item_ie'] },
        { championId: 'champ_yasuo', star: 2, items: [] },
        { championId: 'champ_ekko', star: 2, items: [] },
        { championId: 'champ_galio', star: 1, items: ['item_warmog'] },
        { championId: 'champ_poppy', star: 2, items: [] },
      ],
      benchUnits: [{ championId: 'champ_fiora', star: 1, items: [] }],
      shopSlots: [
        { slotIndex: 0, championId: 'champ_fiora' },
        { slotIndex: 1, championId: 'champ_viego' },
        { slotIndex: 2, championId: 'champ_aphelios' },
        { slotIndex: 3, championId: 'champ_ahri' },
        { slotIndex: 4, championId: 'champ_lulu' },
      ],
      componentItems: ['item_bow', 'item_glove'],
      completedItems: ['item_bt', 'item_ie', 'item_warmog'],
      augmentsChosen: ['aug_slayer_heart', 'aug_jeweled_lotus'],
      augmentChoices: ['aug_cybernetic_bulk', 'aug_rich_get_richer', 'aug_trade_sector'],
      opponents: [
        {
          playerId: 'opp_1',
          summonerName: 'Kỳ Thủ E',
          hp: 65,
          level: 8,
          isAlive: true,
          boardUnits: [
            { championId: 'champ_ahri', star: 2, items: ['item_shojin'] },
            { championId: 'champ_sejuani', star: 2, items: [] },
            { championId: 'champ_swain', star: 2, items: [] },
          ],
        },
        {
          playerId: 'opp_2',
          summonerName: 'Kỳ Thủ F',
          hp: 58,
          level: 8,
          isAlive: true,
          boardUnits: [
            { championId: 'champ_aphelios', star: 2, items: ['item_guinsoo'] },
            { championId: 'champ_vayne', star: 2, items: [] },
          ],
        },
      ],
      committedCompId: 'comp_slayer_fiora',
      timestamp: Date.now(),
    }),
  },
];

export function generateRandomShop(): ShopSlot[] {
  const pool = META_DATASET.champions;
  return Array.from({ length: 5 }, (_, slotIndex) => {
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return {
      slotIndex,
      championId: pick.id,
      purchased: false,
    };
  });
}

export function applyShopPurchase(state: GameState, slotIndex: number): GameState {
  const slot = state.shopSlots[slotIndex];
  if (!slot || !slot.championId || slot.purchased) return state;

  const champ = META_DATASET.champions.find((c) => c.id === slot.championId);
  const cost = champ?.cost ?? 1;
  if (state.gold < cost) return state;

  const nextShop = state.shopSlots.map((s) =>
    s.slotIndex === slotIndex ? { ...s, purchased: true } : s,
  );

  // Merge simple 1★ pair -> 2★ or 2★ pair -> 3★ directly in bench/board for snappy UX
  const allBoard = [...state.boardUnits];
  const allBench = [...state.benchUnits];
  const oneStars = [
    ...allBoard.map((u, idx) => ({ loc: 'board' as const, idx, u })),
    ...allBench.map((u, idx) => ({ loc: 'bench' as const, idx, u })),
  ].filter((x) => x.u.championId === slot.championId && x.u.star === 1);

  if (oneStars.length >= 2) {
    // Upgrade first copy to 2★ and remove the second
    const first = oneStars[0];
    const second = oneStars[1];
    if (first.loc === 'board') {
      allBoard[first.idx] = { ...first.u, star: 2 };
    } else {
      allBench[first.idx] = { ...first.u, star: 2 };
    }
    if (second.loc === 'board') {
      allBoard.splice(second.idx, 1);
    } else {
      allBench.splice(second.idx, 1);
    }
  } else {
    allBench.push({ championId: slot.championId, star: 1, items: [] });
  }

  return {
    ...state,
    gold: state.gold - cost,
    boardUnits: allBoard,
    benchUnits: allBench,
    shopSlots: nextShop,
    timestamp: Date.now(),
  };
}
