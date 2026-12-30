import { defineStore } from "pinia";
import { ref } from "vue";
import type { Settings, ThemeMode } from "@/types";
import { DEFAULT_SETTINGS, getSettings, saveSettings } from "@/utils/storage";
import { setLocale, type LocaleType } from "@/locales";

export const useSettingsStore = defineStore("settings", () => {
  const settings = ref<Settings>({ ...DEFAULT_SETTINGS });
  const currentTheme = ref<"light" | "dark">("light");
  let mediaListenerAttached = false;

  // Serialize writes in order so rapid slider/toggle edits are never dropped.
  let pendingPatch: Partial<Settings> = {};
  let flushTimer: ReturnType<typeof setTimeout> | null = null;
  let writeChain: Promise<void> = Promise.resolve();

  async function init() {
    settings.value = await getSettings();
    applyTheme();
    applyLanguage();
    watchSystemTheme();
  }

  function applyLanguage() {
    setLocale(settings.value.language as LocaleType);
  }

  function watchSystemTheme() {
    if (mediaListenerAttached) return;
    mediaListenerAttached = true;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    mediaQuery.addEventListener("change", () => {
      if (settings.value.theme === "system") {
        applyTheme();
      }
    });
  }

  function applyTheme() {
    const theme = settings.value.theme;
    const isDark =
      theme === "system" ? window.matchMedia("(prefers-color-scheme: dark)").matches : theme === "dark";

    currentTheme.value = isDark ? "dark" : "light";
    document.documentElement.classList.toggle("dark", isDark);
  }

  function enqueueFlush() {
    const snapshot = { ...pendingPatch };
    pendingPatch = {};
    writeChain = writeChain
      .then(async () => {
        await saveSettings(snapshot);
      })
      .catch(err => {
        console.error("Failed to save settings:", err);
      });
    return writeChain;
  }

  async function updateSettings(newSettings: Partial<Settings>, immediate = false) {
    // Apply immediately to reactive state so UI stays crisp
    settings.value = { ...settings.value, ...newSettings };
    pendingPatch = { ...pendingPatch, ...newSettings };

    if ("theme" in newSettings) applyTheme();
    if ("language" in newSettings) applyLanguage();

    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }

    if (immediate) {
      await enqueueFlush();
      return;
    }

    await new Promise<void>(resolve => {
      flushTimer = setTimeout(() => {
        flushTimer = null;
        enqueueFlush().finally(resolve);
      }, 60);
    });
  }

  async function setTheme(theme: ThemeMode) {
    await updateSettings({ theme }, true);
  }

  async function toggleTheme() {
    const nextTheme: ThemeMode = currentTheme.value === "dark" ? "light" : "dark";
    await setTheme(nextTheme);
  }

  async function resetSettings() {
    settings.value = { ...DEFAULT_SETTINGS };
    pendingPatch = {};
    applyTheme();
    applyLanguage();
    await saveSettings({ ...DEFAULT_SETTINGS });
  }

  return {
    settings,
    currentTheme,
    init,
    updateSettings,
    setTheme,
    toggleTheme,
    resetSettings,
  };
});
