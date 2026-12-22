import { describe, expect, it, vi } from 'vitest';
import {
  OverwolfGEPProvider,
  type OverwolfGepRuntime,
  type OverwolfTftInfoPayload,
} from '../src/index.js';

function createMockRuntime(): {
  runtime: OverwolfGepRuntime;
  emit: (payload: OverwolfTftInfoPayload) => void;
} {
  let listener: ((event: { info?: OverwolfTftInfoPayload }) => void) | null = null;
  const runtime: OverwolfGepRuntime = {
    setRequiredFeatures: (_features, cb) => cb({ success: true }),
    onInfoUpdates2: {
      addListener: (cb) => {
        listener = cb;
      },
      removeListener: () => {
        listener = null;
      },
    },
    getInfo: (cb) => cb({ success: false }),
  };
  return {
    runtime,
    emit: (payload) => listener?.({ info: payload }),
  };
}

describe('OverwolfGEPProvider', () => {
  it('merges incremental GEP updates into normalized GameState and notifies subscribers', async () => {
    const { runtime, emit } = createMockRuntime();
    const provider = new OverwolfGEPProvider({
      patch: 'sample-14.x',
      setNumber: 14,
      runtime,
    });

    const spy = vi.fn();
    provider.subscribe(spy);
    await provider.start();

    emit({
      match_info: { match_id: 'm1', round_name: '3-2' },
      me: { health: '74', gold: '36', xp: { level: 6 } },
      store: {
        shop_pieces: {
          slot_0: { champion_id: 'champ_ahri', sold: false },
          slot_1: { champion_id: 'champ_swain', sold: true },
        },
      },
      augments: {
        offered: ['aug_jeweled_lotus', 'aug_rich_get_richer', 'aug_trade_sector'],
      },
      roster: {
        opp1: {
          summoner_name: 'EnemyA',
          health: 80,
          level: 6,
          board: { u0: { champion_id: 'champ_ahri', level: 2, items: ['item_shojin'] } },
        },
      },
    });

    expect(spy).toHaveBeenCalledTimes(1);
    const state = provider.getCurrentState();
    expect(state?.stage).toBe('3-2');
    expect(state?.hp).toBe(74);
    expect(state?.gold).toBe(36);
    expect(state?.level).toBe(6);
    expect(state?.shopSlots[0].championId).toBe('champ_ahri');
    expect(state?.shopSlots[1].purchased).toBe(true);
    expect(state?.opponents[0].summonerName).toBe('EnemyA');
    expect(state?.opponents[0].boardUnits[0].star).toBe(2);

    await provider.stop();
  });
});
