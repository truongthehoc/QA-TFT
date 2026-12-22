import { useMemo, useState } from 'react';
import { RecommendationEngine } from '@qa-tft/core-engine';
import type { GameState } from '@qa-tft/shared-types';
import { RecommendationsPanel } from './components/RecommendationsPanel';
import { StateControlsPanel } from './components/StateControlsPanel';
import { OverwolfOverlayView } from './components/OverwolfOverlayView';
import {
  META_DATASET,
  SCENARIO_PRESETS,
  applyShopPurchase,
  generateRandomShop,
} from './scenarios';

type ViewMode = 'simulator' | 'overlay';

function isOverwolfRuntimeAvailable(): boolean {
  const g = globalThis as unknown as { overwolf?: { games?: { events?: unknown } } };
  return Boolean(g.overwolf?.games?.events);
}

export function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('simulator');
  const [activePresetId, setActivePresetId] = useState<string>(SCENARIO_PRESETS[0].id);
  const [gameState, setGameState] = useState<GameState>(() =>
    SCENARIO_PRESETS[0].createState(),
  );

  const engine = useMemo(() => new RecommendationEngine(META_DATASET), []);
  const result = useMemo(() => engine.recommend(gameState), [engine, gameState]);
  const hasOverwolfGep = isOverwolfRuntimeAvailable();

  const handleSelectPreset = (presetId: string) => {
    const found = SCENARIO_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(presetId);
    setGameState(found.createState());
  };

  const handleCommitComp = (compId: string) => {
    setGameState((prev) => ({
      ...prev,
      committedCompId: prev.committedCompId === compId ? undefined : compId,
      timestamp: Date.now(),
    }));
  };

  const handleBuySlot = (slotIndex: number) => {
    setGameState((prev) => applyShopPurchase(prev, slotIndex));
  };

  const handleRerollShop = () => {
    setGameState((prev) => ({
      ...prev,
      gold: Math.max(0, prev.gold - 2),
      shopSlots: generateRandomShop(),
      timestamp: Date.now(),
    }));
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">QA</div>
          <div className="brand-text">
            <h1>QA-TFT Assistant</h1>
            <p>Gợi ý chọn Lõi, mua tướng &amp; xoay bài theo Meta và đối thủ</p>
          </div>
        </div>

        <div className="topbar-controls">
          <span className="status-chip" title="Trạng thái nguồn dữ liệu trận đấu">
            <span className={`status-dot ${hasOverwolfGep ? '' : 'sim'}`} />
            {hasOverwolfGep ? 'Overwolf GEP đang kết nối' : 'Chế độ giả lập (chưa mở Overwolf)'}
          </span>

          <div className="mode-switch" role="tablist" aria-label="Chế độ hiển thị">
            <button
              id="tab-simulator"
              type="button"
              role="tab"
              aria-selected={viewMode === 'simulator'}
              className={`mode-btn ${viewMode === 'simulator' ? 'active' : ''}`}
              onClick={() => setViewMode('simulator')}
            >
              Simulator &amp; Engine
            </button>
            <button
              id="tab-overlay"
              type="button"
              role="tab"
              aria-selected={viewMode === 'overlay'}
              className={`mode-btn ${viewMode === 'overlay' ? 'active' : ''}`}
              onClick={() => setViewMode('overlay')}
            >
              Overwolf Overlay (360px)
            </button>
          </div>
        </div>
      </header>

      <div className="preset-bar">
        <div className="preset-group">
          <span className="preset-label">Kịch bản mẫu:</span>
          {SCENARIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              id={`preset-${preset.id}`}
              type="button"
              className={`chip-btn ${activePresetId === preset.id ? 'active' : ''}`}
              title={preset.description}
              onClick={() => handleSelectPreset(preset.id)}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="latency-tag">
          Tính toán thời gian thực: <strong>{result.computationMs}ms</strong>
        </div>
      </div>

      {viewMode === 'simulator' ? (
        <main className="workspace-grid">
          <RecommendationsPanel
            result={result}
            committedCompId={gameState.committedCompId}
            onCommitComp={handleCommitComp}
            onBuySlot={handleBuySlot}
            onRerollShop={handleRerollShop}
          />
          <StateControlsPanel state={gameState} onChange={setGameState} />
        </main>
      ) : (
        <main>
          <OverwolfOverlayView
            result={result}
            hp={gameState.hp}
            gold={gameState.gold}
            level={gameState.level}
          />
        </main>
      )}
    </div>
  );
}
