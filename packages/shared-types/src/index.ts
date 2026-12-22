/**
 * Shared TypeScript contracts for QA-TFT.
 * Used across the core recommendation engine, Overwolf GEP adapter,
 * meta data pipeline, and future overlay UI.
 */

export type CostTier = 1 | 2 | 3 | 4 | 5;
export type StarLevel = 1 | 2 | 3;
export type AugmentTier = 'silver' | 'gold' | 'prismatic';
export type AugmentCategory = 'econ' | 'combat' | 'trait' | 'reroll' | 'item' | 'leveling';
export type CompPlaystyle = 'reroll_1' | 'reroll_2' | 'reroll_3' | 'fast_8' | 'fast_9' | 'standard';

export interface SetConfig {
  setNumber: number;
  patch: string;
  locale: string;
  /** Maximum copies per unique champion in the shared lobby pool, keyed by cost tier */
  poolSizesByCost: Record<CostTier, number>;
  /** Typical champion counts needed to reach each star level */
  copiesPerStar: Record<StarLevel, number>;
  /** Gold thresholds that grant interest */
  interestBreakpoints: number[];
}

export interface ChampionDefinition {
  /** Normalized identifier, e.g. "TFT_Ahri" */
  id: string;
  name: string;
  cost: CostTier;
  traits: string[];
  roles?: Array<'carry' | 'tank' | 'support' | 'utility'>;
  /** Optional portrait URL (local asset, CommunityDragon, or Data Dragon fallback) */
  iconUrl?: string;
}

export interface TraitBreakpoint {
  minUnits: number;
  style: 'bronze' | 'silver' | 'gold' | 'chromatic';
}

export interface TraitDefinition {
  id: string;
  name: string;
  breakpoints: TraitBreakpoint[];
  iconUrl?: string;
}

export interface ItemDefinition {
  id: string;
  name: string;
  isComponent: boolean;
  /** For completed items, the 2 component IDs that build it */
  components?: [string, string];
  iconUrl?: string;
}

export interface AugmentDefinition {
  id: string;
  name: string;
  tier: AugmentTier;
  category: AugmentCategory;
  /** Base meta rating normalized 0..100 (higher is stronger) */
  baseMetaScore: number;
  /** Traits that strongly synergize with this augment */
  synergyTraits?: string[];
  /** Comps that strongly synergize with this augment */
  synergyCompIds?: string[];
  /** Playstyles that benefit most from this augment */
  synergyPlaystyles?: CompPlaystyle[];
  /** Stage preference multipliers, e.g. { "2-1": 1.15, "4-2": 0.8 } */
  stageAffinity?: Record<string, number>;
  description?: string;
  iconUrl?: string;
}

export interface MetaCompUnit {
  championId: string;
  /** Whether this unit is core to the comp identity or optional/flex */
  role: 'carry' | 'tank' | 'core' | 'flex';
  /** Ideal star level for the unit */
  targetStar: StarLevel;
  /** Best-in-slot completed item IDs */
  recommendedItems?: string[];
  /** Preferred priority weight inside the comp (0.1..2.0) */
  importance?: number;
}

export interface MetaComp {
  id: string;
  name: string;
  tier: 'S' | 'A' | 'B' | 'C';
  playstyle: CompPlaystyle;
  /** Normalized strength from meta stats (0..100) */
  metaScore: number;
  avgPlacement?: number;
  top4Rate?: number;
  winRate?: number;
  /** Primary trait IDs activated by this comp */
  keyTraits: string[];
  units: MetaCompUnit[];
  /** Ideal augments for this comp */
  preferredAugments?: string[];
  /** Brief Vietnamese transition notes shown to player */
  transitionHint?: string;
}

export interface MetaDataset {
  config: SetConfig;
  champions: ChampionDefinition[];
  traits: TraitDefinition[];
  items: ItemDefinition[];
  augments: AugmentDefinition[];
  comps: MetaComp[];
}

export interface BoardUnit {
  championId: string;
  star: StarLevel;
  items: string[];
  cell?: { row: number; col: number };
}

export interface ShopSlot {
  slotIndex: number;
  championId: string | null;
  purchased?: boolean;
}

export interface OpponentState {
  playerId: string;
  summonerName: string;
  hp: number;
  level: number;
  isAlive: boolean;
  boardUnits: BoardUnit[];
  benchUnits?: BoardUnit[];
  augmentsChosen?: string[];
}

export interface GameState {
  matchId?: string;
  patch: string;
  setNumber: number;
  /** e.g. "2-1", "3-2", "4-2" */
  stage: string;
  hp: number;
  gold: number;
  level: number;
  /** Positive = win streak, negative = loss streak */
  streak: number;
  boardUnits: BoardUnit[];
  benchUnits: BoardUnit[];
  shopSlots: ShopSlot[];
  /** Component item IDs currently sitting on item bench */
  componentItems: string[];
  /** Completed item IDs on bench or equipped */
  completedItems: string[];
  augmentsChosen: string[];
  /** Current 3 augment choices when an augment selection screen is active */
  augmentChoices: string[];
  opponents: OpponentState[];
  /** Previously recommended comp ID to prevent rapid flip-flopping (hysteresis) */
  committedCompId?: string;
  timestamp: number;
}

export interface ChampionPoolEntry {
  championId: string;
  name: string;
  cost: CostTier;
  totalInPool: number;
  takenBySelf: number;
  takenByOpponents: number;
  remaining: number;
  /** Percentage of pool depleted (0..1) */
  depletionRatio: number;
}

export interface CompContestedInfo {
  compId: string;
  /** Number of alive opponents significantly contesting this comp */
  contestantCount: number;
  /** Contesting opponent names */
  contestantNames: string[];
  /** Normalized contested penalty 0..100 */
  contestedPenalty: number;
  /** Key carry/core units that are heavily taken */
  scarceUnits: Array<{
    championId: string;
    name: string;
    remaining: number;
    totalInPool: number;
  }>;
}

export interface CompRecommendation {
  comp: MetaComp;
  totalScore: number;
  isPrimary: boolean;
  isPivotOption: boolean;
  breakdown: {
    metaStrength: number;
    unitMatch: number;
    itemMatch: number;
    augmentFit: number;
    contestedPenalty: number;
    commitmentBonus: number;
  };
  contested: CompContestedInfo;
  matchedUnitIds: string[];
  missingCoreUnitIds: string[];
  reasons: string[];
}

export interface AugmentRecommendation {
  augment: AugmentDefinition;
  rank: number;
  totalScore: number;
  breakdown: {
    baseMeta: number;
    compSynergy: number;
    traitSynergy: number;
    stageFit: number;
    situationBonus: number;
  };
  reasons: string[];
}

export type ShopAction =
  | 'UPGRADE_3STAR'
  | 'UPGRADE_2STAR'
  | 'CORE'
  | 'PIVOT'
  | 'PAIR'
  | 'TRAIT_FLEX'
  | 'SKIP';

export interface ShopSlotRecommendation {
  slotIndex: number;
  championId: string | null;
  championName: string | null;
  cost: number;
  action: ShopAction;
  priority: number;
  shouldBuy: boolean;
  econWarning?: string;
  reasons: string[];
}

export interface LobbyScoutSummary {
  aliveOpponents: number;
  poolByChampion: Record<string, ChampionPoolEntry>;
  contestedByComp: Record<string, CompContestedInfo>;
  mostContestedChampions: ChampionPoolEntry[];
}

export interface ActiveTraitStatus {
  traitId: string;
  name: string;
  count: number;
  activeBreakpoint: number | null;
  activeStyle: 'bronze' | 'silver' | 'gold' | 'chromatic' | null;
  nextBreakpoint: number | null;
  unitsNeededForNext: number | null;
  isActive: boolean;
}

export interface ItemCraftRecommendation {
  itemId: string;
  name: string;
  components: [string, string];
  componentNames: [string, string];
  targetChampionId?: string;
  targetChampionName?: string;
  targetRole?: 'carry' | 'tank' | 'core' | 'flex';
  isBisMatch: boolean;
  priority: number;
  reason: string;
}

export interface CarouselPriorityItem {
  componentId: string;
  name: string;
  neededForItems: string[];
  priority: number;
}

export interface RecommendationResult {
  generatedAt: number;
  computationMs: number;
  stage: string;
  recommendedComps: CompRecommendation[];
  augmentRecommendations: AugmentRecommendation[];
  shopRecommendations: ShopSlotRecommendation[];
  lobbyScout: LobbyScoutSummary;
  activeTraits: ActiveTraitStatus[];
  itemRecommendations: ItemCraftRecommendation[];
  carouselPriorities: CarouselPriorityItem[];
}

export type GameStateListener = (state: GameState) => void;

/**
 * Adapter contract implemented by OverwolfGEPProvider, MockGameStateProvider,
 * or any future ScreenCapture/CV provider.
 */
export interface IGameStateProvider {
  readonly name: string;
  start(): Promise<void>;
  stop(): Promise<void>;
  getCurrentState(): GameState | null;
  subscribe(listener: GameStateListener): () => void;
}
