import { defineStore } from "pinia";
import { ref, computed } from "vue";
import type { BingWallpaperInfo, LocalMediaMeta, WallpaperSettings } from "@/types";
import {
  DEFAULT_WALLPAPER,
  generateId,
  getBingWallpaperCache,
  getTodayDateString,
  getWallpaper,
  isExtensionEnv,
  saveBingWallpaperCache,
  saveWallpaper,
} from "@/utils/storage";
import { deleteMediaBlob, getMediaRecord, saveMediaBlob } from "@/utils/indexedDb";
import { isSafeHttpUrl } from "@/utils/url";
import { useSettingsStore } from "./settings";

export const LOCAL_DEFAULT_WALLPAPER = "/wallpaper/default.jpg";

/** Built-in copyright-free gradient presets (zero external requests, instant offline load) */
export const GRADIENT_WALLPAPERS = [
  { id: "aurora", label: "Aurora", css: "linear-gradient(135deg, #0f2027 0%, #203a43 45%, #2c5364 100%)" },
  { id: "forest", label: "Forest Mist", css: "linear-gradient(135deg, #134e5e 0%, #71b280 100%)" },
  { id: "dusk", label: "Dusk", css: "linear-gradient(135deg, #2b5876 0%, #4e4376 100%)" },
  { id: "sunset", label: "Sunset", css: "linear-gradient(135deg, #ee9ca7 0%, #ffdde1 50%, #f79d65 100%)" },
  { id: "ocean", label: "Deep Ocean", css: "linear-gradient(135deg, #005c97 0%, #363795 100%)" },
  { id: "lime", label: "Fresh Lime", css: "linear-gradient(135deg, #56ab2f 0%, #a8e063 100%)" },
  { id: "midnight", label: "Midnight", css: "linear-gradient(135deg, #141e30 0%, #243b55 100%)" },
  { id: "sand", label: "Warm Sand", css: "linear-gradient(135deg, #606c88 0%, #3f4c6b 100%)" },
] as const;

export const DEFAULT_STATIC_WALLPAPERS = [LOCAL_DEFAULT_WALLPAPER];

export function isVideoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith("data:video/")) return true;
  const lower = url.toLowerCase();
  return [".mp4", ".webm", ".ogg", ".mov", ".m4v"].some(ext => lower.includes(ext));
}

export const useWallpaperStore = defineStore("wallpaper", () => {
  const settings = ref<WallpaperSettings>({ ...DEFAULT_WALLPAPER });
  const bingWallpaper = ref<BingWallpaperInfo | null>(null);
  const loading = ref(false);
  const localMediaList = ref<LocalMediaMeta[]>([]);
  const currentLocalIndex = ref(0);
  const activeObjectUrl = ref<string | null>(null);
  const activeIsVideo = ref(false);

  const settingsStore = useSettingsStore();

  function revokeActiveObjectUrl() {
    if (activeObjectUrl.value) {
      URL.revokeObjectURL(activeObjectUrl.value);
      activeObjectUrl.value = null;
    }
  }

  async function refreshLocalMediaMeta() {
    const metas: LocalMediaMeta[] = [];
    for (const id of settings.value.localIds) {
      const rec = await getMediaRecord(id);
      if (rec) {
        const { blob: _b, ...meta } = rec;
        metas.push(meta);
      }
    }
    localMediaList.value = metas;
  }

  async function loadActiveLocalMedia() {
    revokeActiveObjectUrl();
    activeIsVideo.value = false;
    if (settings.value.type !== "local" || settings.value.localIds.length === 0) return;

    const safeIdx = Math.min(currentLocalIndex.value, settings.value.localIds.length - 1);
    currentLocalIndex.value = Math.max(0, safeIdx);
    const id = settings.value.localIds[currentLocalIndex.value];
    const rec = await getMediaRecord(id);
    if (!rec) return;

    activeObjectUrl.value = URL.createObjectURL(rec.blob);
    activeIsVideo.value = rec.isVideo || rec.mimeType.startsWith("video/");
  }

  const currentGradientCss = computed(() => {
    if (settings.value.type !== "gradient") return null;
    const preset = GRADIENT_WALLPAPERS[settings.value.gradientIndex] || GRADIENT_WALLPAPERS[0];
    return preset.css;
  });

  const isVideoWallpaper = computed(() => {
    if (settings.value.type === "local") return activeIsVideo.value;
    if (settings.value.type === "url") return isVideoUrl(settings.value.url);
    return false;
  });

  const currentUrl = computed<string | null>(() => {
    switch (settings.value.type) {
      case "gradient":
        return null;
      case "local":
        return activeObjectUrl.value || LOCAL_DEFAULT_WALLPAPER;
      case "url":
        return isSafeHttpUrl(settings.value.url) ? settings.value.url : LOCAL_DEFAULT_WALLPAPER;
      case "bing":
        return bingWallpaper.value?.url || LOCAL_DEFAULT_WALLPAPER;
      default:
        return DEFAULT_STATIC_WALLPAPERS[settings.value.defaultIndex] || LOCAL_DEFAULT_WALLPAPER;
    }
  });

  async function init() {
    const stored = await getWallpaper();
    settings.value = {
      ...DEFAULT_WALLPAPER,
      ...stored,
      localIds: Array.isArray(stored.localIds) ? stored.localIds : [],
    };

    if (settings.value.localIds.length > 0) {
      currentLocalIndex.value = Math.floor(Math.random() * settings.value.localIds.length);
      await refreshLocalMediaMeta();
      if (settings.value.type === "local") {
        await loadActiveLocalMedia();
      }
    }

    if (settings.value.type === "bing") {
      const cache = await getBingWallpaperCache();
      if (cache?.data?.url) {
        bingWallpaper.value = cache.data;
      }
      fetchBingWallpaper();
    }
  }

  async function reload() {
    revokeActiveObjectUrl();
    await init();
  }

  async function fetchBingWallpaper(forceRefresh = false) {
    const today = getTodayDateString();
    const resolution = settingsStore.settings.wallpaperResolution || "1080p";
    const locale = settingsStore.settings.language || "zh-CN";

    if (!forceRefresh) {
      const cache = await getBingWallpaperCache();
      if (cache && cache.date === today && cache.resolution === resolution && cache.locale === locale && cache.data?.url) {
        bingWallpaper.value = cache.data;
        return;
      }
    }

    if (!isExtensionEnv()) {
      // H5 mode cannot query Bing API directly due to CORS
      if (!bingWallpaper.value) {
        bingWallpaper.value = {
          url: LOCAL_DEFAULT_WALLPAPER,
          title: "Default Wallpaper",
          copyright: "Bing daily wallpaper requires extension environment",
        };
      }
      return;
    }

    loading.value = true;
    try {
      const mod = await import("webextension-polyfill");
      const browser = mod.default || mod;
      const response = (await browser.runtime.sendMessage({
        type: "FETCH_BING_WALLPAPER",
        resolution,
        locale,
      })) as { success?: boolean; data?: BingWallpaperInfo; error?: string };

      if (response?.success && response.data?.url) {
        bingWallpaper.value = response.data;
        await saveBingWallpaperCache({
          date: today,
          resolution,
          locale,
          data: response.data,
        });
      } else {
        throw new Error(response?.error || "Bing wallpaper fetch failed");
      }
    } catch (err) {
      console.error("Failed to fetch Bing wallpaper:", err);
      const cache = await getBingWallpaperCache();
      if (cache?.data?.url) {
        bingWallpaper.value = cache.data;
      }
    } finally {
      loading.value = false;
    }
  }

  async function persist() {
    await saveWallpaper(settings.value);
  }

  async function setDefaultIndex(index: number) {
    revokeActiveObjectUrl();
    settings.value.defaultIndex = index;
    settings.value.type = "default";
    await persist();
  }

  async function setGradientIndex(index: number) {
    revokeActiveObjectUrl();
    settings.value.gradientIndex = index;
    settings.value.type = "gradient";
    await persist();
  }

  async function setUrl(rawUrl: string): Promise<boolean> {
    const trimmed = rawUrl.trim();
    if (!isSafeHttpUrl(trimmed)) return false;
    revokeActiveObjectUrl();
    settings.value.url = trimmed;
    settings.value.type = "url";
    await persist();
    return true;
  }

  async function addLocalFiles(files: File[]): Promise<number> {
    const valid = files.filter(f => f.type.startsWith("image/") || f.type.startsWith("video/"));
    if (valid.length === 0) return 0;

    const newIds: string[] = [];
    for (const file of valid) {
      const id = `wp_${generateId()}`;
      await saveMediaBlob(id, file, file.name);
      newIds.push(id);
    }

    settings.value.localIds = [...settings.value.localIds, ...newIds];
    settings.value.type = "local";
    currentLocalIndex.value = settings.value.localIds.length - 1;
    await refreshLocalMediaMeta();
    await loadActiveLocalMedia();
    await persist();
    return newIds.length;
  }

  async function removeLocalMedia(index: number) {
    const id = settings.value.localIds[index];
    if (!id) return;
    await deleteMediaBlob(id);
    settings.value.localIds.splice(index, 1);

    if (settings.value.localIds.length === 0) {
      revokeActiveObjectUrl();
      settings.value.type = "default";
      currentLocalIndex.value = 0;
    } else {
      currentLocalIndex.value = Math.min(currentLocalIndex.value, settings.value.localIds.length - 1);
      if (settings.value.type === "local") {
        await loadActiveLocalMedia();
      }
    }
    await refreshLocalMediaMeta();
    await persist();
  }

  async function selectLocalMedia(index: number) {
    if (index < 0 || index >= settings.value.localIds.length) return;
    settings.value.type = "local";
    currentLocalIndex.value = index;
    await loadActiveLocalMedia();
    await persist();
  }

  async function selectBingWallpaper() {
    revokeActiveObjectUrl();
    settings.value.type = "bing";
    await fetchBingWallpaper();
    await persist();
  }

  function downloadBingWallpaper() {
    const targetUrl = bingWallpaper.value?.originalUrl || bingWallpaper.value?.url;
    if (!targetUrl || !isSafeHttpUrl(targetUrl)) return;
    const link = document.createElement("a");
    link.href = targetUrl;
    link.download = `bing-wallpaper-${getTodayDateString()}.jpg`;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function setBlur(blur: boolean) {
    settings.value.blur = blur;
    await persist();
  }

  async function setBlurAmount(amount: number) {
    settings.value.blurAmount = amount;
    await persist();
  }

  async function setBrightness(brightness: number) {
    settings.value.brightness = brightness;
    await persist();
  }

  function cleanup() {
    revokeActiveObjectUrl();
  }

  return {
    settings,
    bingWallpaper,
    loading,
    localMediaList,
    currentLocalIndex,
    currentGradientCss,
    isVideoWallpaper,
    currentUrl,
    init,
    reload,
    fetchBingWallpaper,
    setDefaultIndex,
    setGradientIndex,
    setUrl,
    addLocalFiles,
    removeLocalMedia,
    selectLocalMedia,
    selectBingWallpaper,
    downloadBingWallpaper,
    setBlur,
    setBlurAmount,
    setBrightness,
    cleanup,
  };
});
