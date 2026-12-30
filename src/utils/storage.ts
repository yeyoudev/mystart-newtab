import { BRAND } from "@/config/brand";
import type {
  AppItem,
  BackupPayload,
  BingWallpaperInfo,
  NoteItem,
  SearchConfig,
  Settings,
  WallpaperSettings,
  WeatherData,
} from "@/types";
import { clearAllMediaBlobs } from "./indexedDb";

const PREFIX = BRAND.storagePrefix;
const SYNC_CHUNK_BYTES = 6000; // Stay safely under Chrome's 8192-byte QUOTA_BYTES_PER_ITEM
const SYNC_TOTAL_WARN_BYTES = 96000; // Chrome QUOTA_BYTES is 102400

export class SyncQuotaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SyncQuotaError";
  }
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  accentColor: "green",
  language: "zh-CN",
  showPoetry: true,
  showFullNote: true,
  maxPinnedNotes: 3,
  searchEngine: "default",
  translateUrl: "https://translate.google.com/?sl=auto&tl=zh-CN&text=%s&op=translate",
  // Time settings
  showSeconds: false,
  use24Hour: true,
  blinkSeparator: false,
  timeFontWeight: "bold",
  timeFontSize: 56,
  // Initialization settings
  autoFocusSearch: true,
  autoShowAppGrid: false,
  showGreeting: true,
  username: "",
  // Performance & effects
  smoothMode: false,
  reduceMotion: false,
  searchBoxAnimation: false,
  overlayBlur: true,
  shortcutBlur: false,
  wallpaperResolution: "1080p",
  wallpaperVignette: true,
  winterEffect: false,
  // Search settings
  autoClearSearchBar: true,
  searchHistory: true,
  searchSuggestions: true,
  tabSwitchBehavior: "searchEngine",
  // Navigation settings
  showShortcutDock: true,
  openInNewTab: true,
  showMoreShortcutsPerRow: false,
  showGridPagination: true,
  // Weather settings
  showWeather: false,
  weatherCity: "",
  weatherLat: null,
  weatherLon: null,
  // Footer settings
  showFooter: false,
  footerText: BRAND.defaultFooterText,
  // Sync settings
  enableSync: false,
};

export const DEFAULT_WALLPAPER: WallpaperSettings = {
  type: "default",
  url: null,
  localIds: [],
  defaultIndex: 0,
  gradientIndex: 0,
  blur: true,
  blurAmount: 16,
  brightness: 100,
};

export const DEFAULT_SEARCH_CONFIG: SearchConfig = {
  customEngines: [],
  hiddenEngineIds: [],
  engineOrder: [],
  history: [],
};

export const DEFAULT_APPS: AppItem[] = [
  {
    id: "builtin-translate",
    name: "翻译",
    url: "https://translate.google.com",
    icon: "ri:translate-2",
    iconType: "iconify",
    iconColor: "#4285f4",
    backgroundColor: "#ffffff",
    isInDock: true,
    order: 0,
    dockOrder: 0,
  },
  {
    id: "builtin-ai",
    name: "ChatGPT",
    url: "https://chatgpt.com",
    icon: "ri:sparkling-line",
    iconType: "iconify",
    iconColor: "#10a37f",
    backgroundColor: "#ffffff",
    isInDock: true,
    order: 1,
    dockOrder: 1,
  },
  {
    id: "builtin-images",
    name: "Unsplash",
    url: "https://unsplash.com",
    icon: "ri:image-line",
    iconType: "iconify",
    iconColor: "#e91e63",
    backgroundColor: "#ffffff",
    isInDock: true,
    order: 2,
    dockOrder: 2,
  },
  {
    id: "builtin-notes",
    name: "便笺",
    url: "#notes",
    icon: "ri:sticky-note-line",
    iconType: "iconify",
    iconColor: "#f59e0b",
    backgroundColor: "#ffffff",
    isInDock: true,
    order: 3,
    dockOrder: 3,
    isBuiltinAction: true,
  },
  {
    id: "builtin-github",
    name: "GitHub",
    url: "https://github.com",
    icon: "ri:github-fill",
    iconType: "iconify",
    iconColor: "#24292e",
    backgroundColor: "#ffffff",
    isInDock: true,
    order: 4,
    dockOrder: 4,
  },
  {
    id: "builtin-mail",
    name: "QQ 邮箱",
    url: "https://mail.qq.com",
    icon: "ri:mail-line",
    iconType: "iconify",
    iconColor: "#ff5722",
    backgroundColor: "#ffffff",
    isInDock: true,
    order: 5,
    dockOrder: 5,
  },
  {
    id: "builtin-music",
    name: "云音乐",
    url: "https://music.163.com",
    icon: "ri:netease-cloud-music-line",
    iconType: "iconify",
    iconColor: "#e60026",
    backgroundColor: "#ffffff",
    isInDock: true,
    order: 6,
    dockOrder: 6,
  },
  {
    id: "builtin-bilibili",
    name: "bilibili",
    url: "https://www.bilibili.com",
    icon: "ri:bilibili-line",
    iconType: "iconify",
    iconColor: "#fb7299",
    backgroundColor: "#ffffff",
    isInDock: true,
    order: 7,
    dockOrder: 7,
  },
  {
    id: "builtin-wallpaper",
    name: "壁纸",
    url: "#wallpaper",
    icon: "ri:gallery-line",
    iconType: "iconify",
    iconColor: "#06b6d4",
    backgroundColor: "#ffffff",
    isInDock: true,
    order: 8,
    dockOrder: 8,
    isBuiltinAction: true,
  },
  {
    id: "builtin-theme",
    name: "深色主题",
    url: "#theme-toggle",
    icon: "ri:moon-clear-line",
    iconType: "iconify",
    iconColor: "#6366f1",
    backgroundColor: "#ffffff",
    isInDock: true,
    order: 9,
    dockOrder: 9,
    isBuiltinAction: true,
  },
];

// ---- Extension / LocalStorage bridge ----

type StorageArea = {
  get: (keys: string | string[] | null) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
  remove: (keys: string | string[]) => Promise<void>;
};

type BrowserAPI = {
  storage: {
    local: StorageArea;
    sync: StorageArea;
  };
};

declare const chrome: { storage?: { local?: unknown } } | undefined;

const isExtension = typeof chrome !== "undefined" && Boolean(chrome?.storage?.local);
let browserApi: BrowserAPI | null = null;

async function getBrowser(): Promise<BrowserAPI | null> {
  if (!isExtension) return null;
  if (!browserApi) {
    const mod = await import("webextension-polyfill");
    browserApi = (mod.default || mod) as unknown as BrowserAPI;
  }
  return browserApi;
}

function lsKey(key: string): string {
  return `${PREFIX}_${key}`;
}

function getLocalStorageJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(lsKey(key));
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function setLocalStorageJson<T>(key: string, value: T): void {
  localStorage.setItem(lsKey(key), JSON.stringify(value));
}

// ---- UTF-8 safe chunked sync storage ----

const encoder = new TextEncoder();

export function splitStringIntoUtf8Chunks(input: string, maxBytes: number = SYNC_CHUNK_BYTES): string[] {
  const chunks: string[] = [];
  let current = "";
  let currentBytes = 0;

  for (const ch of input) {
    const bytes = encoder.encode(ch).length;
    if (currentBytes + bytes > maxBytes && current.length > 0) {
      chunks.push(current);
      current = ch;
      currentBytes = bytes;
    } else {
      current += ch;
      currentBytes += bytes;
    }
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks.length > 0 ? chunks : [""];
}

function metaKey(key: string): string {
  return `__chunk_meta_${key}`;
}

function chunkKey(key: string, index: number): string {
  return `__chunk_${key}_${index}`;
}

async function readChunkedSync<T>(sync: StorageArea, key: string): Promise<T | null> {
  const metaRes = await sync.get(metaKey(key));
  const meta = metaRes[metaKey(key)] as { count?: number } | undefined;

  if (meta && typeof meta.count === "number" && meta.count > 0) {
    const keys = Array.from({ length: meta.count }, (_, i) => chunkKey(key, i));
    const dataRes = await sync.get(keys);
    const joined = keys.map(k => (typeof dataRes[k] === "string" ? dataRes[k] : "")).join("");
    if (!joined) return null;
    try {
      return JSON.parse(joined) as T;
    } catch {
      return null;
    }
  }

  // Fallback for non-chunked legacy value
  const legacyRes = await sync.get(key);
  return (legacyRes[key] as T | undefined) ?? null;
}

async function writeChunkedSync<T>(sync: StorageArea, key: string, value: T): Promise<void> {
  const serialized = JSON.stringify(value);
  const totalBytes = encoder.encode(serialized).length;
  if (totalBytes > SYNC_TOTAL_WARN_BYTES) {
    throw new SyncQuotaError(`Sync data for "${key}" exceeds safe browser quota (${Math.round(totalBytes / 1024)} KB)`);
  }

  const chunks = splitStringIntoUtf8Chunks(serialized, SYNC_CHUNK_BYTES);
  const prevMetaRes = await sync.get(metaKey(key));
  const prevCount = ((prevMetaRes[metaKey(key)] as { count?: number } | undefined)?.count) ?? 0;

  const payload: Record<string, unknown> = {
    [metaKey(key)]: { count: chunks.length, updatedAt: Date.now() },
  };
  chunks.forEach((chunk, idx) => {
    payload[chunkKey(key, idx)] = chunk;
  });

  try {
    await sync.set(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new SyncQuotaError(message || "Failed to write to browser sync storage");
  }

  // Remove stale extra chunks and legacy single key
  const toRemove: string[] = [key];
  for (let i = chunks.length; i < prevCount; i++) {
    toRemove.push(chunkKey(key, i));
  }
  if (toRemove.length > 0) {
    try {
      await sync.remove(toRemove);
    } catch {
      // non-fatal cleanup error
    }
  }
}

async function readKey<T>(key: string, preferSync: boolean): Promise<T | null> {
  const b = await getBrowser();
  if (!b) {
    return getLocalStorageJson<T>(key);
  }
  if (preferSync) {
    const synced = await readChunkedSync<T>(b.storage.sync, key);
    if (synced !== null) return synced;
  }
  const localRes = await b.storage.local.get(key);
  return (localRes[key] as T | undefined) ?? null;
}

async function writeKey<T>(key: string, value: T, preferSync: boolean): Promise<void> {
  const b = await getBrowser();
  if (!b) {
    setLocalStorageJson(key, value);
    return;
  }
  // Always persist locally so data is never lost, then sync when enabled
  await b.storage.local.set({ [key]: value });
  if (preferSync) {
    await writeChunkedSync(b.storage.sync, key, value);
  }
}

// Cached sync flag to avoid repeated async storage reads on every write
let cachedSyncEnabled: boolean | null = null;

async function isSyncEnabled(): Promise<boolean> {
  if (cachedSyncEnabled !== null) return cachedSyncEnabled;
  const settings = await getSettings();
  cachedSyncEnabled = settings.enableSync === true;
  return cachedSyncEnabled;
}

// ---- Public Storage API ----

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function getDefaultApps(): AppItem[] {
  return JSON.parse(JSON.stringify(DEFAULT_APPS)) as AppItem[];
}

export function getDefaultSettings(): Settings {
  return { ...DEFAULT_SETTINGS };
}

export function getTodayDateString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export async function getSettings(): Promise<Settings> {
  try {
    const b = await getBrowser();
    let stored: Partial<Settings> | null = null;
    if (b) {
      const synced = await readChunkedSync<Partial<Settings>>(b.storage.sync, "settings");
      if (synced) {
        stored = synced;
      } else {
        const localRes = await b.storage.local.get("settings");
        stored = (localRes.settings as Partial<Settings> | undefined) ?? null;
      }
    } else {
      stored = getLocalStorageJson<Partial<Settings>>("settings");
    }
    const merged: Settings = { ...DEFAULT_SETTINGS, ...(stored || {}) };
    cachedSyncEnabled = merged.enableSync === true;
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(settings: Partial<Settings>): Promise<void> {
  const current = await getSettings();
  const next: Settings = { ...current, ...settings };
  cachedSyncEnabled = next.enableSync === true;

  const b = await getBrowser();
  if (!b) {
    setLocalStorageJson("settings", next);
    return;
  }
  await b.storage.local.set({ settings: next });
  if (next.enableSync) {
    await writeChunkedSync(b.storage.sync, "settings", next);
  }
}

function normalizeApps(raw: unknown): AppItem[] {
  let list: unknown = raw;
  if (list && !Array.isArray(list) && typeof list === "object") {
    const obj = list as Record<string, unknown>;
    const keys = Object.keys(obj)
      .filter(k => !Number.isNaN(Number(k)))
      .sort((a, b) => Number(a) - Number(b));
    list = keys.map(k => obj[k]);
  }
  if (!Array.isArray(list) || list.length === 0) {
    return getDefaultApps();
  }

  return (list as AppItem[]).map((item, idx) => {
    const isBuiltinAction =
      item.isBuiltinAction === true ||
      item.url === "#notes" ||
      item.url === "#theme-toggle" ||
      item.url === "#wallpaper";

    const normalized: AppItem = {
      ...item,
      order: typeof item.order === "number" ? item.order : idx,
      itemType: item.itemType === "folder" ? "folder" : "app",
      isBuiltinAction,
    };

    if (normalized.itemType === "folder") {
      normalized.children = Array.isArray(item.children)
        ? item.children.map((c, cIdx) => ({
            ...c,
            itemType: "app",
            order: typeof c.order === "number" ? c.order : cIdx,
            isBuiltinAction: c.url === "#notes" || c.url === "#theme-toggle" || c.url === "#wallpaper",
          }))
        : [];
    }

    if (normalized.isInDock && normalized.dockOrder === undefined) {
      normalized.dockOrder = idx;
    }
    return normalized;
  });
}

export async function getApps(): Promise<AppItem[]> {
  try {
    const sync = await isSyncEnabled();
    const stored = await readKey<unknown>("apps", sync);
    if (!stored) return getDefaultApps();
    return normalizeApps(stored);
  } catch (err) {
    console.error("Failed to load apps:", err);
    return getDefaultApps();
  }
}

export async function saveApps(apps: AppItem[]): Promise<void> {
  if (!Array.isArray(apps)) return;
  const sync = await isSyncEnabled();
  await writeKey("apps", apps, sync);
}

export async function getNotes(): Promise<NoteItem[]> {
  try {
    const sync = await isSyncEnabled();
    const stored = await readKey<unknown>("notes", sync);
    if (!stored) return [];
    let list: unknown = stored;
    if (!Array.isArray(list) && typeof list === "object") {
      const obj = list as Record<string, unknown>;
      list = Object.keys(obj)
        .filter(k => !Number.isNaN(Number(k)))
        .sort((a, b) => Number(a) - Number(b))
        .map(k => obj[k]);
    }
    return Array.isArray(list) ? (list as NoteItem[]) : [];
  } catch {
    return [];
  }
}

export async function saveNotes(notes: NoteItem[]): Promise<void> {
  if (!Array.isArray(notes)) return;
  const sync = await isSyncEnabled();
  await writeKey("notes", notes, sync);
}

export async function getSearchConfig(): Promise<SearchConfig> {
  try {
    const sync = await isSyncEnabled();
    const stored = await readKey<Partial<SearchConfig>>("searchConfig", sync);
    return {
      ...DEFAULT_SEARCH_CONFIG,
      ...(stored || {}),
      customEngines: Array.isArray(stored?.customEngines) ? stored.customEngines : [],
      hiddenEngineIds: Array.isArray(stored?.hiddenEngineIds) ? stored.hiddenEngineIds : [],
      engineOrder: Array.isArray(stored?.engineOrder) ? stored.engineOrder : [],
      history: Array.isArray(stored?.history) ? stored.history : [],
    };
  } catch {
    return { ...DEFAULT_SEARCH_CONFIG };
  }
}

export async function saveSearchConfig(config: SearchConfig): Promise<void> {
  const sync = await isSyncEnabled();
  await writeKey("searchConfig", config, sync);
}

export async function getWallpaper(): Promise<WallpaperSettings> {
  try {
    const sync = await isSyncEnabled();
    const stored = await readKey<Partial<WallpaperSettings>>("wallpaper", sync);
    return {
      ...DEFAULT_WALLPAPER,
      ...(stored || {}),
      localIds: Array.isArray(stored?.localIds) ? stored.localIds : [],
    };
  } catch {
    return { ...DEFAULT_WALLPAPER };
  }
}

export async function saveWallpaper(wallpaper: Partial<WallpaperSettings>): Promise<void> {
  const current = await getWallpaper();
  // Never store legacy base64 blobs in settings/sync storage
  const next: WallpaperSettings = {
    ...current,
    ...wallpaper,
    localData: null,
    localImages: [],
    localIds: Array.isArray(wallpaper.localIds) ? wallpaper.localIds : current.localIds,
  };
  const sync = await isSyncEnabled();
  await writeKey("wallpaper", next, sync);
}

// ---- Caches (local only, never synced) ----

interface BingWallpaperCache {
  date: string;
  resolution: "1080p" | "original";
  locale: string;
  data: BingWallpaperInfo;
}

export async function getBingWallpaperCache(): Promise<BingWallpaperCache | null> {
  try {
    const b = await getBrowser();
    if (b) {
      const res = await b.storage.local.get("bingWallpaperCache");
      return (res.bingWallpaperCache as BingWallpaperCache | undefined) ?? null;
    }
    return getLocalStorageJson<BingWallpaperCache>("bingWallpaperCache");
  } catch {
    return null;
  }
}

export async function saveBingWallpaperCache(cache: BingWallpaperCache): Promise<void> {
  const b = await getBrowser();
  if (b) {
    await b.storage.local.set({ bingWallpaperCache: cache });
  } else {
    setLocalStorageJson("bingWallpaperCache", cache);
  }
}

export async function getWeatherCache(): Promise<WeatherData | null> {
  try {
    const b = await getBrowser();
    if (b) {
      const res = await b.storage.local.get("weatherCache");
      return (res.weatherCache as WeatherData | undefined) ?? null;
    }
    return getLocalStorageJson<WeatherData>("weatherCache");
  } catch {
    return null;
  }
}

export async function saveWeatherCache(data: WeatherData): Promise<void> {
  const b = await getBrowser();
  if (b) {
    await b.storage.local.set({ weatherCache: data });
  } else {
    setLocalStorageJson("weatherCache", data);
  }
}

// ---- Sync migration & Reset ----

export async function hasSyncData(): Promise<boolean> {
  const b = await getBrowser();
  if (!b) return false;
  try {
    const keys = [metaKey("settings"), metaKey("apps"), metaKey("notes"), metaKey("searchConfig"), metaKey("wallpaper")];
    const res = await b.storage.sync.get(keys);
    return keys.some(k => Boolean(res[k]));
  } catch {
    return false;
  }
}

export async function migrateLocalToSync(): Promise<void> {
  const b = await getBrowser();
  if (!b) return;

  const [settings, apps, notes, searchConfig, wallpaper] = await Promise.all([
    getSettings(),
    getApps(),
    getNotes(),
    getSearchConfig(),
    getWallpaper(),
  ]);

  const cleanWallpaper: Omit<WallpaperSettings, "localData" | "localImages"> = {
    type: wallpaper.type === "local" ? "default" : wallpaper.type,
    url: wallpaper.url,
    localIds: [],
    defaultIndex: wallpaper.defaultIndex,
    gradientIndex: wallpaper.gradientIndex,
    blur: wallpaper.blur,
    blurAmount: wallpaper.blurAmount,
    brightness: wallpaper.brightness,
  };

  await writeChunkedSync(b.storage.sync, "settings", { ...settings, enableSync: true });
  await writeChunkedSync(b.storage.sync, "apps", apps);
  await writeChunkedSync(b.storage.sync, "notes", notes);
  await writeChunkedSync(b.storage.sync, "searchConfig", { ...searchConfig, history: searchConfig.history.slice(0, 20) });
  await writeChunkedSync(b.storage.sync, "wallpaper", cleanWallpaper);
  cachedSyncEnabled = true;
}

export async function resetAllLocalData(): Promise<void> {
  cachedSyncEnabled = false;
  const b = await getBrowser();
  if (b) {
    await b.storage.local.remove(["settings", "apps", "notes", "searchConfig", "wallpaper", "bingWallpaperCache", "weatherCache"]);
  }
  const keysToClear = [
    "settings",
    "apps",
    "notes",
    "searchConfig",
    "wallpaper",
    "bingWallpaperCache",
    "weatherCache",
  ];
  keysToClear.forEach(k => localStorage.removeItem(lsKey(k)));
  await clearAllMediaBlobs();
}

// ---- JSON Backup Export / Import ----

export async function buildBackupPayload(): Promise<BackupPayload> {
  const [settings, apps, notes, searchConfig, wallpaper] = await Promise.all([
    getSettings(),
    getApps(),
    getNotes(),
    getSearchConfig(),
    getWallpaper(),
  ]);

  const { localData: _d, localImages: _i, ...wallpaperMeta } = wallpaper;
  return {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    settings,
    apps,
    notes,
    searchConfig,
    wallpaper: {
      ...wallpaperMeta,
      localIds: [], // Binary blobs stay in IndexedDB on current device
    },
  };
}

export function validateAndParseBackup(rawJson: string): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Invalid JSON file");
  }
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Backup content must be a JSON object");
  }
  const obj = parsed as Partial<BackupPayload>;
  if (!obj.settings && !obj.apps && !obj.notes && !obj.searchConfig) {
    throw new Error("Backup file does not contain recognized start-page data");
  }

  return {
    schemaVersion: 2,
    exportedAt: typeof obj.exportedAt === "string" ? obj.exportedAt : new Date().toISOString(),
    settings: obj.settings && typeof obj.settings === "object" ? obj.settings : {},
    apps: Array.isArray(obj.apps) ? normalizeApps(obj.apps) : getDefaultApps(),
    notes: Array.isArray(obj.notes) ? obj.notes : [],
    searchConfig: {
      ...DEFAULT_SEARCH_CONFIG,
      ...(obj.searchConfig && typeof obj.searchConfig === "object" ? obj.searchConfig : {}),
    },
    wallpaper: {
      ...DEFAULT_WALLPAPER,
      ...(obj.wallpaper && typeof obj.wallpaper === "object" ? obj.wallpaper : {}),
      localIds: [],
    },
  };
}

export async function restoreBackupPayload(payload: BackupPayload): Promise<void> {
  const nextSettings: Settings = { ...DEFAULT_SETTINGS, ...payload.settings };
  await saveSettings(nextSettings);
  await saveApps(payload.apps);
  await saveNotes(payload.notes);
  await saveSearchConfig(payload.searchConfig);
  await saveWallpaper({
    ...payload.wallpaper,
    type: payload.wallpaper.type === "local" ? "default" : payload.wallpaper.type,
    localIds: [],
  });
}

export function isExtensionEnv(): boolean {
  return isExtension;
}
