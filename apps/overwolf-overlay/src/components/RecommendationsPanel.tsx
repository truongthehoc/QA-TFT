import type { RecommendationResult, ShopAction } from '@qa-tft/shared-types';
import { META_DATASET } from '../scenarios';
import { AssetIcon } from './AssetIcon';

interface RecommendationsPanelProps {
  result: RecommendationResult;
  committedCompId?: string;
  onCommitComp: (compId: string) => void;
  onBuySlot: (slotIndex: number) => void;
  onRerollShop: () => void;
}

const champById = new Map(META_DATASET.champions.map((c) => [c.id, c]));

function getActionLabel(action: ShopAction): { label: string; styleClass: string } {
  switch (action) {
    case 'UPGRADE_3STAR':
      return { label: 'Lên 3★', styleClass: 'upgrade' };
    case 'UPGRADE_2STAR':
      return { label: 'Lên 2★', styleClass: 'upgrade' };
    case 'CORE':
      return { label: 'Cốt lõi', styleClass: 'buy' };
    case 'PIVOT':
      return { label: 'Xoay bài', styleClass: 'pivot' };
    case 'PAIR':
      return { label: 'Tạo cặp', styleClass: 'pivot' };
    case 'TRAIT_FLEX':
      return { label: 'Kích hệ', styleClass: 'pivot' };
    default:
      return { label: 'Bỏ qua', styleClass: 'skip' };
  }
}

function getCostColor(cost: number): string {
  const clamped = Math.max(1, Math.min(5, cost));
  return `var(--cost-${clamped})`;
}

function getAugmentTierLabel(tier: string): string {
  if (tier === 'prismatic') return 'Kim Cương';
  if (tier === 'gold') return 'Vàng';
  return 'Bạc';
}

export function RecommendationsPanel({
  result,
  committedCompId,
  onCommitComp,
  onBuySlot,
  onRerollShop,
}: RecommendationsPanelProps) {
  return (
    <div className="stack">
      {/* 1. Shop 5 ô */}
      <section className="panel" aria-labelledby="shop-panel-title">
        <div className="panel-header">
          <div>
            <h2 id="shop-panel-title" className="panel-title">
              Cửa hàng (5 ô)
            </h2>
            <div className="panel-subtitle">
              Bấm vào ô tướng để giả lập mua và tự nâng cấp 2★
            </div>
          </div>
          <button
            id="btn-reroll-shop"
            type="button"
            className="btn-secondary"
            onClick={onRerollShop}
          >
            Roll lại shop (-2v)
          </button>
        </div>

        <div className="shop-grid">
          {result.shopRecommendations.map((slot) => {
            const actionMeta = getActionLabel(slot.action);
            const champ = slot.championId ? champById.get(slot.championId) : undefined;
            const cardClass =
              slot.action === 'UPGRADE_2STAR' || slot.action === 'UPGRADE_3STAR'
                ? 'upgrade'
                : slot.shouldBuy
                  ? 'buy'
                  : 'skip';

            return (
              <button
                key={slot.slotIndex}
                id={`shop-slot-${slot.slotIndex}`}
                type="button"
                className={`shop-card ${cardClass}`}
                disabled={!slot.championId}
                onClick={() => onBuySlot(slot.slotIndex)}
                title={slot.championId ? `Mua ${slot.championName}` : 'Đã mua'}
              >
                <div className="shop-card-top">
                  <span className="cost-badge">
                    {slot.championId ? (
                      <>
                        <span
                          className="cost-dot"
                          style={{ background: getCostColor(slot.cost) }}
                        />
                        {slot.cost}v
                      </>
                    ) : (
                      '—'
                    )}
                  </span>
                  <span className={`action-tag ${actionMeta.styleClass}`}>
                    {slot.championId ? actionMeta.label : 'Trống'}
                  </span>
                </div>
                <div className="shop-head-row">
                  {slot.championId && (
                    <AssetIcon
                      src={champ?.iconUrl}
                      alt={slot.championName ?? slot.championId}
                      size={32}
                      cost={slot.cost}
                    />
                  )}
                  <div className="shop-name">{slot.championName ?? 'Đã mua'}</div>
                </div>
                <div className="shop-reason">{slot.reasons.join(' · ')}</div>
                {slot.econWarning && (
                  <div className="shop-warn">{slot.econWarning}</div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Gợi ý chọn Lõi */}
      <section className="panel" aria-labelledby="augment-panel-title">
        <div className="panel-header">
          <div>
            <h2 id="augment-panel-title" className="panel-title">
              Xếp hạng 3 Lõi (Augment)
            </h2>
            <div className="panel-subtitle">
              Chấm điểm theo bài chính, tộc/hệ trên sân, vòng {result.stage} &amp; áp lực máu
            </div>
          </div>
        </div>

        <div className="augment-grid">
          {result.augmentRecommendations.map((item) => (
            <article
              key={item.augment.id}
              className={`augment-card ${item.rank === 1 ? 'rank-1' : ''}`}
            >
              <div className="augment-top">
                <span className="rank-pill">#{item.rank}</span>
                <span className="augment-score">{item.totalScore} đ</span>
              </div>
              <div className="augment-tier">{getAugmentTierLabel(item.augment.tier)}</div>
              <div className="augment-name">{item.augment.name}</div>
              <ul className="augment-reasons">
                {item.reasons.map((r, i) => (
                  <li key={i}>• {r}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* 3. Tộc / Hệ đang kích */}
      <section className="panel" aria-labelledby="traits-panel-title">
        <div className="panel-header">
          <div>
            <h2 id="traits-panel-title" className="panel-title">
              Tộc / Hệ Trên Sân
            </h2>
            <div className="panel-subtitle">
              Chỉ đếm tướng duy nhất trên sân &amp; báo số tướng thiếu để lên mốc tiếp theo
            </div>
          </div>
        </div>

        <div className="trait-grid">
          {result.activeTraits.length === 0 ? (
            <div className="panel-subtitle">Chưa có tướng nào trên sân.</div>
          ) : (
            result.activeTraits.map((trait) => (
              <div
                key={trait.traitId}
                className={`trait-pill ${trait.activeStyle ?? ''}`}
              >
                <div>
                  <div style={{ fontSize: '12.5px', fontWeight: 700 }}>{trait.name}</div>
                  <div className="trait-sub">
                    {trait.unitsNeededForNext !== null
                      ? `Thiếu ${trait.unitsNeededForNext} lên mốc ${trait.nextBreakpoint}`
                      : 'Đã đạt mốc tối đa'}
                  </div>
                </div>
                <span className="trait-count">{trait.count}</span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 4. Gợi ý ghép đồ & Vòng đi chợ */}
      <section className="panel" aria-labelledby="items-panel-title">
        <div className="panel-header">
          <div>
            <h2 id="items-panel-title" className="panel-title">
              Gợi Ý Ghép Đồ &amp; Vòng Đi Chợ
            </h2>
            <div className="panel-subtitle">
              Ưu tiên đồ chuẩn (BIS) cho bài chính từ các mảnh đồ hiện có
            </div>
          </div>
        </div>

        <div className="item-split">
          <div className="item-list">
            <div className="ov-section-title" style={{ marginBottom: 2 }}>
              Ghép được ngay
            </div>
            {result.itemRecommendations.length === 0 ? (
              <div className="panel-subtitle">Chưa đủ mảnh ghép đồ hoàn chỉnh.</div>
            ) : (
              result.itemRecommendations.slice(0, 4).map((item) => (
                <div
                  key={item.itemId}
                  className={`item-row ${item.isBisMatch ? 'bis' : ''}`}
                >
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 700 }}>
                      {item.name}{' '}
                      {item.isBisMatch && (
                        <span className="tier-badge" style={{ marginLeft: 4 }}>
                          BIS
                        </span>
                      )}
                    </div>
                    <div className="trait-sub">{item.componentNames.join(' + ')}</div>
                    <div className="shop-reason" style={{ marginTop: 2 }}>
                      {item.reason}
                    </div>
                  </div>
                  <span className="augment-score">{item.priority}</span>
                </div>
              ))
            )}
          </div>

          <div className="item-list">
            <div className="ov-section-title" style={{ marginBottom: 2 }}>
              Ưu tiên nhặt Carousel
            </div>
            {result.carouselPriorities.length === 0 ? (
              <div className="panel-subtitle">Đã đủ mảnh cho đồ chuẩn bài chính.</div>
            ) : (
              result.carouselPriorities.map((piece) => (
                <div key={piece.componentId} className="carousel-chip">
                  <div className="carousel-chip-title">{piece.name}</div>
                  <div className="carousel-chip-sub">
                    Cần cho: {piece.neededForItems.join(', ')}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* 5. Top 3 Đội hình & Xoay bài */}
      <section className="panel" aria-labelledby="comp-panel-title">
        <div className="panel-header">
          <div>
            <h2 id="comp-panel-title" className="panel-title">
              Top Đội Hình &amp; Gợi Ý Xoay Bài
            </h2>
            <div className="panel-subtitle">
              Bấm vào một bài để đánh dấu đang chốt bài (hiệu ứng hysteresis +5.5 điểm)
            </div>
          </div>
        </div>

        <div className="comp-list">
          {result.recommendedComps.map((rec) => {
            const isCommitted = committedCompId === rec.comp.id;
            return (
              <div
                key={rec.comp.id}
                role="button"
                tabIndex={0}
                className={`comp-card ${rec.isPrimary ? 'primary' : ''} ${
                  isCommitted ? 'committed' : ''
                }`}
                onClick={() => onCommitComp(rec.comp.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onCommitComp(rec.comp.id);
                  }
                }}
              >
                <div className="comp-header">
                  <div>
                    <div className="comp-title-row">
                      <span className="tier-badge">{rec.comp.tier}</span>
                      <span className="comp-name">{rec.comp.name}</span>
                      <span
                        className={`comp-role-tag ${rec.isPrimary ? 'primary' : 'pivot'}`}
                      >
                        {rec.isPrimary ? 'Bài chính' : 'Xoay bài'}
                      </span>
                      {rec.contested.contestantCount >= 2 && (
                        <span className="comp-role-tag contested">
                          Tranh {rec.contested.contestantCount} nhà
                        </span>
                      )}
                      {isCommitted && (
                        <span className="tier-badge">Đang chốt</span>
                      )}
                    </div>
                  </div>
                  <div className="comp-score">
                    {rec.totalScore}
                    <span> /100</span>
                  </div>
                </div>

                <div className="comp-meta-row">
                  <span>
                    Top 4:{' '}
                    <strong className="mono">
                      {Math.round((rec.comp.top4Rate ?? 0.5) * 100)}%
                    </strong>
                  </span>
                  <span>
                    Hạng TB:{' '}
                    <strong className="mono">{rec.comp.avgPlacement ?? '—'}</strong>
                  </span>
                  <span>
                    Khớp tướng:{' '}
                    <strong className="mono">
                      {rec.matchedUnitIds.length}/{rec.comp.units.length}
                    </strong>
                  </span>
                  <span>
                    Tranh bài:{' '}
                    <strong className="mono">
                      {rec.contested.contestantCount} nhà
                    </strong>
                  </span>
                </div>

                <div className="breakdown-grid">
                  <MetricBar label="Meta" value={rec.breakdown.metaStrength} />
                  <MetricBar label="Tướng" value={rec.breakdown.unitMatch} variant="buy" />
                  <MetricBar label="Đồ" value={rec.breakdown.itemMatch} variant="buy" />
                  <MetricBar label="Lõi" value={rec.breakdown.augmentFit} />
                  <MetricBar
                    label="Tranh"
                    value={rec.breakdown.contestedPenalty}
                    variant="danger"
                  />
                </div>

                {rec.comp.transitionHint && (
                  <div className="comp-hint">{rec.comp.transitionHint}</div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. Bể tướng đang bị tranh */}
      <section className="panel" aria-labelledby="pool-panel-title">
        <div className="panel-header">
          <div>
            <h2 id="pool-panel-title" className="panel-title">
              Bể Tướng &amp; Scouting Lobby
            </h2>
            <div className="panel-subtitle">
              {result.lobbyScout.aliveOpponents} đối thủ còn sống đang theo dõi
            </div>
          </div>
        </div>

        <div className="pool-list">
          {result.lobbyScout.mostContestedChampions.length === 0 ? (
            <div className="panel-subtitle">
              Chưa có tướng nào bị đối thủ tranh trong lobby này.
            </div>
          ) : (
            result.lobbyScout.mostContestedChampions.map((entry) => {
              const champ = champById.get(entry.championId);
              return (
                <div key={entry.championId} className="pool-item">
                  <div className="pool-item-top">
                    <span className="pool-name-row">
                      <AssetIcon
                        src={champ?.iconUrl}
                        alt={entry.name}
                        size={26}
                        cost={entry.cost}
                      />
                      <strong>
                        {entry.name}{' '}
                        <span className="panel-subtitle">({entry.cost}v)</span>
                      </strong>
                    </span>
                    <span className="mono">
                      {entry.remaining}/{entry.totalInPool}
                    </span>
                  </div>
                  <div className="bar-track">
                    <div
                      className={`bar-fill ${entry.depletionRatio >= 0.4 ? 'danger' : ''}`}
                      style={{
                        width: `${Math.min(100, Math.round(entry.depletionRatio * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}

function MetricBar({
  label,
  value,
  variant,
}: {
  label: string;
  value: number;
  variant?: 'buy' | 'danger';
}) {
  return (
    <div className="metric-bar">
      <div className="metric-bar-label">
        <span>{label}</span>
        <span className="mono">{Math.round(value)}</span>
      </div>
      <div className="bar-track">
        <div
          className={`bar-fill ${variant ?? ''}`}
          style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        />
      </div>
    </div>
  );
}
