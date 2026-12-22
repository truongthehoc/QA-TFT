import { useState } from 'react';
import type { GameState, StarLevel } from '@qa-tft/shared-types';
import { META_DATASET } from '../scenarios';
import { AssetIcon } from './AssetIcon';

interface StateControlsPanelProps {
  state: GameState;
  onChange: (next: GameState) => void;
}

const STAGES = ['2-1', '2-5', '3-2', '3-5', '4-2', '4-5', '5-1'];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function StateControlsPanel({ state, onChange }: StateControlsPanelProps) {
  const [selectedChampId, setSelectedChampId] = useState(META_DATASET.champions[0].id);
  const champNameById = new Map(META_DATASET.champions.map((c) => [c.id, c.name]));

  const updateField = <K extends keyof GameState>(key: K, value: GameState[K]) => {
    onChange({ ...state, [key]: value, timestamp: Date.now() });
  };

  const cycleBoardStar = (index: number) => {
    const next = state.boardUnits.map((unit, i) => {
      if (i !== index) return unit;
      const star = ((unit.star % 3) + 1) as StarLevel;
      return { ...unit, star };
    });
    updateField('boardUnits', next);
  };

  const removeBoardUnit = (index: number) => {
    updateField(
      'boardUnits',
      state.boardUnits.filter((_, i) => i !== index),
    );
  };

  const addBoardUnit = () => {
    updateField('boardUnits', [
      ...state.boardUnits,
      { championId: selectedChampId, star: 1, items: [] },
    ]);
  };

  const toggleOpponentAlive = (playerId: string) => {
    const next = state.opponents.map((opp) =>
      opp.playerId === playerId ? { ...opp, isAlive: !opp.isAlive } : opp,
    );
    updateField('opponents', next);
  };

  const updateAugmentChoice = (slotIndex: number, augmentId: string) => {
    const next = [...state.augmentChoices];
    next[slotIndex] = augmentId;
    updateField('augmentChoices', next);
  };

  return (
    <aside className="stack" aria-label="Bảng điều khiển giả lập trạng thái trận đấu">
      {/* Trạng thái người chơi */}
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Trạng Thái Trận Đấu</h2>
          <span className="panel-subtitle mono">Mock GameState</span>
        </div>

        <div className="stats-grid">
          <div className="control-box">
            <div className="control-label">
              <span>Vòng đấu</span>
              <span className="control-value">{state.stage}</span>
            </div>
            <select
              id="select-stage"
              className="select-input"
              value={state.stage}
              onChange={(e) => updateField('stage', e.target.value)}
            >
              {STAGES.map((st) => (
                <option key={st} value={st}>
                  Vòng {st}
                </option>
              ))}
            </select>
          </div>

          <div className="control-box">
            <div className="control-label">
              <span>Cấp độ</span>
              <span className="control-value">Lv.{state.level}</span>
            </div>
            <div className="stepper">
              <button
                type="button"
                onClick={() => updateField('level', clamp(state.level - 1, 3, 10))}
              >
                −1
              </button>
              <button
                type="button"
                onClick={() => updateField('level', clamp(state.level + 1, 3, 10))}
              >
                +1
              </button>
            </div>
          </div>

          <div className="control-box">
            <div className="control-label">
              <span>Máu (HP)</span>
              <span className="control-value">{state.hp}</span>
            </div>
            <div className="stepper">
              <button
                type="button"
                onClick={() => updateField('hp', clamp(state.hp - 15, 1, 100))}
              >
                −15
              </button>
              <button
                type="button"
                onClick={() => updateField('hp', clamp(state.hp + 15, 1, 100))}
              >
                +15
              </button>
            </div>
          </div>

          <div className="control-box">
            <div className="control-label">
              <span>Vàng</span>
              <span className="control-value">{state.gold}v</span>
            </div>
            <div className="stepper">
              <button
                type="button"
                onClick={() => updateField('gold', clamp(state.gold - 10, 0, 120))}
              >
                −10
              </button>
              <button
                type="button"
                onClick={() => updateField('gold', clamp(state.gold + 10, 0, 120))}
              >
                +10
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Tướng trên sân */}
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Tướng Trên Sân ({state.boardUnits.length})</h2>
          <span className="panel-subtitle">Bấm ★ để đổi cấp sao</span>
        </div>

        <div className="unit-chips">
          {state.boardUnits.map((unit, idx) => {
            const champ = META_DATASET.champions.find((c) => c.id === unit.championId);
            return (
              <span key={`${unit.championId}-${idx}`} className="unit-chip">
                <AssetIcon
                  src={champ?.iconUrl}
                  alt={champ?.name ?? unit.championId}
                  size={20}
                  cost={champ?.cost}
                />
                <span>{champNameById.get(unit.championId) ?? unit.championId}</span>
                <button
                  type="button"
                  className="star-btn"
                  onClick={() => cycleBoardStar(idx)}
                  title="Đổi cấp sao"
                >
                  {'★'.repeat(unit.star)}
                </button>
                <button
                  type="button"
                  className="remove-btn"
                  onClick={() => removeBoardUnit(idx)}
                  title="Xóa tướng"
                >
                  ×
                </button>
              </span>
            );
          })}
        </div>

        <div className="add-row">
          <select
            id="select-add-unit"
            className="select-input"
            value={selectedChampId}
            onChange={(e) => setSelectedChampId(e.target.value)}
          >
            {META_DATASET.champions.map((champ) => (
              <option key={champ.id} value={champ.id}>
                {champ.name} ({champ.cost} vàng)
              </option>
            ))}
          </select>
          <button
            id="btn-add-unit"
            type="button"
            className="btn-secondary"
            onClick={addBoardUnit}
          >
            + Thêm
          </button>
        </div>
      </section>

      {/* 3 Lõi đang mở */}
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">3 Lõi Đang Chọn</h2>
        </div>
        <div className="stack" style={{ gap: '8px' }}>
          {[0, 1, 2].map((slotIdx) => (
            <select
              key={slotIdx}
              id={`select-augment-${slotIdx}`}
              className="select-input"
              value={state.augmentChoices[slotIdx] ?? ''}
              onChange={(e) => updateAugmentChoice(slotIdx, e.target.value)}
            >
              {META_DATASET.augments.map((aug) => (
                <option key={aug.id} value={aug.id}>
                  Lõi #{slotIdx + 1}: {aug.name}
                </option>
              ))}
            </select>
          ))}
        </div>
      </section>

      {/* Đối thủ trong lobby */}
      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Đối Thủ Trong Bàn ({state.opponents.length})</h2>
          <span className="panel-subtitle">Bật/tắt để xem đổi điểm tranh bài</span>
        </div>

        {state.opponents.map((opp) => (
          <div key={opp.playerId} className="opp-card">
            <div className="opp-top">
              <span>
                {opp.summonerName}{' '}
                <span className="panel-subtitle mono">({opp.hp} HP)</span>
              </span>
              <button
                type="button"
                className={`toggle-btn ${opp.isAlive ? 'alive' : ''}`}
                onClick={() => toggleOpponentAlive(opp.playerId)}
              >
                {opp.isAlive ? 'Đang sống' : 'Đã loại'}
              </button>
            </div>
            <div className="opp-units">
              {opp.boardUnits
                .map(
                  (u) =>
                    `${champNameById.get(u.championId) ?? u.championId} ${'★'.repeat(u.star)}`,
                )
                .join(' · ')}
            </div>
          </div>
        ))}
      </section>
    </aside>
  );
}
