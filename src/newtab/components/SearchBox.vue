<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "vue-i18n";
import { useSearchStore } from "@/stores/search";
import { useSettingsStore } from "@/stores/settings";
import { useAppsStore } from "@/stores/apps";
import type { AppItem } from "@/types";
import { evaluateMathExpression } from "@/utils/math";
import { looksLikeDomainOrUrl, openSafeUrl } from "@/utils/url";
import { showToast } from "@/utils/toast";
import ContextMenu, { type ContextMenuItem } from "./ContextMenu.vue";

const { t } = useI18n();

const emit = defineEmits<{
  (e: "focus-change", isFocused: boolean): void;
  (e: "open-notes"): void;
  (e: "open-wallpaper"): void;
}>();

const searchStore = useSearchStore();
const settingsStore = useSettingsStore();
const appsStore = useAppsStore();

const query = ref("");
const isFocused = ref(false);
const isHovered = ref(false);
const showEngineDropdown = ref(false);
const inputRef = ref<HTMLInputElement | null>(null);
const containerRef = ref<HTMLDivElement | null>(null);
const suggestions = ref<string[]>([]);
const activeIndex = ref(-1);

const contextMenu = ref<{ open: boolean; x: number; y: number; items: ContextMenuItem[] }>({
  open: false,
  x: 0,
  y: 0,
  items: [],
});

let suggestTimer: ReturnType<typeof setTimeout> | null = null;
let autoFocusTimer: ReturnType<typeof setTimeout> | null = null;
let blurTimer: ReturnType<typeof setTimeout> | null = null;
let requestSeq = 0;

interface CandidateItem {
  id: string;
  kind: "calc" | "visit" | "shortcut" | "translate" | "suggestion" | "history";
  label: string;
  icon: string;
  isQuickAction?: boolean;
  run: () => void | Promise<void>;
}

const showPlaceholder = computed(() => !query.value && !isFocused.value);

const currentEngineLabel = computed(() => {
  const e = searchStore.currentEngine;
  return e.isDefault ? t("search.engines.default") : e.name;
});

function launchShortcut(app: AppItem) {
  if (app.url === "#theme-toggle") {
    settingsStore.toggleTheme();
  } else if (app.url === "#notes") {
    emit("open-notes");
  } else if (app.url === "#wallpaper") {
    emit("open-wallpaper");
  } else {
    openSafeUrl(app.url, settingsStore.settings.openInNewTab);
  }
}

const quickActionCandidates = computed<CandidateItem[]>(() => {
  const trimmed = query.value.trim();
  if (!trimmed) return [];
  const items: CandidateItem[] = [];

  const math = evaluateMathExpression(trimmed);
  if (math) {
    items.push({
      id: "calc",
      kind: "calc",
      icon: "ri:calculator-line",
      label: t("search.calcAction", { expr: math.expression, result: math.formatted }),
      isQuickAction: true,
      run: async () => {
        try {
          await navigator.clipboard.writeText(math.formatted);
          showToast(t("common.copied"), "success");
        } catch {
          showToast(math.formatted, "info");
        }
      },
    });
  }

  const directUrl = looksLikeDomainOrUrl(trimmed);
  if (directUrl) {
    items.push({
      id: "visit",
      kind: "visit",
      icon: "ri:global-line",
      label: t("search.visitAction", { url: trimmed }),
      isQuickAction: true,
      run: () => {
        openSafeUrl(directUrl, settingsStore.settings.openInNewTab);
      },
    });
  }

  const lower = trimmed.toLowerCase();
  const matchedShortcuts = appsStore.flatShortcuts
    .filter(a => a.itemType !== "folder" && (a.name.toLowerCase().includes(lower) || a.url.toLowerCase().includes(lower)))
    .slice(0, 2);

  for (const app of matchedShortcuts) {
    items.push({
      id: `shortcut-${app.id}`,
      kind: "shortcut",
      icon: app.iconType === "iconify" ? app.icon : "ri:link",
      label: t("search.openShortcutAction", { name: app.name }),
      isQuickAction: true,
      run: () => launchShortcut(app),
    });
  }

  if (!math) {
    items.push({
      id: "translate",
      kind: "translate",
      icon: "ri:translate-2",
      label: t("search.translateAction", { query: trimmed }),
      isQuickAction: true,
      run: () => searchStore.translate(trimmed),
    });
  }

  return items;
});

const dropdownCandidates = computed<CandidateItem[]>(() => {
  const trimmed = query.value.trim();
  if (!trimmed) {
    if (!settingsStore.settings.searchHistory || searchStore.history.length === 0) return [];
    return searchStore.history.map(item => ({
      id: `hist-${item}`,
      kind: "history" as const,
      icon: "ri:history-line",
      label: item,
      run: () => executeSearch(item),
    }));
  }

  const items: CandidateItem[] = [...quickActionCandidates.value];
  const seen = new Set<string>([trimmed.toLowerCase()]);

  for (const s of suggestions.value) {
    if (seen.has(s.toLowerCase())) continue;
    seen.add(s.toLowerCase());
    items.push({
      id: `sug-${s}`,
      kind: "suggestion",
      icon: "ri:search-line",
      label: s,
      run: () => executeSearch(s),
    });
  }
  return items;
});

const showDropdownList = computed(
  () => isFocused.value && !showEngineDropdown.value && dropdownCandidates.value.length > 0
);

watch(query, value => {
  activeIndex.value = -1;
  if (suggestTimer) {
    clearTimeout(suggestTimer);
    suggestTimer = null;
  }
  const trimmed = value.trim();
  if (!trimmed || !settingsStore.settings.searchSuggestions) {
    suggestions.value = [];
    return;
  }
  const seq = ++requestSeq;
  suggestTimer = setTimeout(async () => {
    const res = await searchStore.fetchSuggestions(trimmed);
    if (seq === requestSeq) {
      suggestions.value = res;
    }
  }, 200);
});

async function executeSearch(searchQuery: string) {
  const trimmed = searchQuery.trim();
  if (!trimmed) return;
  await searchStore.search(trimmed);
  if (settingsStore.settings.autoClearSearchBar) {
    query.value = "";
    suggestions.value = [];
  }
  activeIndex.value = -1;
}

async function runCandidate(item: CandidateItem) {
  await item.run();
  if (item.kind !== "calc" && settingsStore.settings.autoClearSearchBar) {
    query.value = "";
    suggestions.value = [];
  }
  activeIndex.value = -1;
}

async function handleEnter(event: KeyboardEvent) {
  if (event.altKey && quickActionCandidates.value.length > 0) {
    event.preventDefault();
    await runCandidate(quickActionCandidates.value[0]);
    return;
  }

  if (activeIndex.value >= 0 && activeIndex.value < dropdownCandidates.value.length) {
    event.preventDefault();
    await runCandidate(dropdownCandidates.value[activeIndex.value]);
    return;
  }

  await executeSearch(query.value);
}

function handleArrowDown(event: KeyboardEvent) {
  if (!showDropdownList.value) return;
  event.preventDefault();
  activeIndex.value = (activeIndex.value + 1) % dropdownCandidates.value.length;
}

function handleArrowUp(event: KeyboardEvent) {
  if (!showDropdownList.value) return;
  event.preventDefault();
  activeIndex.value =
    activeIndex.value <= 0 ? dropdownCandidates.value.length - 1 : activeIndex.value - 1;
}

function selectEngine(engineId: string) {
  searchStore.setEngine(engineId);
  showEngineDropdown.value = false;
  inputRef.value?.focus();
}

function toggleEngineDropdown(event: MouseEvent) {
  event.stopPropagation();
  showEngineDropdown.value = !showEngineDropdown.value;
}

function handleFocus() {
  if (blurTimer) {
    clearTimeout(blurTimer);
    blurTimer = null;
  }
  isFocused.value = true;
  emit("focus-change", true);
}

function handleInputClick() {
  showEngineDropdown.value = false;
}

function handleEscape() {
  if (showEngineDropdown.value) {
    showEngineDropdown.value = false;
    return;
  }
  if (contextMenu.value.open) {
    contextMenu.value.open = false;
    return;
  }
  inputRef.value?.blur();
}

function handleBlur() {
  blurTimer = setTimeout(() => {
    isFocused.value = false;
    showEngineDropdown.value = false;
    activeIndex.value = -1;
    // Do NOT wipe typed query on blur — only clear on submit if autoClearSearchBar is enabled.
    emit("focus-change", false);
  }, 150);
}

function handleTabKey(event: KeyboardEvent) {
  const behavior = settingsStore.settings.tabSwitchBehavior;
  if (behavior === "nextControl") return;

  event.preventDefault();
  const engines = searchStore.engines;
  const currentIdx = engines.findIndex(e => e.id === searchStore.currentEngine.id);

  if (behavior === "searchEngine") {
    const nextIdx = event.shiftKey
      ? currentIdx > 0 ? currentIdx - 1 : engines.length - 1
      : currentIdx < engines.length - 1 ? currentIdx + 1 : 0;
    selectEngine(engines[nextIdx].id);
  } else if (behavior === "recentEngine") {
    const recentId = searchStore.lastUsedEngineId;
    if (recentId && recentId !== searchStore.currentEngine.id && engines.some(e => e.id === recentId)) {
      selectEngine(recentId);
    } else {
      const nextIdx = (currentIdx + 1) % engines.length;
      selectEngine(engines[nextIdx].id);
    }
  } else if (behavior === "searchSuggestion" && dropdownCandidates.value.length > 0) {
    const len = dropdownCandidates.value.length;
    activeIndex.value = event.shiftKey
      ? activeIndex.value <= 0 ? len - 1 : activeIndex.value - 1
      : (activeIndex.value + 1) % len;
    const item = dropdownCandidates.value[activeIndex.value];
    if (item && (item.kind === "suggestion" || item.kind === "history")) {
      query.value = item.label;
    }
  }
}

function handleGlobalKeydown(event: KeyboardEvent) {
  // Alt + 1..9 switches visible search engine immediately
  if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    const digit = Number(event.key);
    if (Number.isInteger(digit) && digit >= 1 && digit <= 9) {
      const target = searchStore.engines[digit - 1];
      if (target) {
        event.preventDefault();
        selectEngine(target.id);
      }
    }
  }
}

function handleInputContextMenu(event: MouseEvent) {
  event.preventDefault();
  event.stopPropagation();
  const input = inputRef.value;
  const selectedText = input
    ? input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0)
    : "";
  const directUrl = looksLikeDomainOrUrl(selectedText);

  const items: ContextMenuItem[] = [];
  if (directUrl) {
    items.push({
      id: "visit",
      label: t("search.visitAction", { url: selectedText }),
      icon: "ri:external-link-line",
      onClick: () => {
        openSafeUrl(directUrl, settingsStore.settings.openInNewTab);
      },
    });
  }
  items.push(
    {
      id: "cut",
      label: t("common.cut"),
      icon: "ri:scissors-line",
      disabled: !selectedText,
      onClick: async () => {
        if (!input || !selectedText) return;
        await navigator.clipboard.writeText(selectedText);
        const start = input.selectionStart ?? 0;
        const end = input.selectionEnd ?? 0;
        query.value = query.value.slice(0, start) + query.value.slice(end);
      },
    },
    {
      id: "copy",
      label: t("common.copy"),
      icon: "ri:file-copy-line",
      disabled: !selectedText,
      onClick: async () => {
        if (!selectedText) return;
        await navigator.clipboard.writeText(selectedText);
        showToast(t("common.copied"), "success");
      },
    },
    {
      id: "paste",
      label: t("common.paste"),
      icon: "ri:clipboard-line",
      onClick: async () => {
        try {
          const text = await navigator.clipboard.readText();
          if (!text) return;
          if (input) {
            const start = input.selectionStart ?? query.value.length;
            const end = input.selectionEnd ?? query.value.length;
            query.value = query.value.slice(0, start) + text + query.value.slice(end);
            input.focus();
          } else {
            query.value += text;
          }
        } catch {
          // Clipboard permission may be denied in some browsers
        }
      },
    }
  );

  contextMenu.value = { open: true, x: event.clientX, y: event.clientY, items };
}

function handleClickOutside(event: MouseEvent) {
  if (containerRef.value && !containerRef.value.contains(event.target as Node)) {
    const target = event.target as HTMLElement;
    if (target.closest("[data-poetry-area]")) return;
    isFocused.value = false;
    showEngineDropdown.value = false;
    activeIndex.value = -1;
    emit("focus-change", false);
  }
}

watch(
  () => settingsStore.settings.searchHistory,
  enabled => {
    if (!enabled) {
      searchStore.clearHistory();
    }
  }
);

onMounted(() => {
  searchStore.init();
  document.addEventListener("click", handleClickOutside);
  document.addEventListener("keydown", handleGlobalKeydown);

  const AUTO_FOCUS_FLAG = "mystart_auto_focus_executed";
  if (
    !sessionStorage.getItem(AUTO_FOCUS_FLAG) &&
    settingsStore.settings.autoFocusSearch &&
    !settingsStore.settings.autoShowAppGrid
  ) {
    autoFocusTimer = setTimeout(() => {
      inputRef.value?.focus();
      sessionStorage.setItem(AUTO_FOCUS_FLAG, "true");
    }, 350);
  }
});

onUnmounted(() => {
  document.removeEventListener("click", handleClickOutside);
  document.removeEventListener("keydown", handleGlobalKeydown);
  if (suggestTimer) clearTimeout(suggestTimer);
  if (autoFocusTimer) clearTimeout(autoFocusTimer);
  if (blurTimer) clearTimeout(blurTimer);
});
</script>

<template>
  <div ref="containerRef" class="search-box-container" data-no-context>
    <div
      class="search-box"
      :class="{
        'search-box-focused': isFocused,
        'search-box-hovered': isHovered && !isFocused,
        'search-box-shrink': settingsStore.settings.searchBoxAnimation,
      }"
      @mouseenter="isHovered = true"
      @mouseleave="isHovered = false"
    >
      <!-- Search engine switcher -->
      <Transition name="fade">
        <button
          v-if="isFocused"
          type="button"
          class="search-engine-btn"
          :title="currentEngineLabel"
          @mousedown.prevent
          @click="toggleEngineDropdown"
        >
          <Icon :icon="searchStore.currentEngine.icon" class="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
      </Transition>

      <input
        ref="inputRef"
        v-model="query"
        type="text"
        class="search-input"
        :placeholder="isFocused ? currentEngineLabel : ''"
        @focus="handleFocus"
        @click="handleInputClick"
        @blur="handleBlur"
        @keydown.enter="handleEnter"
        @keydown.tab="handleTabKey"
        @keydown.down="handleArrowDown"
        @keydown.up="handleArrowUp"
        @keydown.escape="handleEscape"
        @contextmenu="handleInputContextMenu"
      />

      <Transition name="placeholder-fade">
        <div v-if="showPlaceholder" class="search-placeholder" @click="inputRef?.focus()">
          {{ t("search.placeholder") }}
        </div>
      </Transition>

      <Transition name="fade">
        <button
          v-if="isFocused"
          type="button"
          class="search-btn"
          :title="t('common.search')"
          @mousedown.prevent
          @click="executeSearch(query)"
        >
          <Icon icon="ri:search-line" class="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
      </Transition>
    </div>

    <!-- Search engine dropdown with Alt+1..9 badges -->
    <Transition name="dropdown">
      <div v-if="showEngineDropdown" class="search-dropdown" @mousedown.prevent>
        <button
          v-for="(engine, idx) in searchStore.engines"
          :key="engine.id"
          type="button"
          class="dropdown-item"
          :class="{ 'dropdown-item-active': engine.id === searchStore.currentEngine.id }"
          @click="selectEngine(engine.id)"
        >
          <Icon :icon="engine.icon" class="flex-shrink-0 w-4 h-4 sm:w-5 sm:h-5" />
          <span class="truncate">{{ engine.isDefault ? t("search.engines.default") : engine.name }}</span>
          <span v-if="idx < 9" class="shortcut-badge">Alt+{{ idx + 1 }}</span>
          <Icon
            v-if="engine.id === searchStore.currentEngine.id"
            icon="ri:check-line"
            class="w-4 h-4 check-icon shrink-0"
          />
        </button>
      </div>
    </Transition>

    <!-- Combined quick actions + suggestions + history dropdown -->
    <Transition name="history-dropdown">
      <div v-if="showDropdownList" class="history-dropdown" @mousedown.prevent>
        <button
          v-for="(item, idx) in dropdownCandidates"
          :key="item.id"
          type="button"
          class="history-item"
          :class="{
            'history-item-active': idx === activeIndex,
            'history-item-action': item.isQuickAction,
          }"
          @mouseenter="activeIndex = idx"
          @click="runCandidate(item)"
        >
          <Icon :icon="item.icon" class="w-4 h-4 shrink-0 opacity-85" />
          <span class="history-text">{{ item.label }}</span>
          <span v-if="item.isQuickAction && idx === 0" class="alt-enter-hint">
            {{ t("search.altEnterHint") }}
          </span>
          <button
            v-if="item.kind === 'history'"
            type="button"
            class="remove-history-btn"
            :title="t('common.delete')"
            @click.stop="searchStore.removeHistoryItem(item.label)"
          >
            <Icon icon="ri:close-line" class="w-3.5 h-3.5" />
          </button>
        </button>
        <button
          v-if="!query.trim() && searchStore.history.length > 0"
          type="button"
          class="history-item clear-history-item"
          @click="searchStore.clearHistory()"
        >
          <Icon icon="ri:delete-bin-line" class="w-3.5 h-3.5 opacity-70" />
          <span class="history-text">{{ t("search.clearHistory") }}</span>
        </button>
      </div>
    </Transition>

    <ContextMenu
      v-if="contextMenu.open"
      :x="contextMenu.x"
      :y="contextMenu.y"
      :items="contextMenu.items"
      @close="contextMenu.open = false"
    />
  </div>
</template>

<style scoped>
.search-box-container {
  position: relative;
  width: 100%;
  max-width: 560px;
}

.search-box {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 44px;
  width: 100%;
  border-radius: 9999px;
  background-color: var(--search-bg-default);
  backdrop-filter: blur(12px) saturate(1.5);
  -webkit-backdrop-filter: blur(12px) saturate(1.5);
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  box-shadow: var(--search-shadow-hover) 0 0 12px;
}

.search-box-shrink {
  width: 230px;
  margin: 0 auto;
}

@media (max-width: 480px) {
  .search-box-shrink {
    width: 180px;
  }
}

.search-box-shrink.search-box-hovered,
.search-box-shrink.search-box-focused {
  width: 100%;
}

.search-box-hovered {
  background-color: var(--search-bg-hover);
  box-shadow: var(--search-shadow-default) 0 0 12px;
}

.search-box-focused {
  background-color: var(--search-bg-focus);
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.16);
}

.search-engine-btn,
.search-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  width: 48px;
  flex-shrink: 0;
  transition: opacity 0.15s ease;
}

.search-engine-btn {
  color: var(--search-engine-icon);
}

.search-btn {
  color: rgb(var(--color-accent));
}

.search-engine-btn:hover,
.search-btn:hover {
  opacity: 0.78;
}

.search-input {
  flex: 1;
  height: 100%;
  padding: 0 16px;
  background: transparent;
  border: none;
  outline: none;
  font-size: 14px;
  color: var(--search-text-default);
  text-align: center;
  width: 100%;
}

.search-box-hovered .search-input {
  color: var(--search-text-hover);
}

.search-box-focused .search-input {
  color: var(--search-text-focus);
  padding: 0 8px;
}

.search-placeholder {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  color: var(--search-text-default);
  font-size: 14px;
  pointer-events: none;
  user-select: none;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.15);
}

.search-box-hovered .search-placeholder {
  color: var(--search-placeholder-hover);
}

.search-dropdown {
  position: absolute;
  left: 0;
  top: 100%;
  z-index: 50;
  min-width: 220px;
  margin-top: 8px;
  padding: 6px;
  border-radius: 16px;
  background: var(--search-bg-focus);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.18);
}

.dropdown-item {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 10px;
  padding: 9px 12px;
  font-size: 13px;
  border-radius: 10px;
  color: var(--search-text-focus);
  transition: background-color 0.15s ease;
}

.dropdown-item:hover,
.dropdown-item-active {
  background-color: var(--search-history-item-hover);
}

.shortcut-badge {
  margin-left: auto;
  font-size: 11px;
  opacity: 0.45;
  font-variant-numeric: tabular-nums;
}

.check-icon {
  color: rgb(var(--color-accent));
}

.history-dropdown {
  position: absolute;
  left: 0;
  right: 0;
  top: 100%;
  z-index: 40;
  margin-top: 8px;
  border-radius: 16px;
  padding: 6px;
  background: rgba(25, 25, 25, 0.62);
  backdrop-filter: blur(24px) saturate(1.3);
  -webkit-backdrop-filter: blur(24px) saturate(1.3);
  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.22);
  max-height: 360px;
  overflow-y: auto;
}

.history-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 12px;
  font-size: 13.5px;
  text-align: left;
  color: rgba(255, 255, 255, 0.94);
  border-radius: 10px;
  transition: background-color 0.12s ease;
}

.history-item:hover,
.history-item-active {
  background-color: rgba(255, 255, 255, 0.16);
}

.history-item-action {
  color: #fff;
  font-weight: 500;
}

.history-text {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.alt-enter-hint {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.16);
  color: rgba(255, 255, 255, 0.85);
}

.remove-history-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 9999px;
  opacity: 0.5;
}

.remove-history-btn:hover {
  opacity: 1;
  background: rgba(255, 255, 255, 0.2);
}

.clear-history-item {
  margin-top: 2px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 0 0 10px 10px;
  color: rgba(255, 255, 255, 0.72);
  font-size: 12.5px;
}

.fade-enter-active,
.fade-leave-active,
.history-dropdown-enter-active,
.history-dropdown-leave-active {
  transition: opacity 0.16s ease;
}

.fade-enter-from,
.fade-leave-to,
.history-dropdown-enter-from,
.history-dropdown-leave-to {
  opacity: 0;
}

.dropdown-enter-active {
  transition: all 0.18s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.dropdown-leave-active {
  transition: all 0.12s ease-in;
}

.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: scale(0.95) translateY(-6px);
}

.placeholder-fade-enter-active,
.placeholder-fade-leave-active {
  transition: opacity 0.2s ease;
}

.placeholder-fade-enter-from,
.placeholder-fade-leave-to {
  opacity: 0;
}
</style>
