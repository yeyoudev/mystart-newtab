import { defineStore } from "pinia";
import { ref, computed } from "vue";
import type { SearchConfig, SearchEngine } from "@/types";
import { getSearchConfig, saveSearchConfig, isExtensionEnv, DEFAULT_SEARCH_CONFIG } from "@/utils/storage";
import { isSafeHttpUrl, openSafeUrl } from "@/utils/url";
import { useSettingsStore } from "./settings";

declare const chrome:
  | {
      search?: {
        query: (queryInfo: { text: string; disposition?: "CURRENT_TAB" | "NEW_TAB" | "NEW_WINDOW" }) => Promise<void>;
      };
    }
  | undefined;

const hasBrowserSearchApi = typeof chrome !== "undefined" && typeof chrome?.search?.query === "function";

export const PRESET_SEARCH_ENGINES: SearchEngine[] = [
  {
    id: "default",
    name: "Default",
    icon: "ri:search-line",
    url: "",
    isDefault: true,
  },
  {
    id: "baidu",
    name: "百度",
    icon: "ri:baidu-fill",
    url: "https://www.baidu.com/s?wd=%s",
  },
  {
    id: "bing",
    name: "必应",
    icon: "ri:microsoft-fill",
    url: "https://www.bing.com/search?q=%s",
  },
  {
    id: "google",
    name: "Google",
    icon: "ri:google-fill",
    url: "https://www.google.com/search?q=%s",
  },
  {
    id: "yandex",
    name: "Yandex",
    icon: "ri:global-line",
    url: "https://yandex.com/search/?text=%s",
  },
  {
    id: "duckduckgo",
    name: "DuckDuckGo",
    icon: "ri:shield-star-line",
    url: "https://duckduckgo.com/?q=%s",
  },
  {
    id: "github",
    name: "GitHub",
    icon: "ri:github-fill",
    url: "https://github.com/search?q=%s",
  },
];

const MAX_HISTORY_ITEMS = 12;

export function buildSearchUrl(template: string, query: string): string {
  const encoded = encodeURIComponent(query);
  if (template.includes("%s")) {
    return template.replace(/%s/g, encoded);
  }
  return template + encoded;
}

export const useSearchStore = defineStore("search", () => {
  const config = ref<SearchConfig>({ ...DEFAULT_SEARCH_CONFIG });
  const lastUsedEngineId = ref<string | null>(null);
  const initialized = ref(false);

  const settingsStore = useSettingsStore();

  const allEngines = computed<SearchEngine[]>(() => {
    const merged = [
      ...PRESET_SEARCH_ENGINES.map(e => ({ ...e })),
      ...config.value.customEngines.map(e => ({ ...e, isCustom: true })),
    ];
    const hiddenSet = new Set(config.value.hiddenEngineIds);
    const orderMap = new Map(config.value.engineOrder.map((id, i) => [id, i]));

    return merged
      .map(e => ({ ...e, hidden: hiddenSet.has(e.id) }))
      .sort((a, b) => {
        const oa = orderMap.get(a.id) ?? Number.MAX_SAFE_INTEGER;
        const ob = orderMap.get(b.id) ?? Number.MAX_SAFE_INTEGER;
        if (oa !== ob) return oa - ob;
        return 0;
      });
  });

  /** Visible engines shown in SearchBox switcher and Alt+1..9 shortcuts */
  const engines = computed<SearchEngine[]>(() => {
    const visible = allEngines.value.filter(e => !e.hidden);
    return visible.length > 0 ? visible : [allEngines.value[0]];
  });

  const currentEngine = computed<SearchEngine>(() => {
    const id = settingsStore.settings.searchEngine;
    return engines.value.find(e => e.id === id) || engines.value[0];
  });

  const history = computed(() => config.value.history);

  async function init() {
    if (initialized.value) return;
    config.value = await getSearchConfig();
    initialized.value = true;
  }

  async function reload() {
    config.value = await getSearchConfig();
    initialized.value = true;
  }

  async function persist() {
    await saveSearchConfig(config.value);
  }

  async function addHistory(rawQuery: string) {
    if (!settingsStore.settings.searchHistory) return;
    const trimmed = rawQuery.trim();
    if (!trimmed) return;
    const filtered = config.value.history.filter(item => item !== trimmed);
    config.value.history = [trimmed, ...filtered].slice(0, MAX_HISTORY_ITEMS);
    await persist();
  }

  async function removeHistoryItem(item: string) {
    config.value.history = config.value.history.filter(h => h !== item);
    await persist();
  }

  async function clearHistory() {
    config.value.history = [];
    await persist();
  }

  async function search(query: string, engineOverride?: SearchEngine) {
    const trimmed = query.trim();
    if (!trimmed) return;

    await addHistory(trimmed);
    const engine = engineOverride || currentEngine.value;
    const openInNewTab = settingsStore.settings.openInNewTab;

    if (engine.isDefault && hasBrowserSearchApi) {
      try {
        await chrome!.search!.query({
          text: trimmed,
          disposition: openInNewTab ? "NEW_TAB" : "CURRENT_TAB",
        });
        return;
      } catch (err) {
        console.error("Browser Search API error:", err);
      }
    }

    const template = engine.isDefault ? "https://www.google.com/search?q=%s" : engine.url;
    const targetUrl = buildSearchUrl(template, trimmed);
    openSafeUrl(targetUrl, openInNewTab);
  }

  async function translate(query: string) {
    const trimmed = query.trim();
    if (!trimmed) return;
    const lang = settingsStore.settings.language;
    const fallbackTemplate = `https://translate.google.com/?sl=auto&tl=${encodeURIComponent(lang)}&text=%s&op=translate`;
    const template = isSafeHttpUrl(settingsStore.settings.translateUrl?.replace("%s", "test"))
      ? settingsStore.settings.translateUrl
      : fallbackTemplate;
    openSafeUrl(buildSearchUrl(template, trimmed), settingsStore.settings.openInNewTab);
  }

  async function setEngine(engineId: string) {
    if (currentEngine.value.id !== engineId) {
      lastUsedEngineId.value = currentEngine.value.id;
    }
    await settingsStore.updateSettings({ searchEngine: engineId }, true);
  }

  async function addCustomEngine(engine: Omit<SearchEngine, "id" | "isCustom">) {
    const newEngine: SearchEngine = {
      ...engine,
      id: `custom_${Date.now().toString(36)}`,
      isCustom: true,
    };
    config.value.customEngines = [...config.value.customEngines, newEngine];
    config.value.engineOrder = [...allEngines.value.map(e => e.id), newEngine.id];
    await persist();
    return newEngine;
  }

  async function updateCustomEngine(id: string, updates: Partial<SearchEngine>) {
    config.value.customEngines = config.value.customEngines.map(e => (e.id === id ? { ...e, ...updates } : e));
    await persist();
  }

  async function deleteCustomEngine(id: string) {
    config.value.customEngines = config.value.customEngines.filter(e => e.id !== id);
    config.value.hiddenEngineIds = config.value.hiddenEngineIds.filter(h => h !== id);
    config.value.engineOrder = config.value.engineOrder.filter(o => o !== id);
    await persist();
    if (settingsStore.settings.searchEngine === id) {
      await setEngine(engines.value[0].id);
    }
  }

  async function toggleHideEngine(id: string): Promise<boolean> {
    const hiddenSet = new Set(config.value.hiddenEngineIds);
    if (hiddenSet.has(id)) {
      hiddenSet.delete(id);
    } else {
      // Keep at least one visible engine
      if (engines.value.length <= 1 && engines.value[0].id === id) {
        return false;
      }
      hiddenSet.add(id);
    }
    config.value.hiddenEngineIds = Array.from(hiddenSet);
    await persist();

    if (hiddenSet.has(settingsStore.settings.searchEngine)) {
      await setEngine(engines.value[0].id);
    }
    return true;
  }

  async function reorderEngines(newOrder: SearchEngine[]) {
    config.value.engineOrder = newOrder.map(e => e.id);
    await persist();
  }

  async function fetchSuggestions(query: string): Promise<string[]> {
    const trimmed = query.trim();
    if (!trimmed || !settingsStore.settings.searchSuggestions) return [];
    if (!isExtensionEnv()) {
      // H5 mode cannot bypass third-party CORS without a proxy; return matching local history safely.
      return config.value.history
        .filter(item => item.toLowerCase().includes(trimmed.toLowerCase()) && item !== trimmed)
        .slice(0, 6);
    }

    try {
      const mod = await import("webextension-polyfill");
      const browser = mod.default || mod;
      const response = (await browser.runtime.sendMessage({
        type: "FETCH_SEARCH_SUGGESTIONS",
        query: trimmed,
        engineId: currentEngine.value.id,
        language: settingsStore.settings.language,
      })) as { success?: boolean; suggestions?: string[] };
      if (response?.success && Array.isArray(response.suggestions)) {
        return response.suggestions.slice(0, 8);
      }
    } catch {
      // Fallback silently to empty suggestions
    }
    return [];
  }

  return {
    config,
    allEngines,
    engines,
    currentEngine,
    lastUsedEngineId,
    history,
    init,
    reload,
    addHistory,
    removeHistoryItem,
    clearHistory,
    search,
    translate,
    setEngine,
    addCustomEngine,
    updateCustomEngine,
    deleteCustomEngine,
    toggleHideEngine,
    reorderEngines,
    fetchSuggestions,
  };
});
