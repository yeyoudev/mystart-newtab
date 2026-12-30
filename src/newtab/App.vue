<script setup lang="ts">
import { onMounted, onUnmounted, ref, computed, watch, nextTick } from "vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "vue-i18n";
import { useSettingsStore } from "@/stores/settings";
import { useAppsStore } from "@/stores/apps";
import { useWallpaperStore, LOCAL_DEFAULT_WALLPAPER } from "@/stores/wallpaper";
import { useNotesStore } from "@/stores/notes";
import { useSearchStore } from "@/stores/search";
import { showToast } from "@/utils/toast";
import TimeDisplay from "./components/TimeDisplay.vue";
import SearchBox from "./components/SearchBox.vue";
import DockBar from "./components/DockBar.vue";
import AppGrid from "./components/AppGrid.vue";
import SettingsMenu from "./components/SettingsMenu.vue";
import PoetryDisplay from "./components/PoetryDisplay.vue";
import GreetingToast from "./components/GreetingToast.vue";
import SnowEffect from "./components/SnowEffect.vue";
import WeatherWidget from "./components/WeatherWidget.vue";
import ToastContainer from "./components/ToastContainer.vue";
import NotesDialog from "./components/NotesDialog.vue";
import PinnedNotes from "./components/PinnedNotes.vue";
import WeatherDialog from "./components/WeatherDialog.vue";
import WallpaperSettings from "./components/settings/WallpaperSettings.vue";

const { t } = useI18n();
const settingsStore = useSettingsStore();
const appsStore = useAppsStore();
const wallpaperStore = useWallpaperStore();
const notesStore = useNotesStore();
const searchStore = useSearchStore();

const showAppGrid = ref(false);
const isSearchFocused = ref(false);
const showNotesDialog = ref(false);
const showWeatherDialog = ref(false);
const showWallpaperDialog = ref(false);
const isInitialLoad = ref(true);
const wallpaperReady = ref(false);
const mediaError = ref(false);
const isDragOver = ref(false);
let dragCounter = 0;

function handleSearchFocusChange(focused: boolean) {
  isSearchFocused.value = focused;
}

const isGradient = computed(() => wallpaperStore.settings.type === "gradient");

const effectiveWallpaperUrl = computed(() => {
  if (mediaError.value) return LOCAL_DEFAULT_WALLPAPER;
  return wallpaperStore.currentUrl || LOCAL_DEFAULT_WALLPAPER;
});

function onMediaLoad() {
  mediaError.value = false;
  requestAnimationFrame(() => {
    wallpaperReady.value = true;
  });
}

function onMediaError() {
  if (mediaError.value) {
    wallpaperReady.value = true;
    return;
  }
  mediaError.value = true;
  wallpaperReady.value = true;
}

watch(
  () => [wallpaperStore.currentUrl, wallpaperStore.settings.type, wallpaperStore.currentGradientCss],
  () => {
    mediaError.value = false;
    wallpaperReady.value = wallpaperStore.settings.type === "gradient";
  }
);

const showWallpaperLoading = computed(() => {
  if (isInitialLoad.value || isGradient.value) return false;
  return (wallpaperStore.loading || !wallpaperReady.value) && !mediaError.value;
});

const wallpaperStyle = computed(() => {
  const shouldApplyBlur = showAppGrid.value && wallpaperStore.settings.blur && settingsStore.settings.overlayBlur;
  const baseBlur = shouldApplyBlur ? wallpaperStore.settings.blurAmount || 16 : 0;
  const scale = showAppGrid.value || isSearchFocused.value ? 1.06 : 1;
  const brightness = Math.max(20, Math.min(130, wallpaperStore.settings.brightness || 100));
  return {
    filter: `blur(${baseBlur}px) brightness(${brightness}%)`,
    transform: `translate(-50%, -50%) scale(${scale})`,
  };
});

// ---- Global drag & drop wallpaper upload ----

function hasMediaFiles(event: DragEvent): boolean {
  const types = event.dataTransfer?.types;
  return Boolean(types && Array.from(types).includes("Files"));
}

function handleDragEnter(event: DragEvent) {
  if (!hasMediaFiles(event)) return;
  event.preventDefault();
  dragCounter++;
  isDragOver.value = true;
}

function handleDragOver(event: DragEvent) {
  if (!hasMediaFiles(event)) return;
  event.preventDefault();
}

function handleDragLeave(event: DragEvent) {
  if (!hasMediaFiles(event)) return;
  event.preventDefault();
  dragCounter = Math.max(0, dragCounter - 1);
  if (dragCounter === 0) isDragOver.value = false;
}

async function handleDrop(event: DragEvent) {
  if (!hasMediaFiles(event)) return;
  event.preventDefault();
  dragCounter = 0;
  isDragOver.value = false;

  const files = Array.from(event.dataTransfer?.files || []);
  const count = await wallpaperStore.addLocalFiles(files);
  if (count > 0) {
    showToast(t("wallpaperSettings.dropSaved", { count }), "success");
  }
}

onMounted(async () => {
  await settingsStore.init();

  const AUTO_GRID_FLAG = "mystart_auto_grid_executed";
  if (!sessionStorage.getItem(AUTO_GRID_FLAG) && settingsStore.settings.autoShowAppGrid) {
    showAppGrid.value = true;
    sessionStorage.setItem(AUTO_GRID_FLAG, "true");
  }

  await Promise.all([appsStore.init(), wallpaperStore.init(), notesStore.init(), searchStore.init()]);
  if (isGradient.value) wallpaperReady.value = true;

  await nextTick();
  isInitialLoad.value = false;
});

onUnmounted(() => {
  wallpaperStore.cleanup();
});

function openNotesDialog(noteId?: string) {
  if (noteId) notesStore.selectNote(noteId);
  showNotesDialog.value = true;
}

function toggleAppGrid() {
  showAppGrid.value = !showAppGrid.value;
}

function handleContextMenu(e: MouseEvent) {
  const target = e.target as HTMLElement;
  if (target.closest("button, a, input, textarea, [data-no-context]")) return;
  e.preventDefault();
  toggleAppGrid();
}

function handleTimeClick(e: MouseEvent) {
  e.stopPropagation();
  toggleAppGrid();
}

function handleAppGridClick(e: MouseEvent) {
  const target = e.target as HTMLElement;
  if (target.closest("[data-dock-bar]")) return;
  if (!showAppGrid.value) return;
  if (target.closest("[data-settings-menu], .app-icon-card, [data-time-display], [data-no-context]")) return;
  showAppGrid.value = false;
}
</script>

<template>
  <div
    class="relative w-full h-full overflow-hidden"
    :class="[
      `accent-${settingsStore.settings.accentColor}`,
      {
        'smooth-mode': settingsStore.settings.smoothMode,
        'reduce-motion': settingsStore.settings.reduceMotion,
      },
    ]"
    @contextmenu="handleContextMenu"
    @dragenter="handleDragEnter"
    @dragover="handleDragOver"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
  >
    <div class="wallpaper-placeholder" />

    <!-- Wallpaper layer -->
    <div
      v-if="isGradient"
      class="wallpaper-gradient"
      :style="{
        background: wallpaperStore.currentGradientCss || undefined,
        filter:
          showAppGrid && wallpaperStore.settings.blur && settingsStore.settings.overlayBlur
            ? `brightness(${wallpaperStore.settings.brightness || 100}%)`
            : `brightness(${wallpaperStore.settings.brightness || 100}%)`,
      }"
    />
    <div v-else class="wallpaper-container" :class="{ 'wallpaper-visible': wallpaperReady }">
      <video
        v-if="wallpaperStore.isVideoWallpaper && !mediaError"
        :src="effectiveWallpaperUrl"
        class="wallpaper-video wallpaper-transition"
        :style="wallpaperStyle"
        autoplay
        loop
        muted
        playsinline
        @loadeddata="onMediaLoad"
        @error="onMediaError"
      />
      <img
        v-else
        :src="effectiveWallpaperUrl"
        alt="wallpaper"
        class="wallpaper-img wallpaper-transition"
        :style="wallpaperStyle"
        @load="onMediaLoad"
        @error="onMediaError"
      />
    </div>

    <!-- Loading indicator -->
    <Transition name="loading-fade">
      <div v-if="showWallpaperLoading" class="wallpaper-loading">
        <div class="loading-spinner" />
        <span class="loading-text">
          {{ wallpaperStore.isVideoWallpaper ? t("wallpaperLoading.video") : t("wallpaperLoading.static") }}
        </span>
      </div>
    </Transition>

    <!-- Overlay / vignette -->
    <div
      class="gradient-overlay"
      :class="{
        'overlay-blur': showAppGrid && settingsStore.settings.overlayBlur,
        'vignette-effect': settingsStore.settings.wallpaperVignette,
      }"
    />

    <!-- Winter snow particles -->
    <SnowEffect />

    <!-- Main content -->
    <div class="relative z-10 flex flex-col items-center w-full h-full" @click="handleAppGridClick">
      <div class="main-content">
        <div class="time-wrapper" data-time-display>
          <TimeDisplay @click="handleTimeClick" />
        </div>

        <div class="switch-container">
          <Transition :name="isInitialLoad ? '' : 'view-switch'">
            <div v-if="!showAppGrid" key="search-view" class="view-panel search-panel">
              <div class="search-wrapper">
                <SearchBox
                  @focus-change="handleSearchFocusChange"
                  @open-notes="openNotesDialog()"
                  @open-wallpaper="showWallpaperDialog = true"
                />
              </div>
              <Transition name="poetry-fade">
                <PoetryDisplay
                  v-if="isSearchFocused && settingsStore.settings.showPoetry"
                  class="poetry-bottom"
                  :class="{ 'poetry-no-dock': !settingsStore.settings.showShortcutDock }"
                  @mousedown.prevent
                />
              </Transition>
            </div>
          </Transition>

          <Transition :name="isInitialLoad ? '' : 'grid-fade'">
            <div v-if="showAppGrid" key="grid-view" class="view-panel grid-panel">
              <AppGrid
                @open-notes="openNotesDialog()"
                @open-wallpaper="showWallpaperDialog = true"
              />
            </div>
          </Transition>
        </div>
      </div>

      <!-- Top-right controls in app grid mode -->
      <Transition :name="isInitialLoad ? '' : 'settings-slide'">
        <div v-if="showAppGrid" class="settings-container" data-settings-menu>
          <WeatherWidget @open="showWeatherDialog = true" />
          <SettingsMenu />
        </div>
      </Transition>

      <!-- Bottom dock -->
      <Transition name="dock-slide">
        <DockBar
          v-if="settingsStore.settings.showShortcutDock"
          :show-grid="showAppGrid"
          @toggle-grid="toggleAppGrid"
          @open-notes="openNotesDialog()"
          @open-wallpaper="showWallpaperDialog = true"
        />
      </Transition>

      <!-- Custom footer text -->
      <div
        v-if="settingsStore.settings.showFooter && settingsStore.settings.footerText.trim() && !showAppGrid"
        class="custom-footer"
        :class="{ 'footer-above-dock': settingsStore.settings.showShortcutDock }"
      >
        {{ settingsStore.settings.footerText }}
      </div>

      <!-- Pinned notes -->
      <PinnedNotes @open-notes="openNotesDialog" />
    </div>

    <!-- Global drag-and-drop overlay -->
    <Transition name="fade">
      <div v-if="isDragOver" class="drop-overlay">
        <Icon icon="ri:image-add-line" class="w-12 h-12 mb-3" />
        <p class="text-lg font-medium">{{ t("wallpaperSettings.dropHint") }}</p>
      </div>
    </Transition>

    <GreetingToast v-if="settingsStore.settings.showGreeting" />
    <NotesDialog v-if="showNotesDialog" @close="showNotesDialog = false" />
    <WeatherDialog v-if="showWeatherDialog" @close="showWeatherDialog = false" />
    <WallpaperSettings v-if="showWallpaperDialog" @close="showWallpaperDialog = false" />
    <ToastContainer />
  </div>
</template>

<style scoped>
.wallpaper-placeholder {
  position: absolute;
  inset: 0;
  z-index: 0;
  background: #1a1a1a;
}

.wallpaper-gradient {
  position: absolute;
  inset: 0;
  z-index: 0;
  transition: filter 0.3s ease;
}

.wallpaper-container {
  position: absolute;
  inset: 0;
  z-index: 0;
  opacity: 0;
  transform: scale(1.04);
  transition: opacity 0.45s ease, transform 0.45s ease;
}

.wallpaper-container.wallpaper-visible {
  opacity: 1;
  transform: scale(1);
}

.wallpaper-img,
.wallpaper-video {
  position: absolute;
  top: 50%;
  left: 50%;
  min-width: 100%;
  min-height: 100%;
  width: auto;
  height: auto;
  object-fit: cover;
}

.wallpaper-transition {
  transition: filter 0.25s ease, transform 0.25s ease;
}

.wallpaper-loading {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 20px 28px;
  background: rgba(0, 0, 0, 0.68);
  backdrop-filter: blur(16px);
  border-radius: 16px;
}

.loading-spinner {
  width: 32px;
  height: 32px;
  border: 3px solid rgba(255, 255, 255, 0.2);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.loading-text {
  color: #fff;
  font-size: 13px;
}

.gradient-overlay {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}

.gradient-overlay.vignette-effect {
  background-image: radial-gradient(#0000, #00000078), radial-gradient(#0000 35%, #00000048 165%);
}

.gradient-overlay.overlay-blur {
  backdrop-filter: blur(10px) saturate(1.15);
  -webkit-backdrop-filter: blur(10px) saturate(1.15);
}

.main-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  padding: 96px 16px 96px;
  box-sizing: border-box;
}

.time-wrapper {
  flex-shrink: 0;
  margin-bottom: 24px;
  z-index: 20;
}

.search-wrapper {
  width: 100%;
  max-width: 560px;
  flex-shrink: 0;
}

.switch-container {
  position: relative;
  width: 100%;
  max-width: 880px;
  flex: 1;
  min-height: 0;
}

.view-panel {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.search-panel {
  justify-content: flex-start;
  padding-top: 8px;
}

.poetry-bottom {
  margin-top: auto;
  margin-bottom: 92px;
  width: 100%;
  max-width: 600px;
}

.poetry-no-dock {
  margin-bottom: 36px !important;
}

.grid-panel {
  overflow-y: auto;
  overflow-x: hidden;
  scrollbar-width: none;
}

.grid-panel::-webkit-scrollbar {
  display: none;
}

.settings-container {
  position: absolute;
  z-index: 30;
  top: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.custom-footer {
  position: absolute;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 15;
  font-size: 11.5px;
  color: rgba(255, 255, 255, 0.72);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
  max-width: 85vw;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.footer-above-dock {
  bottom: 84px;
}

.drop-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #fff;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  pointer-events: none;
}

.view-switch-leave-active,
.grid-fade-enter-active,
.grid-fade-leave-active,
.settings-slide-enter-active,
.settings-slide-leave-active,
.poetry-fade-enter-active,
.poetry-fade-leave-active,
.dock-slide-enter-active,
.dock-slide-leave-active,
.fade-enter-active,
.fade-leave-active,
.loading-fade-enter-active,
.loading-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.view-switch-leave-to,
.grid-fade-enter-from,
.grid-fade-leave-to,
.settings-slide-enter-from,
.settings-slide-leave-to,
.poetry-fade-enter-from,
.poetry-fade-leave-to,
.fade-enter-from,
.fade-leave-to,
.loading-fade-enter-from,
.loading-fade-leave-to {
  opacity: 0;
}

.dock-slide-enter-from,
.dock-slide-leave-to {
  opacity: 0;
  transform: translateY(18px);
}

.smooth-mode .wallpaper-transition,
.smooth-mode .gradient-overlay,
.smooth-mode .wallpaper-container {
  transition: none !important;
  animation: none !important;
}

.smooth-mode .gradient-overlay {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

.reduce-motion *,
.reduce-motion *::before,
.reduce-motion *::after {
  animation-duration: 0.01ms !important;
  animation-iteration-count: 1 !important;
  transition-duration: 0.01ms !important;
}
</style>
