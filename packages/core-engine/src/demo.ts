import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { GameState, MetaDataset } from '@qa-tft/shared-types';
import { RecommendationEngine } from './engine.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const datasetPath = resolve(__dirname, '../../../data/snapshots/sample-meta.json');
const dataset = JSON.parse(readFileSync(datasetPath, 'utf-8')) as MetaDataset;

const mockState: GameState = {
  matchId: 'demo-match-01',
  patch: dataset.config.patch,
  setNumber: dataset.config.setNumber,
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
      summonerName: 'PlayerA',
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
      summonerName: 'PlayerB',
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
      summonerName: 'PlayerC',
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
};

const engine = new RecommendationEngine(dataset);
const result = engine.recommend(mockState);

console.log('=== QA-TFT CORE ENGINE DEMO ===');
console.log(`Vòng: ${result.stage} | Máu: ${mockState.hp} | Vàng: ${mockState.gold} | Thời gian tính: ${result.computationMs}ms`);
console.log('');

console.log('--- 1. TOP ĐỘI HÌNH & XOAY BÀI ---');
for (const [idx, rec] of result.recommendedComps.entries()) {
  const tag = rec.isPrimary ? '[BÀI CHÍNH]' : '[XOAY BÀI]';
  console.log(`${idx + 1}. ${tag} ${rec.comp.name} — Điểm: ${rec.totalScore} (Tranh: ${rec.contested.contestantCount} nhà)`);
  console.log(`   Lý do: ${rec.reasons.join(' | ')}`);
}
console.log('');

console.log('--- 2. GỢI Ý CHỌN LÕI (AUGMENT) ---');
for (const aug of result.augmentRecommendations) {
  console.log(`#${aug.rank} ${aug.augment.name} — Điểm: ${aug.totalScore}`);
  console.log(`   Lý do: ${aug.reasons.join(' | ')}`);
}
console.log('');

console.log('--- 3. GỢI Ý MUA TƯỚNG (SHOP) ---');
for (const slot of result.shopRecommendations) {
  const buyText = slot.shouldBuy ? 'MUA' : 'BỎ QUA';
  const warn = slot.econWarning ? ` [${slot.econWarning}]` : '';
  console.log(`Ô ${slot.slotIndex + 1}: ${slot.championName} (${slot.cost} vàng) -> ${buyText} (${slot.action})${warn}`);
  console.log(`   ${slot.reasons.join(' | ')}`);
}
console.log('');

console.log('--- 4. TƯỚNG ĐANG BỊ TRANH NHIỀU NHẤT ---');
for (const pool of result.lobbyScout.mostContestedChampions.slice(0, 4)) {
  console.log(`- ${pool.name} (${pool.cost}v): còn ${pool.remaining}/${pool.totalInPool} (đối thủ giữ ${pool.takenByOpponents})`);
}
console.log('');

console.log('--- 5. TỘC / HỆ TRÊN SÂN ---');
for (const trait of result.activeTraits) {
  const nextInfo = trait.unitsNeededForNext !== null ? ` (thiếu ${trait.unitsNeededForNext} lên mốc ${trait.nextBreakpoint})` : ' (đã tối đa)';
  console.log(`- ${trait.name}: ${trait.count}${trait.isActive ? ` [${trait.activeStyle?.toUpperCase()} ${trait.activeBreakpoint}]` : ' [Chưa kích]'}${nextInfo}`);
}
console.log('');

console.log('--- 6. GỢI Ý GHÉP ĐỒ (TỪ MẢNH ĐỒ TRÊN BENCH) ---');
for (const item of result.itemRecommendations.slice(0, 4)) {
  console.log(`- ${item.name} (${item.componentNames.join(' + ')}) — Ưu tiên ${item.priority}${item.isBisMatch ? ' [BIS]' : ''}`);
  console.log(`   ${item.reason}`);
}
console.log('');

console.log('--- 7. ƯU TIÊN NHẶT VÒNG ĐI CHỢ (CAROUSEL) ---');
for (const comp of result.carouselPriorities) {
  console.log(`- ${comp.name} -> cần cho: ${comp.neededForItems.join(', ')}`);
}
