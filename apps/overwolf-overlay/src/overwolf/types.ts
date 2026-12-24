import type { OverwolfGepRuntime } from '@qa-tft/overwolf-adapter';

export interface OverwolfWindowResult {
  success: boolean;
  error?: string;
  window?: {
    id: string;
    name: string;
    state?: string;
    stateEx?: string;
  };
}

export interface OverwolfRunningGameInfo {
  isRunning: boolean;
  isInFocus: boolean;
  id: number;
  classId: number;
  title?: string;
  width?: number;
  height?: number;
}

export interface OverwolfGameInfoUpdatedEvent {
  gameInfo?: OverwolfRunningGameInfo;
  runningChanged?: boolean;
  focusChanged?: boolean;
}

export interface OverwolfHotkeyPressedEvent {
  name: string;
}

export interface OverwolfRuntime {
  games: {
    events: OverwolfGepRuntime;
    getRunningGameInfo(callback: (info: OverwolfRunningGameInfo | null) => void): void;
    onGameInfoUpdated: {
      addListener(callback: (event: OverwolfGameInfoUpdatedEvent) => void): void;
      removeListener(callback: (event: OverwolfGameInfoUpdatedEvent) => void): void;
    };
  };
  windows: {
    obtainDeclaredWindow(windowName: string, callback: (res: OverwolfWindowResult) => void): void;
    restore(windowId: string, callback?: (res: OverwolfWindowResult) => void): void;
    hide(windowId: string, callback?: (res: OverwolfWindowResult) => void): void;
    close(windowId: string, callback?: (res: OverwolfWindowResult) => void): void;
    getWindowState(windowId: string, callback: (res: { success: boolean; window_state_ex?: string; window_state?: string }) => void): void;
    getCurrentWindow(callback: (res: OverwolfWindowResult) => void): void;
    dragMove(windowId: string, callback?: (res: OverwolfWindowResult) => void): void;
    changePosition(windowId: string, left: number, top: number, callback?: (res: OverwolfWindowResult) => void): void;
  };
  settings: {
    hotkeys: {
      onPressed: {
        addListener(callback: (event: OverwolfHotkeyPressedEvent) => void): void;
        removeListener(callback: (event: OverwolfHotkeyPressedEvent) => void): void;
      };
    };
  };
}

export function getOverwolfRuntime(): OverwolfRuntime | undefined {
  const g = globalThis as unknown as { overwolf?: OverwolfRuntime };
  return g.overwolf;
}

export function isOverwolfGepAvailable(): boolean {
  return Boolean(getOverwolfRuntime()?.games?.events);
}
