import type { GameState, MetaDataset, RecommendationResult } from '@qa-tft/shared-types';
import { analyzeLobbyPool } from './champion-pool.js';
import { DEFAULT_PIVOT_WEIGHTS, recommendComps, type PivotWeights } from './pivot-recommender.js';
import { recommendAugments } from './augment-recommender.js';
import { evaluateShop } from './shop-evaluator.js';
import { analyzeActiveTraits } from './trait-analyzer.js';
import { recommendItems } from './item-recommender.js';

export interface EngineOptions {
  pivotWeights?: Partial<PivotWeights>;
  topCompsCount?: number;
}

/**
 * Main facade orchestrating lobby scouting, active trait analysis,
 * comp/pivot scoring, augment ranking, item crafting, and shop evaluation.
 */
export class RecommendationEngine {
  private readonly weights: PivotWeights;
  private readonly topCompsCount: number;

  constructor(
    private dataset: MetaDataset,
    options: EngineOptions = {},
  ) {
    this.weights = { ...DEFAULT_PIVOT_WEIGHTS, ...options.pivotWeights };
    this.topCompsCount = options.topCompsCount ?? 3;
  }

  public updateDataset(dataset: MetaDataset): void {
    this.dataset = dataset;
  }

  public recommend(state: GameState): RecommendationResult {
    const start = performance.now();

    const lobbyScout = analyzeLobbyPool(state, this.dataset);
    const activeTraits = analyzeActiveTraits(state, this.dataset);
    const recommendedComps = recommendComps(
      state,
      this.dataset,
      lobbyScout,
      this.weights,
      this.topCompsCount,
    );
    const augmentRecommendations = recommendAugments(state, this.dataset, recommendedComps);
    const shopRecommendations = evaluateShop(state, this.dataset, recommendedComps, activeTraits);
    const { itemRecommendations, carouselPriorities } = recommendItems(
      state,
      this.dataset,
      recommendedComps,
    );

    const computationMs = Math.round((performance.now() - start) * 100) / 100;

    return {
      generatedAt: Date.now(),
      computationMs,
      stage: state.stage,
      recommendedComps,
      augmentRecommendations,
      shopRecommendations,
      lobbyScout,
      activeTraits,
      itemRecommendations,
      carouselPriorities,
    };
  }
}
