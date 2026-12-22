import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, '../../../data/snapshots');

const CDRAGON_BRANCH = process.env.CDRAGON_BRANCH ?? 'latest';
const COMMUNITY_DRAGON_URL = `https://raw.communitydragon.org/${CDRAGON_BRANCH}/cdragon/tft/vi_vn.json`;
const CDRAGON_GAME_BASE = `https://raw.communitydragon.org/${CDRAGON_BRANCH}/game/`;
const DDRAGON_VERSIONS_URL = 'https://ddragon.leagueoflegends.com/api/versions.json';
const REQUESTED_SET = process.env.TFT_SET ? Number(process.env.TFT_SET) : 19;
const RIOT_API_KEY = process.env.RIOT_API_KEY;
const RIOT_PLATFORM = process.env.RIOT_PLATFORM ?? 'vn2';

interface CDragonChampion {
  apiName?: string;
  name?: string;
  cost?: number;
  traits?: string[];
  tileIcon?: string;
  squareIcon?: string;
  icon?: string;
}

interface CDragonTrait {
  apiName?: string;
  name?: string;
  icon?: string;
  effects?: Array<{ minUnits?: number; style?: number }>;
}

interface CDragonItem {
  apiName?: string;
  name?: string;
  composition?: string[];
  icon?: string;
}

interface CDragonPayload {
  sets?: Record<
    string,
    {
      name?: string;
      champions?: CDragonChampion[];
      traits?: CDragonTrait[];
    }
  >;
  items?: CDragonItem[];
}

/**
 * Converts a CommunityDragon raw asset path (e.g. ASSETS/.../*.tex)
 * into a live HTTPS PNG URL. Ignores hashed placeholders like "{f3b734c3...}".
 */
export function resolveCDragonAssetUrl(rawPath?: string): string | undefined {
  if (!rawPath) return undefined;
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.startsWith('{')) return undefined;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;

  const normalized = trimmed.toLowerCase().replace(/\.(tex|dds)$/i, '.png');
  return `${CDRAGON_GAME_BASE}${normalized}`;
}

export function resolveChampionIconUrl(
  champ: CDragonChampion,
  ddragonVersion?: string,
): string | undefined {
  const fromCDragon =
    resolveCDragonAssetUrl(champ.tileIcon) ??
    resolveCDragonAssetUrl(champ.squareIcon) ??
    resolveCDragonAssetUrl(champ.icon);
  if (fromCDragon) return fromCDragon;

  if (ddragonVersion && champ.name) {
    const cleanName = champ.name.replace(/[^a-zA-Z0-9]/g, '');
    if (cleanName) {
      return `https://ddragon.leagueoflegends.com/cdn/${ddragonVersion}/img/champion/${cleanName}.png`;
    }
  }
  return undefined;
}

async function fetchLatestDDragonVersion(): Promise<string | undefined> {
  try {
    const res = await fetch(DDRAGON_VERSIONS_URL);
    if (!res.ok) return undefined;
    const versions = (await res.json()) as string[];
    return versions[0];
  } catch {
    return undefined;
  }
}

async function fetchStaticData(): Promise<void> {
  console.log(`[meta-pipeline] Đang tải dữ liệu tĩnh từ CommunityDragon (${COMMUNITY_DRAGON_URL})...`);
  const [res, ddragonVersion] = await Promise.all([
    fetch(COMMUNITY_DRAGON_URL),
    fetchLatestDDragonVersion(),
  ]);
  if (!res.ok) {
    throw new Error(`Không thể tải CommunityDragon: HTTP ${res.status}`);
  }
  const data = (await res.json()) as CDragonPayload;
  const setNumbers = Object.keys(data.sets ?? {})
    .map(Number)
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => b - a);

  const hasRequested = setNumbers.includes(REQUESTED_SET);
  const targetSetNumber = hasRequested ? REQUESTED_SET : setNumbers[0];
  if (!hasRequested) {
    console.warn(
      `[meta-pipeline] CommunityDragon (${CDRAGON_BRANCH}) chưa có dữ liệu Mùa ${REQUESTED_SET}. Tạm dùng mùa mới nhất có sẵn: Mùa ${targetSetNumber}.`,
    );
  }

  const targetSet = data.sets?.[String(targetSetNumber)];
  const champions = (targetSet?.champions ?? []).map((c) => ({
    apiName: c.apiName,
    name: c.name,
    cost: c.cost,
    traits: c.traits ?? [],
    iconUrl: resolveChampionIconUrl(c, ddragonVersion),
  }));

  const traits = (targetSet?.traits ?? []).map((t) => ({
    apiName: t.apiName,
    name: t.name,
    effects: t.effects ?? [],
    iconUrl: resolveCDragonAssetUrl(t.icon),
  }));

  const items = (data.items ?? []).map((i) => ({
    apiName: i.apiName,
    name: i.name,
    composition: i.composition ?? [],
    iconUrl: resolveCDragonAssetUrl(i.icon),
  }));

  mkdirSync(outDir, { recursive: true });
  const staticOutPath = resolve(outDir, `static-set-${targetSetNumber}-vi_vn.json`);
  writeFileSync(
    staticOutPath,
    JSON.stringify(
      {
        setNumber: targetSetNumber,
        requestedSet: REQUESTED_SET,
        ddragonVersion,
        fetchedAt: new Date().toISOString(),
        championsCount: champions.length,
        traitsCount: traits.length,
        itemsCount: items.length,
        champions,
        traits,
        items,
      },
      null,
      2,
    ),
    'utf-8',
  );
  console.log(
    `[meta-pipeline] Đã lưu static data mùa ${targetSetNumber} (kèm iconUrl) -> ${staticOutPath}`,
  );
}

async function checkRiotApiSetup(): Promise<void> {
  if (!RIOT_API_KEY) {
    console.log(
      '[meta-pipeline] Chưa có biến môi trường RIOT_API_KEY — bỏ qua bước lấy thống kê rank cao. Khi có key, chạy: RIOT_API_KEY=RGAPI-... pnpm pipeline:sync',
    );
    return;
  }

  const endpoint = `https://${RIOT_PLATFORM}.api.riotgames.com/tft/league/v1/challenger`;
  console.log(`[meta-pipeline] Đang kiểm tra Riot API (${RIOT_PLATFORM})...`);
  const res = await fetch(endpoint, {
    headers: { 'X-Riot-Token': RIOT_API_KEY },
  });
  if (!res.ok) {
    console.warn(`[meta-pipeline] Riot API trả về HTTP ${res.status}. Kiểm tra lại key hoặc region.`);
    return;
  }
  const challenger = (await res.json()) as {
    entries?: Array<{ summonerId?: string; leaguePoints?: number }>;
  };
  console.log(
    `[meta-pipeline] Kết nối Riot API thành công! Số lượng Challenger (${RIOT_PLATFORM}): ${challenger.entries?.length ?? 0}`,
  );
}

async function main(): Promise<void> {
  await fetchStaticData();
  await checkRiotApiSetup();
}

main().catch((err) => {
  console.error('[meta-pipeline] Lỗi:', err);
  process.exitCode = 1;
});
