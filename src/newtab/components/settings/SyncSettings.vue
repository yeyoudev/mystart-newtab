<script setup lang="ts">
import { ref, onMounted } from "vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "vue-i18n";
import { useSettingsStore } from "@/stores/settings";
import { useAppsStore } from "@/stores/apps";
import { useNotesStore } from "@/stores/notes";
import { useSearchStore } from "@/stores/search";
import { useWallpaperStore } from "@/stores/wallpaper";
import {
  buildBackupPayload,
  hasSyncData,
  isExtensionEnv,
  migrateLocalToSync,
  restoreBackupPayload,
  validateAndParseBackup,
} from "@/utils/storage";
import { BRAND } from "@/config/brand";
import { showToast } from "@/utils/toast";
import SettingsDialog from "./SettingsDialog.vue";

const { t } = useI18n();
const emit = defineEmits<{ (e: "close"): void }>();

const settingsStore = useSettingsStore();
const appsStore = useAppsStore();
const notesStore = useNotesStore();
const searchStore = useSearchStore();
const wallpaperStore = useWallpaperStore();

const enableSync = ref(false);
const isSyncing = ref(false);
const syncStatus = ref("");
const syncError = ref("");
const importInput = ref<HTMLInputElement | null>(null);
const inExtension = isExtensionEnv();

onMounted(() => {
  enableSync.value = settingsStore.settings.enableSync;
});

async function handleToggleSync() {
  syncError.value = "";
  const nextState = !enableSync.value;

  if (!inExtension) {
    showToast(t("syncSettings.limitRecommend"), "info");
    return;
  }

  if (nextState) {
    isSyncing.value = true;
    syncStatus.value = t("syncSettings.checkingData");
    try {
      const exists = await hasSyncData();
      if (!exists) {
        syncStatus.value = t("syncSettings.migratingData");
        await migrateLocalToSync();
      }
      syncStatus.value = t("syncSettings.enablingSync");
      await settingsStore.updateSettings({ enableSync: true }, true);
      enableSync.value = true;
      await Promise.all([appsStore.init(), notesStore.reload(), searchStore.reload(), wallpaperStore.reload()]);
      showToast(t("syncSettings.syncEnabled"), "success");
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      syncError.value = t("syncSettings.syncError", { reason });
      showToast(syncError.value, "error", 4500);
      enableSync.value = false;
    } finally {
      isSyncing.value = false;
      syncStatus.value = "";
    }
  } else {
    enableSync.value = false;
    await settingsStore.updateSettings({ enableSync: false }, true);
    showToast(t("syncSettings.syncDisabled"), "info");
  }
}

async function handleExportBackup() {
  const payload = await buildBackupPayload();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${BRAND.id}-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(t("syncSettings.exportSuccess"), "success");
}

async function handleImportChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const payload = validateAndParseBackup(text);
    await restoreBackupPayload(payload);
    await Promise.all([
      settingsStore.init(),
      appsStore.init(),
      notesStore.reload(),
      searchStore.reload(),
      wallpaperStore.reload(),
    ]);
    showToast(t("syncSettings.importSuccess"), "success");
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    showToast(t("syncSettings.importError", { reason }), "error", 4500);
  } finally {
    input.value = "";
  }
}
</script>

<template>
  <SettingsDialog :title="t('syncSettings.title')" :show-large-title="true" @close="emit('close')">
    <div class="space-y-6">
      <!-- Local JSON Backup -->
      <div class="p-4 rounded-xl border border-color space-y-3 backup-card">
        <div>
          <h3 class="text-sm font-semibold text-primary">{{ t("syncSettings.backupTitle") }}</h3>
          <p class="text-xs text-muted mt-1">{{ t("syncSettings.backupDesc") }}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="backup-btn primary-btn" @click="handleExportBackup">
            <Icon icon="ri:download-cloud-line" class="w-4 h-4" />
            <span>{{ t("syncSettings.exportBtn") }}</span>
          </button>
          <button type="button" class="backup-btn" @click="importInput?.click()">
            <Icon icon="ri:upload-cloud-line" class="w-4 h-4" />
            <span>{{ t("syncSettings.importBtn") }}</span>
          </button>
        </div>
        <input ref="importInput" type="file" accept="application/json,.json" class="hidden" @change="handleImportChange" />
      </div>

      <!-- Browser Sync Toggle -->
      <div class="setting-item">
        <div class="setting-item-label">
          <div class="font-medium label-text">{{ t("syncSettings.enable") }}</div>
          <div class="label-description">{{ t("syncSettings.enableDesc") }}</div>
        </div>
        <button
          type="button"
          class="toggle-switch"
          :class="{ 'toggle-on': enableSync }"
          :disabled="isSyncing"
          @click="handleToggleSync"
        >
          <span class="toggle-knob" />
        </button>
      </div>

      <div v-if="isSyncing" class="info-box info-box-accent">
        <div class="flex items-center gap-3">
          <Icon icon="ri:loader-4-line" class="w-5 h-5 animate-spin text-accent" />
          <span class="text-sm text-accent">{{ syncStatus || t("syncSettings.syncing") }}</span>
        </div>
      </div>

      <div v-if="syncError" class="p-3 rounded-xl text-xs bg-red-500/10 text-red-500 border border-red-500/30">
        {{ syncError }}
      </div>

      <div class="p-4 space-y-2 border rounded-xl border-color">
        <h3 class="text-sm font-medium text-primary">{{ t("syncSettings.limits") }}</h3>
        <ul class="space-y-1 text-xs list-disc list-inside text-secondary">
          <li>{{ t("syncSettings.limitStorage") }}</li>
          <li>{{ t("syncSettings.limitMedia") }}</li>
          <li>{{ t("syncSettings.limitRecommend") }}</li>
        </ul>
      </div>
    </div>
  </SettingsDialog>
</template>

<style scoped>
@import "./settings-form.css";

.backup-card { background: rgb(var(--dialog-item-bg)); }
.backup-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 500;
  border-radius: 10px;
  background: rgb(var(--color-border) / 0.25);
  color: rgb(var(--color-text));
}
.backup-btn:hover { background: rgb(var(--color-border) / 0.4); }
.primary-btn { background: rgb(var(--color-accent)); color: #fff; }
.primary-btn:hover { background: rgb(var(--color-accent-hover)); }
</style>
