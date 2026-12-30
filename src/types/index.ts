export type AppItemType = "app" | "folder";

export interface AppItem {
  id: string;
  name: string;
  url: string;
  icon: string;
  iconType: "iconify" | "url" | "text";
  iconColor?: string;
  backgroundColor?: string;
  isInDock: boolean;
  order: number;
  dockOrder?: number;
  /** "folder" holds nested AppItem[] in children */
  itemType?: AppItemType;
  children?: AppItem[];
  /** Built-in app actions (#notes, #theme-toggle, #wallpaper) cannot have their URL deleted/changed */
  isBuiltinAction?: boolean;
}

export interface SearchEngine {
  id: string;
  name: string;
  icon: string;
  url: string;
  placeholder?: string;
  isCustom?: boolean;
  isDefault?: boolean;
  hidden?: boolean;
}

export type ThemeMode = "light" | "dark" | "system";
export type AccentColor = "green" | "cyan" | "purple" | "red" | "blue";
export type LocaleCode = "zh-CN" | "zh-TW" | "en";
export type TabSwitchBehavior = "searchEngine" | "searchSuggestion" | "recentEngine" | "nextControl";

export interface Settings {
  theme: ThemeMode;
  accentColor: AccentColor;
  language: LocaleCode;
  showPoetry: boolean;
  showFullNote: boolean;
  maxPinnedNotes: number;
  searchEngine: string;
  translateUrl: string;
  // Time settings
  showSeconds: boolean;
  use24Hour: boolean;
  blinkSeparator: boolean;
  timeFontWeight: "normal" | "medium" | "semibold" | "bold";
  timeFontSize: number;
  // Initialization settings
  autoFocusSearch: boolean;
  autoShowAppGrid: boolean;
  showGreeting: boolean;
  username: string;
  // Performance & effects
  smoothMode: boolean;
  reduceMotion: boolean;
  searchBoxAnimation: boolean;
  overlayBlur: boolean;
  shortcutBlur: boolean;
  wallpaperResolution: "1080p" | "original";
  wallpaperVignette: boolean;
  winterEffect: boolean;
  // Search settings
  autoClearSearchBar: boolean;
  searchHistory: boolean;
  searchSuggestions: boolean;
  tabSwitchBehavior: TabSwitchBehavior;
  // Navigation settings
  showShortcutDock: boolean;
  openInNewTab: boolean;
  showMoreShortcutsPerRow: boolean;
  showGridPagination: boolean;
  // Weather settings
  showWeather: boolean;
  weatherCity: string;
  weatherLat: number | null;
  weatherLon: number | null;
  // Footer settings
  showFooter: boolean;
  footerText: string;
  // Sync settings
  enableSync: boolean;
}

export interface LocalMediaMeta {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  isVideo: boolean;
  createdAt: number;
}

export interface WallpaperSettings {
  type: "default" | "gradient" | "local" | "url" | "bing";
  url: string | null;
  /** Legacy data-url fields kept optional solely for migration */
  localData?: string | null;
  localImages?: string[];
  /** IndexedDB keys for uploaded images/videos */
  localIds: string[];
  defaultIndex: number;
  gradientIndex: number;
  blur: boolean;
  blurAmount: number;
  brightness: number;
}

export interface BingWallpaperInfo {
  url: string;
  originalUrl?: string;
  title: string;
  copyright: string;
  copyrightLink?: string;
}

export interface NoteItem {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  isPinned: boolean;
  order?: number;
}

export interface SearchConfig {
  customEngines: SearchEngine[];
  hiddenEngineIds: string[];
  engineOrder: string[];
  history: string[];
}

export interface WeatherHourlyItem {
  time: string;
  temp: number;
  weatherCode: number;
  precipitationProb: number;
}

export interface WeatherDailyItem {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  precipitationProb: number;
}

export interface WeatherData {
  city: string;
  latitude: number;
  longitude: number;
  updatedAt: number;
  current: {
    temp: number;
    apparentTemp: number;
    humidity: number;
    precipitation: number;
    weatherCode: number;
    windSpeed: number;
    windGusts: number;
    pressure: number;
    visibility: number | null;
    uvIndex: number | null;
    isDay: boolean;
    aqi: number | null;
    pm25: number | null;
    sunrise: string;
    sunset: string;
  };
  hourly: WeatherHourlyItem[];
  daily: WeatherDailyItem[];
}

export interface BackupPayload {
  schemaVersion: 2;
  exportedAt: string;
  settings: Partial<Settings>;
  apps: AppItem[];
  notes: NoteItem[];
  searchConfig: SearchConfig;
  wallpaper: Omit<WallpaperSettings, "localData" | "localImages">;
}
