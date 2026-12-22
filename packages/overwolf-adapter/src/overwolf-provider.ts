import type { GameState, GameStateListener, IGameStateProvider } from '@qa-tft/shared-types';
import { mergeOverwolfPayloadIntoState, type OverwolfTftInfoPayload } from './gep-parser.js';

/** Overwolf Game ID for Teamfight Tactics */
export const TFT_OVERWOLF_GAME_ID = 21570;

/** Required Overwolf GEP features for QA-TFT */
export const TFT_GEP_REQUIRED_FEATURES = [
  'gep_internal',
  'game_info',
  'match_info',
  'roster',
  'board',
  'bench',
  'store',
  'me',
  'augments',
] as const;

export interface OverwolfGepRuntime {
  setRequiredFeatures(
    features: readonly string[],
    callback: (result: { success?: boolean; error?: string }) => void,
  ): void;
  onInfoUpdates2: {
    addListener(callback: (event: { info?: OverwolfTftInfoPayload }) => void): void;
    removeListener(callback: (event: { info?: OverwolfTftInfoPayload }) => void): void;
  };
  getInfo(callback: (result: { success?: boolean; res?: OverwolfTftInfoPayload }) => void): void;
}

export interface OverwolfProviderOptions {
  patch: string;
  setNumber: number;
  /** Optional runtime injection for unit tests or non-Overwolf sandboxes */
  runtime?: OverwolfGepRuntime;
}

function getGlobalOverwolfGep(): OverwolfGepRuntime | undefined {
  const maybeGlobal = globalThis as unknown as {
    overwolf?: { games?: { events?: OverwolfGepRuntime } };
  };
  return maybeGlobal.overwolf?.games?.events;
}

/**
 * Overwolf Game Events Provider implementation of IGameStateProvider.
 * Safely operates in read-only advisory mode (compliant with Riot Vanguard policy).
 */
export class OverwolfGEPProvider implements IGameStateProvider {
  public readonly name = 'overwolf-gep';
  private state: GameState | null = null;
  private listeners = new Set<GameStateListener>();
  private runtime: OverwolfGepRuntime | undefined;
  private boundInfoListener: ((event: { info?: OverwolfTftInfoPayload }) => void) | null = null;

  constructor(private readonly options: OverwolfProviderOptions) {
    this.runtime = options.runtime;
  }

  public async start(): Promise<void> {
    const gep = this.runtime ?? getGlobalOverwolfGep();
    if (!gep) {
      throw new Error(
        'Overwolf GEP runtime not detected. Run inside Overwolf client or inject a mock runtime.',
      );
    }
    this.runtime = gep;

    await new Promise<void>((resolve, reject) => {
      gep.setRequiredFeatures(TFT_GEP_REQUIRED_FEATURES, (res) => {
        if (res.success === false) {
          reject(new Error(`Failed to register Overwolf TFT features: ${res.error ?? 'unknown error'}`));
          return;
        }
        resolve();
      });
    });

    this.boundInfoListener = (event) => {
      if (!event.info) return;
      this.applyPayload(event.info);
    };
    gep.onInfoUpdates2.addListener(this.boundInfoListener);

    // Fetch initial snapshot if already in a match
    gep.getInfo((result) => {
      if (result.success && result.res) {
        this.applyPayload(result.res);
      }
    });
  }

  public async stop(): Promise<void> {
    if (this.runtime && this.boundInfoListener) {
      this.runtime.onInfoUpdates2.removeListener(this.boundInfoListener);
    }
    this.boundInfoListener = null;
  }

  public getCurrentState(): GameState | null {
    return this.state;
  }

  public subscribe(listener: GameStateListener): () => void {
    this.listeners.add(listener);
    if (this.state) {
      listener(this.state);
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Also exposed for deterministic testing & replay playback */
  public applyPayload(payload: OverwolfTftInfoPayload): GameState {
    this.state = mergeOverwolfPayloadIntoState(this.state, payload, {
      patch: this.options.patch,
      setNumber: this.options.setNumber,
    });
    for (const listener of this.listeners) {
      listener(this.state);
    }
    return this.state;
  }
}
