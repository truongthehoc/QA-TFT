import type { RecommendationResult } from '@qa-tft/shared-types';
import { META_DATASET } from '../scenarios';
import { AssetIcon } from './AssetIcon';

interface OverwolfOverlayViewProps {
  result: RecommendationResult;
  hp: number;
  gold: number;
  level: number;
  standalone?: boolean;
  statusLabel?: string;
  statusOk?: boolean;
  errorMessage?: string | null;
  onDragStart?: () => void;
  onClose?: () => void;
}

const champById = new Map(META_DATASET.champions.map((c) => [c.id, c]));

export function OverwolfOverlayView({
  result,
  hp,
  gold,
  level,
  standalone = false,
  statusLabel,
  statusOk = true,
  errorMessage,
  onDragStart,
  onClose,
}: OverwolfOverlayViewProps) {
  const windowContent = (
    <div
      className={`overlay-window ${standalone ? 'standalone' : ''}`}
      role="region"
      aria-label="Cửa sổ Overwolf Overlay 360px"
    >
      <div
        className={`overlay-head ${onDragStart ? 'draggable' : ''}`}
        onMouseDown={
          onDragStart
            ? (e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                onDragStart();
              }
            : undefined
        }
      >
        <div className="overlay-head-title">
          <span className={`status-dot ${statusOk ? '' : 'sim'}`} />
          <span>QA-TFT Overlay</span>
          {statusLabel && <span className="overlay-status-text">{statusLabel}</span>}
        </div>
        <div className="overlay-head-actions">
          <span className="overlay-hotkey">Alt + Q</span>
          {onClose && (
            <button
              type="button"
              className="overlay-close-btn"
              aria-label="Ẩn overlay"
              onClick={onClose}
            >
              ×
            </button>
          )}
        </div>
      </div>

      {errorMessage && (
        <div className="overlay-error-bar" title={errorMessage}>
          {errorMessage}
        </div>
      )}

      <div className="overlay-body">
          <div>
            <div className="ov-section-title">Đội hình &amp; Xoay bài</div>
            {result.recommendedComps.map((rec) => (
              <div
                key={rec.comp.id}
                className={`ov-comp-row ${rec.isPrimary ? 'primary' : ''}`}
              >
                <div>
                  <div style={{ fontSize: '12.5px', fontWeight: 700 }}>
                    {rec.comp.name}
                  </div>
                  <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                    {rec.isPrimary ? 'Bài chính' : 'Xoay bài'} · Tranh{' '}
                    {rec.contested.contestantCount} nhà
                  </div>
                </div>
                <span className="mono" style={{ fontWeight: 700, color: 'var(--accent-gold-bright)' }}>
                  {rec.totalScore}
                </span>
              </div>
            ))}
          </div>

          <div>
            <div className="ov-section-title">Gợi ý chọn lõi</div>
            {result.augmentRecommendations.map((aug) => (
              <div key={aug.augment.id} className="ov-aug-row">
                <span>
                  <strong className="mono" style={{ color: aug.rank === 1 ? 'var(--accent-gold-bright)' : 'var(--text-muted)' }}>
                    #{aug.rank}
                  </strong>{' '}
                  {aug.augment.name}
                </span>
                <span className="mono">{aug.totalScore}</span>
              </div>
            ))}
          </div>

          <div>
            <div className="ov-section-title">Gợi ý mua shop</div>
            <div className="ov-shop-row">
              {result.shopRecommendations.map((slot) => {
                const champ = slot.championId ? champById.get(slot.championId) : undefined;
                const cls =
                  slot.action === 'UPGRADE_2STAR' || slot.action === 'UPGRADE_3STAR'
                    ? 'upgrade'
                    : slot.shouldBuy
                      ? 'buy'
                      : 'skip';
                return (
                  <div key={slot.slotIndex} className={`ov-shop-pill ${cls}`}>
                    {slot.championId && (
                      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 3 }}>
                        <AssetIcon
                          src={champ?.iconUrl}
                          alt={slot.championName ?? slot.championId}
                          size={28}
                          cost={slot.cost}
                        />
                      </div>
                    )}
                    <div style={{ fontWeight: 700 }}>
                      {slot.championName ?? '—'}
                    </div>
                    <div>
                      {slot.action === 'UPGRADE_2STAR'
                        ? '2★'
                        : slot.action === 'UPGRADE_3STAR'
                          ? '3★'
                          : slot.shouldBuy
                            ? 'MUA'
                            : 'BỎ'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {result.itemRecommendations.length > 0 && (
            <div>
              <div className="ov-section-title">Ghép đồ ưu tiên</div>
              <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                {result.itemRecommendations
                  .slice(0, 2)
                  .map((i) => `${i.name}${i.isBisMatch ? ' (BIS)' : ''}`)
                  .join(' · ')}
              </div>
            </div>
          )}

          {result.activeTraits.length > 0 && (
            <div>
              <div className="ov-section-title">Tộc/Hệ đang kích</div>
              <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                {result.activeTraits
                  .filter((t) => t.isActive)
                  .slice(0, 4)
                  .map((t) => `${t.name} ${t.count}`)
                  .join(' · ') || 'Chưa kích hệ'}
              </div>
            </div>
          )}
        </div>

      <div className="ov-foot mono">
        <span>
          {result.stage} · Lv.{level} · {hp}HP · {gold}v
        </span>
        <span>{result.computationMs}ms</span>
      </div>
    </div>
  );

  if (standalone) {
    return windowContent;
  }

  return <div className="overlay-stage">{windowContent}</div>;
}
