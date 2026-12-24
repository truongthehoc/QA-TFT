import { useEffect, useState } from 'react';
import { OverwolfGEPProvider } from '@qa-tft/overwolf-adapter';
import type { GameState } from '@qa-tft/shared-types';
import { isOverwolfGepAvailable } from './types';

export type GepConnectionStatus =
  | 'unavailable'
  | 'connecting'
  | 'connected'
  | 'error';

export interface UseOverwolfGepResult {
  status: GepConnectionStatus;
  liveState: GameState | null;
  errorMessage: string | null;
  hasOverwolfGep: boolean;
}

const RETRY_DELAY_MS = 3000;

export function useOverwolfGep(options: {
  patch: string;
  setNumber: number;
}): UseOverwolfGepResult {
  const hasOverwolfGep = isOverwolfGepAvailable();
  const [status, setStatus] = useState<GepConnectionStatus>(
    hasOverwolfGep ? 'connecting' : 'unavailable',
  );
  const [liveState, setLiveState] = useState<GameState | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!hasOverwolfGep) {
      setStatus('unavailable');
      return;
    }

    let cancelled = false;
    let retryTimer: number | undefined;
    const provider = new OverwolfGEPProvider({
      patch: options.patch,
      setNumber: options.setNumber,
    });

    const unsubscribe = provider.subscribe((nextState) => {
      if (cancelled) return;
      setLiveState(nextState);
      setStatus('connected');
      setErrorMessage(null);
    });

    const connect = async () => {
      if (cancelled) return;
      setStatus('connecting');
      try {
        await provider.start();
        if (cancelled) return;
        setStatus('connected');
        setErrorMessage(null);
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setErrorMessage(
          err instanceof Error ? err.message : 'Không thể kết nối Overwolf GEP.',
        );
        retryTimer = window.setTimeout(() => {
          void connect();
        }, RETRY_DELAY_MS);
      }
    };

    void connect();

    return () => {
      cancelled = true;
      if (retryTimer !== undefined) {
        window.clearTimeout(retryTimer);
      }
      unsubscribe();
      void provider.stop();
    };
  }, [hasOverwolfGep, options.patch, options.setNumber]);

  return {
    status,
    liveState,
    errorMessage,
    hasOverwolfGep,
  };
}
