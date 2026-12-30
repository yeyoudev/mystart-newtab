<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "vue-i18n";
import type { AppItem } from "@/types";
import { deriveTitleFromUrl, getFaviconUrl, normalizeHttpUrl } from "@/utils/url";
import { showToast } from "@/utils/toast";

const { t } = useI18n();

const props = defineProps<{
  app: AppItem;
  isNew: boolean;
  folders: AppItem[];
  initialFolderId?: string | null;
}>();

const emit = defineEmits<{
  (e: "save", app: AppItem, folderId: string | null): void;
  (e: "close"): void;
}>();

const form = ref<AppItem>({ ...props.app });
const iconMode = ref<"iconify" | "favicon" | "url" | "text">("iconify");
const selectedFolderId = ref<string>(props.initialFolderId || "");
const faviconError = ref(false);

const isBuiltin = computed(() => Boolean(form.value.isBuiltinAction));

watch(
  () => props.app,
  newApp => {
    form.value = { ...newApp };
    iconMode.value = newApp.iconType;
    faviconError.value = false;
  },
  { immediate: true }
);

const previewFavicon = computed(() => getFaviconUrl(form.value.url));

const commonIcons = [
  "ri:home-line",
  "ri:search-line",
  "ri:settings-3-line",
  "ri:global-line",
  "ri:bookmark-line",
  "ri:star-line",
  "ri:heart-line",
  "ri:code-line",
  "ri:terminal-line",
  "ri:github-fill",
  "ri:mail-line",
  "ri:message-line",
  "ri:image-line",
  "ri:video-line",
  "ri:music-line",
  "ri:calendar-line",
  "ri:shopping-cart-line",
  "ri:cloud-line",
  "ri:book-open-line",
  "ri:file-text-line",
  "ri:gamepad-line",
  "ri:translate-2",
  "ri:sparkling-line",
  "ri:bilibili-line",
  "ri:youtube-line",
  "ri:twitter-x-line",
  "ri:zhihu-line",
  "ri:discord-fill",
  "ri:telegram-fill",
  "ri:netease-cloud-music-line",
];

const commonColors = [
  "#24292e",
  "#4285f4",
  "#10a37f",
  "#06b6d4",
  "#6366f1",
  "#a855f7",
  "#ec4899",
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#22c55e",
];

const bgColors = ["#ffffff", "#f3f4f6", "#1f2937", "#0f172a", "#eff6ff", "#ecfdf5", "#fef3c7", "#fce7f3"];

function handleSubmit() {
  let finalUrl = form.value.url.trim();
  if (!isBuiltin.value) {
    const normalized = normalizeHttpUrl(finalUrl);
    if (!normalized) {
      showToast(t("editApp.invalidUrl"), "error");
      return;
    }
    finalUrl = normalized;
  }

  const finalName = form.value.name.trim() || deriveTitleFromUrl(finalUrl);
  let iconType: AppItem["iconType"] = "iconify";
  let iconValue = form.value.icon.trim() || "ri:link";

  if (iconMode.value === "favicon") {
    const fav = getFaviconUrl(finalUrl);
    if (fav) {
      iconType = "url";
      iconValue = fav;
    } else {
      iconType = "text";
      iconValue = finalName.charAt(0).toUpperCase();
    }
  } else if (iconMode.value === "url") {
    iconType = "url";
  } else if (iconMode.value === "text") {
    iconType = "text";
    iconValue = finalName.charAt(0).toUpperCase();
  }

  emit(
    "save",
    {
      ...form.value,
      name: finalName,
      url: finalUrl,
      iconType,
      icon: iconValue,
      isInDock: selectedFolderId.value ? false : form.value.isInDock,
    },
    selectedFolderId.value || null
  );
}
</script>

<template>
  <div class="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" data-no-context @click.self="emit('close')">
    <div class="w-full max-w-md max-h-[90vh] overflow-y-auto p-6 shadow-2xl dialog-bg rounded-2xl animate-scale-in" @click.stop>
      <h2 class="mb-4 text-lg font-semibold text-primary">
        {{ isNew ? t("editApp.addApp") : t("editApp.editApp") }}
      </h2>

      <form class="space-y-4" @submit.prevent="handleSubmit">
        <!-- URL -->
        <div>
          <label class="block mb-1 text-xs font-medium text-secondary">{{ t("editApp.url") }}</label>
          <input
            v-model="form.url"
            type="text"
            :disabled="isBuiltin"
            class="w-full px-3 py-2 text-sm border rounded-lg input-bg border-color text-primary disabled:opacity-60"
            :placeholder="t('editApp.urlPlaceholder')"
            required
          />
        </div>

        <!-- Name -->
        <div>
          <label class="block mb-1 text-xs font-medium text-secondary">{{ t("editApp.name") }}</label>
          <input
            v-model="form.name"
            type="text"
            class="w-full px-3 py-2 text-sm border rounded-lg input-bg border-color text-primary"
            :placeholder="t('editApp.namePlaceholder')"
          />
        </div>

        <!-- Folder selector -->
        <div v-if="folders.length > 0 && isNew">
          <label class="block mb-1 text-xs font-medium text-secondary">{{ t("editApp.folder") }}</label>
          <select v-model="selectedFolderId" class="w-full px-3 py-2 text-sm border rounded-lg input-bg border-color text-primary">
            <option value="">{{ t("editApp.noFolder") }}</option>
            <option v-for="folder in folders" :key="folder.id" :value="folder.id">
              {{ folder.name }}
            </option>
          </select>
        </div>

        <!-- Icon type tabs -->
        <div>
          <label class="block mb-1.5 text-xs font-medium text-secondary">{{ t("editApp.iconType") }}</label>
          <div class="grid grid-cols-4 gap-1.5 mb-2">
            <button
              v-for="mode in (['iconify', 'favicon', 'url', 'text'] as const)"
              :key="mode"
              type="button"
              class="px-2 py-1.5 text-xs rounded-lg border transition-colors"
              :class="iconMode === mode ? 'mode-active' : 'border-color text-secondary'"
              @click="iconMode = mode; faviconError = false"
            >
              {{
                mode === "iconify"
                  ? t("editApp.iconTypeIconify")
                  : mode === "favicon"
                  ? t("editApp.iconTypeFavicon")
                  : mode === "url"
                  ? t("editApp.iconTypeUrl")
                  : t("editApp.iconTypeText")
              }}
            </button>
          </div>

          <div class="flex items-center gap-3 mb-2">
            <div
              class="flex items-center justify-center w-12 h-12 rounded-xl border border-color shrink-0"
              :style="{ backgroundColor: form.backgroundColor || '#ffffff' }"
            >
              <Icon
                v-if="iconMode === 'iconify'"
                :icon="form.icon || 'ri:link'"
                class="w-6 h-6"
                :style="{ color: form.iconColor || '#333333' }"
              />
              <img
                v-else-if="iconMode === 'favicon' && previewFavicon && !faviconError"
                :src="previewFavicon"
                alt="favicon"
                class="w-6 h-6 object-contain"
                @error="faviconError = true"
              />
              <img
                v-else-if="iconMode === 'url' && form.icon"
                :src="form.icon"
                alt="icon"
                class="w-6 h-6 object-contain"
              />
              <span v-else class="text-lg font-bold" :style="{ color: form.iconColor || '#333333' }">
                {{ (form.name || deriveTitleFromUrl(form.url) || "?").charAt(0).toUpperCase() }}
              </span>
            </div>

            <input
              v-if="iconMode === 'iconify' || iconMode === 'url'"
              v-model="form.icon"
              type="text"
              class="flex-1 px-3 py-2 text-sm border rounded-lg input-bg border-color text-primary"
              :placeholder="iconMode === 'iconify' ? 'ri:home-line' : 'https://example.com/icon.png'"
            />
          </div>

          <div v-if="iconMode === 'iconify'" class="icon-grid">
            <button
              v-for="ic in commonIcons"
              :key="ic"
              type="button"
              class="icon-btn"
              :class="{ 'icon-btn-selected': form.icon === ic }"
              @click="form.icon = ic"
            >
              <Icon :icon="ic" class="w-4 h-4 text-secondary" />
            </button>
          </div>
        </div>

        <!-- Colors -->
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block mb-1 text-xs font-medium text-secondary">{{ t("editApp.iconColor") }}</label>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="color in commonColors"
                :key="color"
                type="button"
                class="w-5 h-5 rounded-full border-2"
                :class="form.iconColor === color ? 'border-primary scale-110' : 'border-transparent'"
                :style="{ backgroundColor: color }"
                @click="form.iconColor = color"
              />
            </div>
          </div>
          <div>
            <label class="block mb-1 text-xs font-medium text-secondary">{{ t("editApp.backgroundColor") }}</label>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="bg in bgColors"
                :key="bg"
                type="button"
                class="w-5 h-5 rounded-full border-2"
                :class="form.backgroundColor === bg ? 'border-primary scale-110' : 'border-color'"
                :style="{ backgroundColor: bg }"
                @click="form.backgroundColor = bg"
              />
            </div>
          </div>
        </div>

        <!-- Add to dock -->
        <div v-if="!selectedFolderId" class="flex items-center gap-2 pt-1">
          <input id="isInDock" v-model="form.isInDock" type="checkbox" class="w-4 h-4 rounded" />
          <label for="isInDock" class="text-sm text-secondary">{{ t("editApp.addToDock") }}</label>
        </div>

        <!-- Actions -->
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="px-4 py-2 text-sm text-secondary hover:text-primary" @click="emit('close')">
            {{ t("common.cancel") }}
          </button>
          <button type="submit" class="px-5 py-2 text-sm text-white rounded-lg btn-accent">
            {{ t("common.save") }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.dialog-bg {
  background: rgb(var(--dropdown-bg));
}
.text-primary {
  color: rgb(var(--color-text));
}
.text-secondary {
  color: rgb(var(--color-text-secondary));
}
.input-bg {
  background: rgb(var(--color-bg));
}
.border-color {
  border-color: rgb(var(--color-border));
}
.border-primary {
  border-color: rgb(var(--color-text));
}
.mode-active {
  border-color: rgb(var(--color-accent));
  background: rgb(var(--color-accent) / 0.12);
  color: rgb(var(--color-accent));
  font-weight: 500;
}
.btn-accent {
  background: rgb(var(--color-accent));
}
.btn-accent:hover {
  background: rgb(var(--color-accent-hover));
}
.icon-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(30px, 1fr));
  gap: 4px;
  max-height: 112px;
  overflow-y: auto;
  padding: 2px;
}
.icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
}
.icon-btn:hover {
  background: var(--hover-bg);
}
.icon-btn-selected {
  background: rgb(var(--color-accent) / 0.15);
  box-shadow: 0 0 0 1.5px rgb(var(--color-accent));
}
</style>
