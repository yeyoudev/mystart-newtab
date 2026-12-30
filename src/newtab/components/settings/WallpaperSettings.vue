<script setup lang="ts">
import { ref, computed } from "vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "vue-i18n";
import {
  useWallpaperStore,
  DEFAULT_STATIC_WALLPAPERS,
  GRADIENT_WALLPAPERS,
} from "@/stores/wallpaper";
import { showToast } from "@/utils/toast";
import SettingsDialog from "./SettingsDialog.vue";

const { t } = useI18n();
const emit = defineEmits<{ (e: "close"): void }>();
const wallpaperStore = useWallpaperStore();

const fileInput = ref<HTMLInputElement | null>(null);
const showUrlDialog = ref(false);
const urlInput = ref("");

const isBingSelected = computed(() => wallpaperStore.settings.type === "bing");

async function handleFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  if (files.length === 0) return;

  const count = await wallpaperStore.addLocalFiles(files);
  if (count > 0) {
    showToast(t("wallpaperSettings.dropSaved", { count }), "success");
  }
  input.value = "";
}

function openUrlDialog() {
  urlInput.value = wallpaperStore.settings.url || "";
  showUrlDialog.value = true;
}

async function applyUrl() {
  const ok = await wallpaperStore.setUrl(urlInput.value);
  if (!ok) {
    showToast(t("wallpaperSettings.invalidUrl"), "error");
    return;
  }
  showUrlDialog.value = false;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
</script>

<template>
  <SettingsDialog :title="t('wallpaperSettings.title')" :show-large-title="true" @close="emit('close')">
    <div class="space-y-6">
      <!-- Custom Upload / URL -->
      <section>
        <h3 class="section-label">{{ t("wallpaperSettings.custom") }}</h3>
        <div class="info-card">
          <p class="text-sm font-medium text-primary mb-1">{{ t("wallpaperSettings.customTitle") }}</p>
          <p class="text-xs text-muted mb-3">{{ t("wallpaperSettings.customDesc") }}</p>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="action-btn" @click="fileInput?.click()">
              <Icon icon="ri:folder-image-line" class="w-4 h-4" />
              <span>{{ t("wallpaperSettings.localImage") }}</span>
            </button>
            <button type="button" class="action-btn" @click="openUrlDialog">
              <Icon icon="ri:link" class="w-4 h-4" />
              <span>{{ t("wallpaperSettings.onlineImage") }}</span>
            </button>
          </div>

          <!-- Saved local media list (IndexedDB) -->
          <div v-if="wallpaperStore.localMediaList.length > 0" class="mt-4 space-y-1.5">
            <p class="text-xs font-medium text-secondary">{{ t("wallpaperSettings.localList") }}</p>
            <div
              v-for="(meta, idx) in wallpaperStore.localMediaList"
              :key="meta.id"
              class="local-row"
              :class="{ 'local-row-active': wallpaperStore.settings.type === 'local' && wallpaperStore.currentLocalIndex === idx }"
              @click="wallpaperStore.selectLocalMedia(idx)"
            >
              <Icon :icon="meta.isVideo ? 'ri:video-line' : 'ri:image-line'" class="w-4 h-4 text-accent shrink-0" />
              <span class="flex-1 text-xs truncate text-primary">{{ meta.name }}</span>
              <span class="text-[11px] text-muted shrink-0">{{ formatBytes(meta.size) }}</span>
              <button
                type="button"
                class="p-1 rounded hover:bg-red-500/15 text-muted hover:text-red-500"
                :title="t('common.delete')"
                @click.stop="wallpaperStore.removeLocalMedia(idx)"
              >
                <Icon icon="ri:delete-bin-line" class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Bing Daily Wallpaper -->
      <section>
        <h3 class="section-label">{{ t("wallpaperSettings.today") }}</h3>
        <div
          class="today-card"
          :class="{ 'card-selected': isBingSelected }"
          @click="wallpaperStore.selectBingWallpaper()"
        >
          <div class="today-thumb">
            <img
              v-if="wallpaperStore.bingWallpaper?.url"
              :src="wallpaperStore.bingWallpaper.url"
              alt="Bing Daily"
              class="w-full h-full object-cover"
            />
            <Icon v-else icon="ri:image-line" class="w-7 h-7 text-muted" />
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium text-primary truncate">
              {{ wallpaperStore.bingWallpaper?.title || t("wallpaperSettings.today") }}
            </p>
            <p class="text-xs text-muted line-clamp-2 mt-0.5">
              {{ wallpaperStore.bingWallpaper?.copyright || t("wallpaperSettings.imageSource") }}
            </p>
            <div class="flex items-center gap-2 mt-2" @click.stop>
              <button type="button" class="mini-btn" @click="wallpaperStore.fetchBingWallpaper(true)">
                <Icon icon="ri:refresh-line" class="w-3.5 h-3.5" :class="{ 'animate-spin': wallpaperStore.loading }" />
                <span>{{ t("weather.refresh") }}</span>
              </button>
              <button
                v-if="wallpaperStore.bingWallpaper?.url"
                type="button"
                class="mini-btn"
                @click="wallpaperStore.downloadBingWallpaper()"
              >
                <Icon icon="ri:download-line" class="w-3.5 h-3.5" />
                <span>{{ t("wallpaperSettings.downloadOriginal") }}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Offline Gradient Presets -->
      <section>
        <h3 class="section-label">{{ t("wallpaperSettings.gradients") }}</h3>
        <div class="grid grid-cols-4 gap-2.5">
          <button
            v-for="(g, idx) in GRADIENT_WALLPAPERS"
            :key="g.id"
            type="button"
            class="swatch-tile"
            :class="{ 'card-selected': wallpaperStore.settings.type === 'gradient' && wallpaperStore.settings.gradientIndex === idx }"
            :style="{ background: g.css }"
            :title="g.label"
            @click="wallpaperStore.setGradientIndex(idx)"
          >
            <span v-if="wallpaperStore.settings.type === 'gradient' && wallpaperStore.settings.gradientIndex === idx" class="check-badge">
              <Icon icon="ri:check-line" class="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      </section>

      <!-- Default Static Wallpaper -->
      <section>
        <h3 class="section-label">{{ t("wallpaperSettings.default") }}</h3>
        <div class="grid grid-cols-3 gap-2.5">
          <button
            v-for="(url, idx) in DEFAULT_STATIC_WALLPAPERS"
            :key="url"
            type="button"
            class="swatch-tile overflow-hidden"
            :class="{ 'card-selected': wallpaperStore.settings.type === 'default' && wallpaperStore.settings.defaultIndex === idx }"
            @click="wallpaperStore.setDefaultIndex(idx)"
          >
            <img :src="url" alt="Default" class="w-full h-full object-cover" />
            <span v-if="wallpaperStore.settings.type === 'default' && wallpaperStore.settings.defaultIndex === idx" class="check-badge">
              <Icon icon="ri:check-line" class="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      </section>

      <!-- Blur / Brightness Controls -->
      <section>
        <h3 class="section-label">{{ t("wallpaperSettings.effects") }}</h3>
        <div class="info-card space-y-4">
          <div class="flex items-center justify-between">
            <span class="text-sm text-secondary">{{ t("wallpaperSettings.blur") }}</span>
            <button
              type="button"
              class="toggle-switch"
              :class="{ 'toggle-on': wallpaperStore.settings.blur }"
              @click="wallpaperStore.setBlur(!wallpaperStore.settings.blur)"
            >
              <span class="toggle-knob" />
            </button>
          </div>
          <div v-if="wallpaperStore.settings.blur">
            <div class="flex justify-between text-xs text-muted mb-1">
              <span>{{ t("wallpaperSettings.blurAmount") }}</span>
              <span>{{ wallpaperStore.settings.blurAmount }}px</span>
            </div>
            <input
              type="range"
              min="0"
              max="40"
              :value="wallpaperStore.settings.blurAmount"
              class="w-full"
              @input="e => wallpaperStore.setBlurAmount(Number((e.target as HTMLInputElement).value))"
            />
          </div>
          <div>
            <div class="flex justify-between text-xs text-muted mb-1">
              <span>{{ t("wallpaperSettings.brightness") }}</span>
              <span>{{ wallpaperStore.settings.brightness }}%</span>
            </div>
            <input
              type="range"
              min="30"
              max="120"
              :value="wallpaperStore.settings.brightness"
              class="w-full"
              @input="e => wallpaperStore.setBrightness(Number((e.target as HTMLInputElement).value))"
            />
          </div>
        </div>
      </section>

      <input ref="fileInput" type="file" accept="image/*,video/*" multiple class="hidden" @change="handleFileChange" />

      <Teleport to="body">
        <div v-if="showUrlDialog" class="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" @click.self="showUrlDialog = false">
          <div class="w-full max-w-md p-5 rounded-2xl shadow-2xl url-modal" @click.stop>
            <h4 class="text-base font-semibold text-primary mb-3">{{ t("wallpaperSettings.onlineImageTitle") }}</h4>
            <input
              v-model="urlInput"
              type="url"
              placeholder="https://example.com/wallpaper.jpg"
              class="w-full px-3 py-2 text-sm rounded-lg url-input mb-4"
              @keyup.enter="applyUrl"
            />
            <div class="flex justify-end gap-2">
              <button type="button" class="px-4 py-1.5 text-sm text-secondary" @click="showUrlDialog = false">
                {{ t("common.cancel") }}
              </button>
              <button type="button" class="px-4 py-1.5 text-sm text-white rounded-lg btn-accent" @click="applyUrl">
                {{ t("common.confirm") }}
              </button>
            </div>
          </div>
        </div>
      </Teleport>
    </div>
  </SettingsDialog>
</template>

<style scoped>
@import "./settings-form.css";

.section-label { font-size: 13px; font-weight: 600; color: rgb(var(--color-text-muted)); margin-bottom: 10px; }
.info-card {
  padding: 14px;
  border-radius: 14px;
  background: rgb(var(--dialog-item-bg));
  border: 1px solid rgb(var(--color-border) / 0.25);
}
.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  font-size: 13px;
  border-radius: 9999px;
  color: rgb(var(--color-text));
  background: rgb(var(--color-border) / 0.25);
}
.action-btn:hover { background: rgb(var(--color-accent) / 0.16); color: rgb(var(--color-accent)); }
.local-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 10px;
  cursor: pointer;
  border: 1px solid transparent;
}
.local-row:hover { background: rgb(var(--color-border) / 0.18); }
.local-row-active { border-color: rgb(var(--color-accent)); background: rgb(var(--color-accent) / 0.08); }
.today-card {
  display: flex;
  gap: 14px;
  padding: 12px;
  border-radius: 14px;
  background: rgb(var(--dialog-item-bg));
  border: 2px solid transparent;
  cursor: pointer;
}
.today-thumb {
  width: 120px;
  height: 76px;
  border-radius: 10px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--color-border) / 0.25);
  flex-shrink: 0;
}
.swatch-tile {
  position: relative;
  aspect-ratio: 16 / 10;
  border-radius: 10px;
  border: 2px solid transparent;
  cursor: pointer;
}
.card-selected {
  border-color: rgb(var(--color-accent)) !important;
  box-shadow: 0 0 0 2px rgb(var(--color-accent) / 0.22);
}
.check-badge {
  position: absolute;
  right: 6px;
  bottom: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 9999px;
  color: #fff;
  background: rgb(var(--color-accent));
}
.mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  font-size: 12px;
  border-radius: 9999px;
  background: rgb(var(--color-border) / 0.25);
  color: rgb(var(--color-text-secondary));
}
.url-modal { background: rgb(var(--dropdown-bg)); }
.url-input { background: rgb(var(--color-bg)); border: 1px solid rgb(var(--color-border)); color: rgb(var(--color-text)); }
.btn-accent { background: rgb(var(--color-accent)); }
</style>
