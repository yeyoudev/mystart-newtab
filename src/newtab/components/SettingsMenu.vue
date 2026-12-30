<script setup lang="ts">
import { ref, computed } from "vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "vue-i18n";
import { BRAND } from "@/config/brand";
import { openSafeUrl } from "@/utils/url";
import GeneralSettings from "./settings/GeneralSettings.vue";
import SearchSettings from "./settings/SearchSettings.vue";
import WallpaperSettings from "./settings/WallpaperSettings.vue";
import SyncSettings from "./settings/SyncSettings.vue";
import AboutDialog from "./settings/AboutDialog.vue";

const { t } = useI18n();
const showMenu = ref(false);
const currentDialog = ref<string | null>(null);

interface MenuItem {
  id: string;
  labelKey: string;
  icon: string;
  external?: string;
  divider?: boolean;
}

const menuItemsConfig: MenuItem[] = [
  { id: "general", labelKey: "settingsMenu.general", icon: "ri:settings-3-line" },
  { id: "search", labelKey: "settingsMenu.search", icon: "ri:search-line" },
  { id: "wallpaper", labelKey: "settingsMenu.wallpaper", icon: "ri:image-line" },
  { id: "sync", labelKey: "settingsMenu.sync", icon: "ri:cloud-line" },
  { id: "divider1", labelKey: "", icon: "", divider: true },
  { id: "help", labelKey: "settingsMenu.helpFeedback", icon: "ri:question-line", external: BRAND.feedbackUrl },
  { id: "about", labelKey: "settingsMenu.about", icon: "ri:information-line" },
];

const menuItems = computed(() =>
  menuItemsConfig.map(item => ({
    ...item,
    label: item.labelKey ? t(item.labelKey) : "",
  }))
);

function handleMenuClick(item: { id: string; external?: string; divider?: boolean }) {
  if (item.divider) return;
  if (item.external) {
    openSafeUrl(item.external, true);
  } else {
    currentDialog.value = item.id;
  }
  showMenu.value = false;
}
</script>

<template>
  <div class="relative" data-no-context>
    <button
      type="button"
      :class="['flex items-center justify-center transition-all duration-300 rounded-full w-9 h-9 settings-button backdrop-blur-md', { active: showMenu }]"
      @click="showMenu = !showMenu"
    >
      <Icon icon="ri:settings-3-line" :class="['settings-icon w-[22px] h-[22px]', { active: showMenu }]" />
    </button>

    <Transition name="menu-expand">
      <div v-if="showMenu" class="absolute right-0 z-50 mt-2 settings-menu w-48 top-full" @mouseleave="showMenu = false">
        <div class="px-2 py-2">
          <template v-for="item in menuItems" :key="item.id">
            <div v-if="item.divider" class="h-px mx-2 my-2 divider-bg" />
            <button
              v-else
              type="button"
              class="flex items-center w-full gap-3 px-3 py-2 text-left settings-item text-secondary"
              @click="handleMenuClick(item)"
            >
              <Icon :icon="item.icon" class="w-[18px] h-[18px] text-muted" />
              <span class="text-[14px]">{{ item.label }}</span>
            </button>
          </template>
        </div>
      </div>
    </Transition>

    <GeneralSettings v-if="currentDialog === 'general'" @close="currentDialog = null" />
    <SearchSettings v-if="currentDialog === 'search'" @close="currentDialog = null" />
    <WallpaperSettings v-if="currentDialog === 'wallpaper'" @close="currentDialog = null" />
    <SyncSettings v-if="currentDialog === 'sync'" @close="currentDialog = null" />
    <AboutDialog v-if="currentDialog === 'about'" @close="currentDialog = null" />
  </div>
</template>

<style scoped>
.text-muted { color: rgb(var(--color-text-muted)); }
.text-secondary { color: rgb(var(--color-text-secondary)); }
.divider-bg { background-color: rgb(var(--color-border) / 0.5); }
.settings-button { background: rgba(255, 255, 255, 0.14); transition: background 0.25s ease; }
.settings-button:hover, .settings-button.active { background: rgba(255, 255, 255, 0.24); }
.settings-icon { color: rgba(255, 255, 255, 0.85); transition: transform 0.25s ease; }
.settings-button:hover .settings-icon, .settings-icon.active { transform: rotate(90deg); }
.settings-menu { transform-origin: calc(100% - 18px) 0; }
.menu-expand-enter-active, .menu-expand-leave-active { transition: opacity 0.18s ease, transform 0.2s ease; }
.menu-expand-enter-from, .menu-expand-leave-to { opacity: 0; transform: scale(0.9); }
</style>
