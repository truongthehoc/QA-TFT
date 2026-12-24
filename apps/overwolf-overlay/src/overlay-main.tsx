import React, { useMemo } from 'react';
import ReactDOM from 'react-dom/client';
import { RecommendationEngine } from '@qa-tft/core-engine';
import { OverwolfOverlayView } from './components/OverwolfOverlayView';
import { getOverwolfRuntime } from './overwolf/types';
import { useOverwolfGep } from './overwolf/useOverwolfGep';
import { META_DATASET, SCENARIO_PRESETS } from './scenarios';
import './index.css';

function InGameOverlayApp() {
  const { status, liveState, errorMessage } = useOverwolfGep({
    patch: META_DATASET.config.patch,
    setNumber: META_DATASET.config.setNumber,
  });

  const fallbackState = useMemo(() => SCENARIO_PRESETS[0].createState(), []);
  const activeState = liveState ?? fallbackState;

  const engine = useMemo(() => new RecommendationEngine(META_DATASET), []);
  const result = useMemo(() => engine.recommend(activeState), [engine, activeState]);

  const handleDragStart = () => {
    const ow = getOverwolfRuntime();
    if (!ow) return;
    ow.windows.getCurrentWindow((res) => {
      if (res.success && res.window?.id) {
        ow.windows.dragMove(res.window.id);
      }
    });
  };

  const handleClose = () => {
    const ow = getOverwolfRuntime();
    if (!ow) return;
    ow.windows.getCurrentWindow((res) => {
      if (res.success && res.window?.id) {
        ow.windows.hide(res.window.id);
      }
    });
  };

  const statusLabel =
    status === 'connected'
      ? liveState
        ? 'GEP Live'
        : 'GEP sẵn sàng'
      : status === 'connecting'
        ? 'Đang kết nối...'
        : status === 'error'
          ? 'Lỗi GEP'
          : 'Xem trước';

  return (
    <OverwolfOverlayView
      result={result}
      hp={activeState.hp}
      gold={activeState.gold}
      level={activeState.level}
      standalone
      statusLabel={statusLabel}
      statusOk={status === 'connected'}
      errorMessage={errorMessage}
      onDragStart={handleDragStart}
      onClose={handleClose}
    />
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <InGameOverlayApp />
  </React.StrictMode>,
);
