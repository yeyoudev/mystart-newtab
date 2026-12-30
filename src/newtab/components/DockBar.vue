<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from "vue";
import { Icon } from "@iconify/vue";
import { VueDraggable } from "vue-draggable-plus";
import { useI18n } from "vue-i18n";
import { useAppsStore } from "@/stores/apps";
import { useSettingsStore } from "@/stores/settings";
import type { AppItem } from "@/types";
import { openSafeUrl } from "@/utils/url";
import ContextMenu, { type ContextMenuItem } from "./ContextMenu.vue";

const { t } = useI18n();

defineProps<{
  showGrid: boolean;
}>();

const emit = defineEmits<{
  (e: "toggle-grid"): void;
  (e: "open-notes"): void;
  (e: "open-wallpaper"): void;
}>();

const appsStore = useAppsStore();
const settingsStore = useSettingsStore();

const isMobile = ref(false);
const sortedDockApps = ref<AppItem[]>([]);
const contextMenu = ref<{ open: boolean; x: number; y: number; items: ContextMenuItem[] }>({
  open: false,
  x: 0,
  y: 0,
  items: [],
});

function checkIsMobile() {
  isMobile.value = ("ontouchstart" in window || navigator.maxTouchPoints > 0) && window.innerWidth < 768;
}

onMounted(() => {
  checkIsMobile();
  window.addEventListener("resize", checkIsMobile);
  window.addEventListener("orientationchange", checkIsMobile);
});

onUnmounted(() => {
  window.removeEventListener("resize", checkIsMobile);
  window.removeEventListener("orientationchange", checkIsMobile);
});

watch(
  () => appsStore.dockApps,
  newApps => {
    sortedDockApps.value = [...newApps];
  },
  { immediate: true, deep: true }
);

async function onDragEnd() {
  await appsStore.reorderDockApps(sortedDockApps.value);
}

function handleAppClick(url: string) {
  if (url === "#theme-toggle") {
    settingsStore.toggleTheme();
  } else if (url === "#notes") {
    emit("open-notes");
  } else if (url === "#wallpaper") {
    emit("open-wallpaper");
  } else {
    openSafeUrl(url, settingsStore.settings.openInNewTab);
  }
}

function openDockContextMenu(event: MouseEvent, app: AppItem) {
  event.preventDefault();
  event.stopPropagation();
  contextMenu.value = {
    open: true,
    x: event.clientX,
    y: event.clientY,
    items: [
      {
        id: "remove-dock",
        label: t("dock.removeFromDock"),
        icon: "ri:unpin-line",
        onClick: () => appsStore.removeFromDock(app.id),
      },
    ],
  };
}

function getAppCssVars(app: AppItem) {
  return app.iconColor ? { "--dock-icon-color": app.iconColor } : undefined;
}
</script>

<template>
  <div class="dock-container" data-dock-bar data-no-context>
    <div class="dock-bar glass-dock animate-slide-up-dock">
      <div class="dock-scrollable">
        <div class="dock-content">
          <button type="button" class="dock-icon dock-icon-wrapper" @click.stop="emit('toggle-grid')">
            <Icon icon="ri:apps-2-line" class="dock-icon-size" :class="showGrid ? 'text-accent' : 'text-muted'" />
            <span class="dock-tooltip">{{ t("dock.apps") }}</span>
          </button>

          <VueDraggable
            v-model="sortedDockApps"
            :animation="150"
            :disabled="isMobile"
            class="dock-draggable-contents"
            @end="onDragEnd"
          >
            <button
              v-for="app in sortedDockApps"
              :key="app.id"
              type="button"
              class="dock-icon dock-icon-wrapper"
              :style="getAppCssVars(app)"
              @click.stop="handleAppClick(app.url)"
              @contextmenu="openDockContextMenu($event, app)"
            >
              <Icon
                v-if="app.iconType === 'iconify'"
                :icon="app.icon"
                class="dock-icon-size"
                :class="app.iconColor ? 'dock-icon-custom-color' : 'dock-icon-default-color'"
              />
              <img
                v-else-if="app.iconType === 'url'"
                :src="app.icon"
                :alt="app.name"
                class="object-contain dock-icon-size"
              />
              <span
                v-else
                class="text-base font-semibold sm:text-lg"
                :class="app.iconColor ? 'dock-icon-custom-color' : 'dock-icon-default-color'"
              >
                {{ app.name.charAt(0) }}
              </span>
              <span class="dock-tooltip">{{ app.name }}</span>
            </button>
          </VueDraggable>
        </div>
      </div>
    </div>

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
.dock-container {
  position: absolute;
  bottom: calc(10px + env(safe-area-inset-bottom, 0px));
  left: 50%;
  transform: translateX(-50%);
  max-width: calc(100% - 16px);
  z-index: 20;
  overflow: visible;
  padding-top: 50px;
}

.dock-bar {
  position: relative;
  overflow: visible;
}

.dock-bar.glass-dock {
  background: transparent !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  border: none !important;
  box-shadow: none !important;
}

.dock-bar.glass-dock::before {
  content: "";
  position: absolute;
  top: 50px;
  left: 0;
  right: 0;
  bottom: 0;
  border-radius: 20px;
  background: var(--dock-bg);
  backdrop-filter: blur(28px);
  -webkit-backdrop-filter: blur(28px);
  border: 1px solid rgba(255, 255, 255, 0.22);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
  pointer-events: none;
  z-index: -1;
}

.dock-scrollable {
  overflow-x: auto;
  padding: 60px 14px 10px 14px;
  margin: -50px 0 0 0;
  scrollbar-width: none;
}

.dock-scrollable::-webkit-scrollbar {
  display: none;
}

.dock-content,
.dock-draggable-contents {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.dock-icon-wrapper {
  position: relative;
}

.dock-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  background: rgb(var(--dropdown-bg));
  border-radius: 13px;
  box-shadow: var(--shadow-sm);
  transition: transform 0.15s ease, box-shadow 0.15s ease;
  flex-shrink: 0;
}

@media (min-width: 640px) {
  .dock-icon {
    width: 50px;
    height: 50px;
    border-radius: 14px;
  }
}

.dock-icon:hover {
  transform: scale(1.08);
  box-shadow: var(--shadow-md);
}

.dock-icon-default-color {
  color: rgb(var(--color-text-secondary));
}

.dock-icon-custom-color {
  color: var(--dock-icon-color);
}

.dock-icon-size {
  width: 22px;
  height: 22px;
}

.text-accent {
  color: rgb(var(--color-dock-active));
}

.text-muted {
  color: rgb(var(--color-text-muted));
}

.dock-tooltip {
  position: absolute;
  bottom: calc(100% + 12px);
  left: 50%;
  transform: translateX(-50%) translateY(4px);
  padding: 5px 10px;
  background: rgba(255, 255, 255, 0.94);
  color: rgba(0, 0, 0, 0.88);
  font-size: 12px;
  white-space: nowrap;
  border-radius: 8px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.18s ease, transform 0.18s ease;
  z-index: 100;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.14);
}

.dock-icon-wrapper:hover .dock-tooltip {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
</style>
