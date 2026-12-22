# QA-TFT

Ứng dụng hỗ trợ chơi **Đấu Trường Chân Lý (TFT)** theo hướng **Overwolf Game Events Provider (GEP)** — hoàn toàn hợp lệ với chính sách Riot Games / Vanguard (chỉ đọc sự kiện và hiển thị gợi ý, không đọc bộ nhớ hay tự động thao tác).

## Cấu trúc monorepo

- `packages/shared-types`: Các interface TypeScript dùng chung (`GameState`, `MetaDataset`, `RecommendationResult`, `IGameStateProvider`...).
- `packages/core-engine`: Bộ não gợi ý cốt lõi:
  - `analyzeLobbyPool`: Đếm bể tướng còn lại & độ tranh bài của 7 đối thủ.
  - `recommendComps`: Chấm điểm đội hình Meta, mức độ khớp tướng/đồ/lõi, trừ điểm tranh bài và gợi ý xoay bài (có `committedCompId` chống dao động liên tục).
  - `recommendAugments`: Xếp hạng 3 lõi dựa trên Meta nền, cộng hưởng bài/tộc hệ, vòng đấu và áp lực máu/kinh tế.
  - `evaluateShop`: Gợi ý mua tướng trong 5 ô cửa hàng (ưu tiên nâng cấp 2★/3★, tướng khung, hướng xoay bài và cảnh báo tụt mốc lợi tức 10/20/30/40/50 vàng).
- `packages/overwolf-adapter`: Adapter `OverwolfGEPProvider` chuẩn hóa dữ liệu từ Overwolf TFT (Game ID `21570`) + file mẫu `manifest.example.json`.
- `services/meta-pipeline`: Script đồng bộ dữ liệu tĩnh tiếng Việt từ CommunityDragon và khung kết nối Riot API (khi đã có `RIOT_API_KEY`).
- `data/snapshots/sample-meta.json`: Bộ dữ liệu Meta mẫu tiếng Việt để phát triển & kiểm thử offline ngay lập tức.

## Chạy nhanh

```bash
pnpm install
pnpm build
pnpm test
pnpm demo
```

Khi đã có **Riot API Key**:

```bash
RIOT_API_KEY=RGAPI-xxx RIOT_PLATFORM=vn2 pnpm pipeline:sync
```