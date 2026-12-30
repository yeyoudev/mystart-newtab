<script setup lang="ts">
import { ref, computed } from "vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "vue-i18n";
import { useSettingsStore } from "@/stores/settings";
import { useAppsStore } from "@/stores/apps";
import { useNotesStore } from "@/stores/notes";
import { useSearchStore } from "@/stores/search";
import { useWallpaperStore } from "@/stores/wallpaper";
import { resetAllLocalData } from "@/utils/storage";
import { showToast } from "@/utils/toast";
import type { AccentColor, LocaleCode, TabSwitchBehavior, ThemeMode } from "@/types";
import SettingsDialog from "./SettingsDialog.vue";

const { t } = useI18n();
const emit = defineEmits<{ (e: "close"): void }>();

const settingsStore = useSettingsStore();
const appsStore = useAppsStore();
const notesStore = useNotesStore();
const searchStore = useSearchStore();
const wallpaperStore = useWallpaperStore();

const searchQuery = ref("");
const showResetShortcutsConfirm = ref(false);
const showResetAllConfirm = ref(false);

const accentColorOptions: { value: AccentColor; color: string }[] = [
  { value: "green", color: "#4ade80" },
  { value: "cyan", color: "#60d4f8" },
  { value: "purple", color: "#a78bfa" },
  { value: "red", color: "#f87171" },
  { value: "blue", color: "#3578F7" },
];

const languageOptions: { value: LocaleCode; label: string }[] = [
  { value: "zh-CN", label: "简体中文" },
  { value: "zh-TW", label: "繁體中文" },
  { value: "en", label: "English" },
];

const darkModeOptions = computed<{ value: ThemeMode; label: string }[]>(() => [
  { value: "system", label: t("generalSettings.darkModeSystem") },
  { value: "dark", label: t("generalSettings.darkModeOn") },
  { value: "light", label: t("generalSettings.darkModeOff") },
]);

const tabSwitchOptions = computed<{ value: TabSwitchBehavior; label: string }[]>(() => [
  { value: "searchEngine", label: t("generalSettings.tabSwitchEngine") },
  { value: "searchSuggestion", label: t("generalSettings.tabSwitchSuggestion") },
  { value: "recentEngine", label: t("generalSettings.tabSwitchRecent") },
  { value: "nextControl", label: t("generalSettings.tabSwitchControl") },
]);

const fontWeightOptions = computed(() => [
  { value: "normal", label: t("generalSettings.fontNormal") },
  { value: "medium", label: t("generalSettings.fontMedium") },
  { value: "semibold", label: t("generalSettings.fontSemibold") },
  { value: "bold", label: t("generalSettings.fontBold") },
]);

const resolutionOptions = computed(() => [
  { value: "1080p", label: t("generalSettings.resolution1080p") },
  { value: "original", label: t("generalSettings.resolutionOriginal") },
]);

interface RowSpec {
  id: string;
  sectionKey: string;
  label: string;
  description?: string;
  kind: "accent" | "darkMode" | "toggle" | "language" | "tabSwitch" | "fontWeight" | "fontSize" | "resolution" | "username" | "footerText" | "resetShortcuts" | "resetAll";
}

const rows = computed<RowSpec[]>(() => [
  // Color
  { id: "accentColor", sectionKey: "color", label: t("generalSettings.accentColor"), kind: "accent" },
  { id: "theme", sectionKey: "color", label: t("generalSettings.darkMode"), kind: "darkMode" },
  { id: "wallpaperVignette", sectionKey: "color", label: t("generalSettings.wallpaperVignette"), kind: "toggle" },
  // General
  { id: "language", sectionKey: "general", label: t("generalSettings.language"), kind: "language" },
  { id: "showPoetry", sectionKey: "general", label: t("generalSettings.poetry"), description: t("generalSettings.poetryDesc"), kind: "toggle" },
  { id: "showWeather", sectionKey: "general", label: t("generalSettings.showWeather"), description: t("generalSettings.showWeatherDesc"), kind: "toggle" },
  { id: "showFullNote", sectionKey: "general", label: t("generalSettings.showFullNote"), kind: "toggle" },
  { id: "showFooter", sectionKey: "general", label: t("generalSettings.showFooter"), description: t("generalSettings.showFooterDesc"), kind: "toggle" },
  { id: "footerText", sectionKey: "general", label: t("generalSettings.showFooter"), kind: "footerText" },
  { id: "resetAll", sectionKey: "general", label: t("generalSettings.resetAll"), description: t("generalSettings.resetAllDesc"), kind: "resetAll" },
  // Time
  { id: "use24Hour", sectionKey: "time", label: t("generalSettings.use24Hour"), kind: "toggle" },
  { id: "showSeconds", sectionKey: "time", label: t("generalSettings.showSeconds"), kind: "toggle" },
  { id: "blinkSeparator", sectionKey: "time", label: t("generalSettings.blinkSeparator"), kind: "toggle" },
  { id: "timeFontSize", sectionKey: "time", label: t("generalSettings.timeFontSize"), kind: "fontSize" },
  { id: "timeFontWeight", sectionKey: "time", label: t("generalSettings.timeFontWeight"), kind: "fontWeight" },
  // Startup
  { id: "autoFocusSearch", sectionKey: "initialization", label: t("generalSettings.autoFocusSearch"), kind: "toggle" },
  { id: "autoShowAppGrid", sectionKey: "initialization", label: t("generalSettings.autoShowAppGrid"), kind: "toggle" },
  { id: "showGreeting", sectionKey: "initialization", label: t("generalSettings.showGreeting"), kind: "toggle" },
  { id: "username", sectionKey: "initialization", label: t("generalSettings.username"), kind: "username" },
  // Effects
  { id: "smoothMode", sectionKey: "performance", label: t("generalSettings.smoothMode"), description: t("generalSettings.smoothModeDesc"), kind: "toggle" },
  { id: "reduceMotion", sectionKey: "performance", label: t("generalSettings.reduceMotion"), description: t("generalSettings.reduceMotionDesc"), kind: "toggle" },
  { id: "searchBoxAnimation", sectionKey: "performance", label: t("generalSettings.searchBoxAnimation"), kind: "toggle" },
  { id: "overlayBlur", sectionKey: "performance", label: t("generalSettings.overlayBlur"), description: t("generalSettings.overlayBlurDesc"), kind: "toggle" },
  { id: "shortcutBlur", sectionKey: "performance", label: t("generalSettings.shortcutBlur"), description: t("generalSettings.shortcutBlurDesc"), kind: "toggle" },
  { id: "wallpaperResolution", sectionKey: "performance", label: t("generalSettings.wallpaperResolution"), kind: "resolution" },
  { id: "winterEffect", sectionKey: "performance", label: t("generalSettings.winterEffect"), description: t("generalSettings.winterEffectDesc"), kind: "toggle" },
  // Search
  { id: "autoClearSearchBar", sectionKey: "searchSection", label: t("generalSettings.autoClearSearchBar"), kind: "toggle" },
  { id: "searchHistory", sectionKey: "searchSection", label: t("generalSettings.searchHistory"), kind: "toggle" },
  { id: "searchSuggestions", sectionKey: "searchSection", label: t("generalSettings.searchSuggestions"), kind: "toggle" },
  { id: "tabSwitchBehavior", sectionKey: "searchSection", label: t("generalSettings.tabSwitchBehavior"), kind: "tabSwitch" },
  // Navigation
  { id: "showShortcutDock", sectionKey: "navigation", label: t("generalSettings.showShortcutDock"), kind: "toggle" },
  { id: "openInNewTab", sectionKey: "navigation", label: t("generalSettings.openInNewTab"), kind: "toggle" },
  { id: "showMoreShortcutsPerRow", sectionKey: "navigation", label: t("generalSettings.showMoreShortcuts"), description: t("generalSettings.showMoreShortcutsDesc"), kind: "toggle" },
  { id: "showGridPagination", sectionKey: "navigation", label: t("generalSettings.showGridPagination"), kind: "toggle" },
  { id: "resetShortcuts", sectionKey: "navigation", label: t("generalSettings.resetShortcuts"), description: t("generalSettings.resetShortcutsDesc"), kind: "resetShortcuts" },
]);

const SECTION_ORDER = ["color", "general", "time", "initialization", "performance", "searchSection", "navigation"];

const filteredSections = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const visibleRows = rows.value.filter(row => {
    if (row.id === "footerText" && !settingsStore.settings.showFooter) return false;
    if (row.id === "username" && !settingsStore.settings.showGreeting) return false;
    if (!q) return true;
    const sectionTitle = t(`generalSettings.${row.sectionKey}`).toLowerCase();
    return (
      row.label.toLowerCase().includes(q) ||
      sectionTitle.includes(q) ||
      (row.description?.toLowerCase().includes(q) ?? false)
    );
  });

  return SECTION_ORDER.map(key => ({
    key,
    title: t(`generalSettings.${key}`),
    items: visibleRows.filter(r => r.sectionKey === key),
  })).filter(s => s.items.length > 0);
});

function toggleBool(id: string) {
  const key = id as keyof typeof settingsStore.settings;
  const val = settingsStore.settings[key];
  if (typeof val === "boolean") {
    settingsStore.updateSettings({ [key]: !val }, true);
  }
}

function getBool(id: string): boolean {
  return Boolean(settingsStore.settings[id as keyof typeof settingsStore.settings]);
}

async function handleResetShortcuts() {
  await appsStore.resetToDefault();
  showResetShortcutsConfirm.value = false;
  showToast(t("generalSettings.resetDone"), "success");
}

async function handleResetAll() {
  await resetAllLocalData();
  await Promise.all([
    settingsStore.init(),
    appsStore.init(),
    notesStore.reload(),
    searchStore.reload(),
    wallpaperStore.reload(),
  ]);
  showResetAllConfirm.value = false;
  showToast(t("generalSettings.resetDone"), "success");
}
</script>

<template>
  <SettingsDialog
    v-model:search-query="searchQuery"
    :title="t('generalSettings.title')"
    :show-large-title="true"
    :show-search="true"
    @close="emit('close')"
  >
    <div class="space-y-5">
      <section v-for="section in filteredSections" :key="section.key">
        <h3 class="section-title">{{ section.title }}</h3>
        <div class="space-y-2">
          <div v-for="row in section.items" :key="row.id" class="setting-item">
            <div class="setting-item-label">
              <div class="label-text">{{ row.label }}</div>
              <p v-if="row.description" class="label-description">{{ row.description }}</p>
            </div>

            <!-- Accent color dots -->
            <div v-if="row.kind === 'accent'" class="flex items-center gap-2 shrink-0">
              <button
                v-for="opt in accentColorOptions"
                :key="opt.value"
                type="button"
                class="w-6 h-6 rounded-full flex items-center justify-center transition-transform"
                :class="{ 'scale-110 ring-2 ring-offset-1 ring-gray-400': settingsStore.settings.accentColor === opt.value }"
                :style="{ backgroundColor: opt.color }"
                @click="settingsStore.updateSettings({ accentColor: opt.value }, true)"
              >
                <Icon v-if="settingsStore.settings.accentColor === opt.value" icon="ri:check-line" class="w-3.5 h-3.5 text-white" />
              </button>
            </div>

            <!-- Toggle -->
            <button
              v-else-if="row.kind === 'toggle'"
              type="button"
              class="toggle-switch shrink-0"
              :class="{ 'toggle-on': getBool(row.id) }"
              @click="toggleBool(row.id)"
            >
              <span class="toggle-knob" />
            </button>

            <!-- Selects -->
            <select
              v-else-if="row.kind === 'darkMode'"
              :value="settingsStore.settings.theme"
              class="setting-select"
              @change="e => settingsStore.setTheme((e.target as HTMLSelectElement).value as ThemeMode)"
            >
              <option v-for="opt in darkModeOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>

            <select
              v-else-if="row.kind === 'language'"
              :value="settingsStore.settings.language"
              class="setting-select"
              @change="e => settingsStore.updateSettings({ language: (e.target as HTMLSelectElement).value as LocaleCode }, true)"
            >
              <option v-for="opt in languageOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>

            <select
              v-else-if="row.kind === 'tabSwitch'"
              :value="settingsStore.settings.tabSwitchBehavior"
              class="setting-select max-w-[200px]"
              @change="e => settingsStore.updateSettings({ tabSwitchBehavior: (e.target as HTMLSelectElement).value as TabSwitchBehavior }, true)"
            >
              <option v-for="opt in tabSwitchOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>

            <select
              v-else-if="row.kind === 'fontWeight'"
              :value="settingsStore.settings.timeFontWeight"
              class="setting-select"
              @change="e => settingsStore.updateSettings({ timeFontWeight: (e.target as HTMLSelectElement).value as 'normal' | 'medium' | 'semibold' | 'bold' }, true)"
            >
              <option v-for="opt in fontWeightOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>

            <select
              v-else-if="row.kind === 'resolution'"
              :value="settingsStore.settings.wallpaperResolution"
              class="setting-select"
              @change="e => { settingsStore.updateSettings({ wallpaperResolution: (e.target as HTMLSelectElement).value as '1080p' | 'original' }, true); wallpaperStore.fetchBingWallpaper(true); }"
            >
              <option v-for="opt in resolutionOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>

            <!-- Font Size Slider -->
            <div v-else-if="row.kind === 'fontSize'" class="flex items-center gap-2 shrink-0 w-40">
              <input
                type="range"
                min="28"
                max="110"
                :value="settingsStore.settings.timeFontSize"
                class="flex-1"
                @input="e => settingsStore.updateSettings({ timeFontSize: Number((e.target as HTMLInputElement).value) })"
              />
              <span class="text-xs text-muted w-9 text-right">{{ settingsStore.settings.timeFontSize }}px</span>
            </div>

            <!-- Text Inputs -->
            <input
              v-else-if="row.kind === 'username'"
              type="text"
              class="setting-text-input"
              :value="settingsStore.settings.username"
              :placeholder="t('generalSettings.usernamePlaceholder')"
              @input="e => settingsStore.updateSettings({ username: (e.target as HTMLInputElement).value })"
            />

            <input
              v-else-if="row.kind === 'footerText'"
              type="text"
              class="setting-text-input"
              :value="settingsStore.settings.footerText"
              :placeholder="t('generalSettings.footerTextPlaceholder')"
              @input="e => settingsStore.updateSettings({ footerText: (e.target as HTMLInputElement).value })"
            />

            <!-- Reset buttons -->
            <button
              v-else-if="row.kind === 'resetShortcuts'"
              type="button"
              class="reset-btn"
              @click="showResetShortcutsConfirm = true"
            >
              {{ t("common.reset") }}
            </button>

            <button
              v-else-if="row.kind === 'resetAll'"
              type="button"
              class="reset-btn reset-btn-danger"
              @click="showResetAllConfirm = true"
            >
              {{ t("common.reset") }}
            </button>
          </div>
        </div>
      </section>
    </div>

    <!-- Confirm reset shortcuts -->
    <Teleport to="body">
      <div v-if="showResetShortcutsConfirm" class="confirm-overlay" @click.self="showResetShortcutsConfirm = false">
        <div class="confirm-box" @click.stop>
          <h3 class="text-base font-semibold text-primary mb-2">{{ t("generalSettings.resetShortcutsTitle") }}</h3>
          <p class="text-sm text-secondary mb-4">{{ t("generalSettings.resetShortcutsConfirm") }}</p>
          <div class="flex justify-end gap-2">
            <button type="button" class="px-4 py-1.5 text-sm text-secondary" @click="showResetShortcutsConfirm = false">
              {{ t("common.cancel") }}
            </button>
            <button type="button" class="px-4 py-1.5 text-sm text-white rounded-lg bg-red-500" @click="handleResetShortcuts">
              {{ t("common.reset") }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Confirm reset all -->
    <Teleport to="body">
      <div v-if="showResetAllConfirm" class="confirm-overlay" @click.self="showResetAllConfirm = false">
        <div class="confirm-box" @click.stop>
          <h3 class="text-base font-semibold text-primary mb-2">{{ t("generalSettings.resetAllTitle") }}</h3>
          <p class="text-sm text-secondary mb-4">{{ t("generalSettings.resetAllConfirm") }}</p>
          <div class="flex justify-end gap-2">
            <button type="button" class="px-4 py-1.5 text-sm text-secondary" @click="showResetAllConfirm = false">
              {{ t("common.cancel") }}
            </button>
            <button type="button" class="px-4 py-1.5 text-sm text-white rounded-lg bg-red-500" @click="handleResetAll">
              {{ t("common.reset") }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </SettingsDialog>
</template>

<style scoped>
@import "./settings-form.css";

.setting-select {
  padding: 6px 10px;
  font-size: 13px;
  border-radius: 9px;
  border: 1px solid rgb(var(--color-border) / 0.6);
  background: rgb(var(--color-bg));
  color: rgb(var(--color-text));
  flex-shrink: 0;
}

.setting-text-input {
  width: 180px;
  padding: 6px 10px;
  font-size: 13px;
  border-radius: 9px;
  border: 1px solid rgb(var(--color-border) / 0.6);
  background: rgb(var(--color-bg));
  color: rgb(var(--color-text));
}

.reset-btn {
  padding: 6px 14px;
  font-size: 13px;
  border-radius: 9px;
  background: rgb(var(--color-border) / 0.3);
  color: rgb(var(--color-text));
  white-space: nowrap;
}
.reset-btn:hover { background: rgb(var(--color-border) / 0.5); }
.reset-btn-danger { color: rgb(239 68 68); background: rgb(239 68 68 / 0.12); }
.reset-btn-danger:hover { background: rgb(239 68 68 / 0.22); }

.confirm-overlay {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(0, 0, 0, 0.5);
}
.confirm-box {
  width: 100%;
  max-width: 380px;
  padding: 20px;
  border-radius: 16px;
  background: rgb(var(--dropdown-bg));
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.25);
}
</style>
