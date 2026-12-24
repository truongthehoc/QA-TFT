import { TFT_OVERWOLF_GAME_ID } from '@qa-tft/overwolf-adapter';
import { getOverwolfRuntime, type OverwolfRunningGameInfo } from './overwolf/types';

const OVERLAY_WINDOW_NAME = 'overlay';
const TOGGLE_HOTKEY_NAME = 'toggle_overlay';

function isTargetTftGame(info: OverwolfRunningGameInfo | null | undefined): boolean {
  if (!info || !info.isRunning) return false;
  const classId = info.classId ?? Math.floor(info.id / 10);
  return classId === TFT_OVERWOLF_GAME_ID || info.id === TFT_OVERWOLF_GAME_ID;
}

function obtainWindow(name: string): Promise<string | null> {
  const ow = getOverwolfRuntime();
  if (!ow) return Promise.resolve(null);
  return new Promise((resolve) => {
    ow.windows.obtainDeclaredWindow(name, (res) => {
      if (res.success && res.window?.id) {
        resolve(res.window.id);
        return;
      }
      resolve(null);
    });
  });
}

async function restoreOverlay(): Promise<void> {
  const ow = getOverwolfRuntime();
  if (!ow) return;
  const windowId = await obtainWindow(OVERLAY_WINDOW_NAME);
  if (!windowId) return;
  ow.windows.restore(windowId, () => {});
}

async function hideOverlay(): Promise<void> {
  const ow = getOverwolfRuntime();
  if (!ow) return;
  const windowId = await obtainWindow(OVERLAY_WINDOW_NAME);
  if (!windowId) return;
  ow.windows.hide(windowId, () => {});
}

async function toggleOverlay(): Promise<void> {
  const ow = getOverwolfRuntime();
  if (!ow) return;
  const windowId = await obtainWindow(OVERLAY_WINDOW_NAME);
  if (!windowId) return;

  ow.windows.getWindowState(windowId, (stateRes) => {
    if (!stateRes.success) {
      ow.windows.restore(windowId, () => {});
      return;
    }
    const state = stateRes.window_state_ex ?? stateRes.window_state;
    if (state === 'normal' || state === 'maximized') {
      ow.windows.hide(windowId, () => {});
    } else {
      ow.windows.restore(windowId, () => {});
    }
  });
}

function bootstrapBackground(): void {
  const ow = getOverwolfRuntime();
  if (!ow) {
    console.warn('[QA-TFT Background] Overwolf runtime not detected.');
    return;
  }

  ow.games.getRunningGameInfo((gameInfo) => {
    if (isTargetTftGame(gameInfo)) {
      void restoreOverlay();
    }
  });

  ow.games.onGameInfoUpdated.addListener((event) => {
    if (!event.runningChanged) return;
    if (isTargetTftGame(event.gameInfo)) {
      void restoreOverlay();
    } else {
      void hideOverlay();
    }
  });

  ow.settings.hotkeys.onPressed.addListener((event) => {
    if (event.name === TOGGLE_HOTKEY_NAME) {
      void toggleOverlay();
    }
  });
}

bootstrapBackground();
