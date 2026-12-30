<script setup lang="ts">
import { ref, watch } from "vue";
import { Icon } from "@iconify/vue";
import { VueDraggable } from "vue-draggable-plus";
import { useI18n } from "vue-i18n";
import { useSearchStore } from "@/stores/search";
import { isSafeHttpUrl } from "@/utils/url";
import { showToast } from "@/utils/toast";
import SettingsDialog from "./SettingsDialog.vue";
import type { SearchEngine } from "@/types";

const { t } = useI18n();
const emit = defineEmits<{ (e: "close"): void }>();
const searchStore = useSearchStore();

const draggableEngines = ref<SearchEngine[]>([]);
const showCustomEngineDialog = ref(false);
const editingEngine = ref<SearchEngine | null>(null);
const customEngineName = ref("");
const customEngineUrl = ref("");
const customEngineIcon = ref("ri:search-line");

watch(
  () => searchStore.allEngines,
  list => {
    draggableEngines.value = list.map(e => ({ ...e }));
  },
  { immediate: true, deep: true }
);

async function onReorderEnd() {
  await searchStore.reorderEngines(draggableEngines.value);
}

async function handleToggleHide(engine: SearchEngine) {
  const ok = await searchStore.toggleHideEngine(engine.id);
  if (!ok) {
    showToast(t("searchSettings.cannotHideLast"), "warning");
  }
}

function openAddCustomEngine() {
  editingEngine.value = null;
  customEngineName.value = "";
  customEngineUrl.value = "";
  customEngineIcon.value = "ri:search-line";
  showCustomEngineDialog.value = true;
}

function openEditCustomEngine(engine: SearchEngine) {
  editingEngine.value = engine;
  customEngineName.value = engine.name;
  customEngineUrl.value = engine.url;
  customEngineIcon.value = engine.icon;
  showCustomEngineDialog.value = true;
}

async function saveCustomEngine() {
  const name = customEngineName.value.trim();
  const url = customEngineUrl.value.trim();
  if (!name || !url) {
    showToast(t("searchSettings.fillRequired"), "error");
    return;
  }
  if (!isSafeHttpUrl(url.replace(/%s/g, "test"))) {
    showToast(t("searchSettings.urlInvalid"), "error");
    return;
  }
  if (!url.includes("%s")) {
    showToast(t("searchSettings.urlMissingPlaceholder"), "error");
    return;
  }

  if (editingEngine.value) {
    await searchStore.updateCustomEngine(editingEngine.value.id, {
      name,
      url,
      icon: customEngineIcon.value.trim() || "ri:search-line",
    });
  } else {
    await searchStore.addCustomEngine({
      name,
      url,
      icon: customEngineIcon.value.trim() || "ri:search-line",
    });
  }
  showCustomEngineDialog.value = false;
}

async function deleteCustomEngine(engine: SearchEngine) {
  if (confirm(t("searchSettings.confirmDelete", { name: engine.name }))) {
    await searchStore.deleteCustomEngine(engine.id);
  }
}
</script>

<template>
  <SettingsDialog :title="t('searchSettings.title')" :show-large-title="true" @close="emit('close')">
    <div class="space-y-2">
      <p class="mb-4 section-description">{{ t("searchSettings.selectDefault") }}</p>

      <VueDraggable v-model="draggableEngines" :animation="150" handle=".drag-handle" class="space-y-2" @end="onReorderEnd">
        <div
          v-for="engine in draggableEngines"
          :key="engine.id"
          class="selection-card w-full group"
          :class="{
            'selection-card-active': searchStore.currentEngine.id === engine.id,
            'opacity-55': engine.hidden,
          }"
          @click="!engine.hidden && searchStore.setEngine(engine.id)"
        >
          <span class="drag-handle cursor-grab text-muted hover:text-secondary px-0.5" @click.stop>
            <Icon icon="ri:draggable" class="w-4 h-4" />
          </span>

          <div
            class="flex items-center justify-center w-9 h-9 rounded-lg shrink-0"
            :class="searchStore.currentEngine.id === engine.id ? 'bg-accent-light' : 'icon-bg'"
          >
            <Icon :icon="engine.icon" class="w-5 h-5 text-secondary" />
          </div>

          <div class="flex-1 text-left min-w-0">
            <div class="flex items-center gap-2">
              <p class="font-medium text-secondary truncate">
                {{ engine.isDefault ? t("searchSettings.browserDefault") : engine.name }}
              </p>
              <span v-if="engine.hidden" class="hidden-badge">{{ t("searchSettings.hiddenBadge") }}</span>
            </div>
            <p class="text-xs truncate text-muted">
              {{ engine.isDefault ? t("searchSettings.browserDefaultDesc") : engine.url }}
            </p>
          </div>

          <div class="flex items-center gap-1 shrink-0" @click.stop>
            <button
              type="button"
              class="custom-action-btn"
              :title="engine.hidden ? t('common.show') : t('common.hide')"
              @click="handleToggleHide(engine)"
            >
              <Icon :icon="engine.hidden ? 'ri:eye-off-line' : 'ri:eye-line'" class="w-4 h-4" />
            </button>
            <button
              v-if="engine.isCustom"
              type="button"
              class="custom-action-btn"
              :title="t('common.edit')"
              @click="openEditCustomEngine(engine)"
            >
              <Icon icon="ri:edit-line" class="w-4 h-4" />
            </button>
            <button
              v-if="engine.isCustom"
              type="button"
              class="custom-action-btn custom-action-btn-danger"
              :title="t('common.delete')"
              @click="deleteCustomEngine(engine)"
            >
              <Icon icon="ri:delete-bin-line" class="w-4 h-4" />
            </button>
            <Icon v-if="searchStore.currentEngine.id === engine.id" icon="ri:check-line" class="w-5 h-5 text-accent ml-1" />
          </div>
        </div>
      </VueDraggable>

      <button type="button" class="w-full add-custom-btn" @click="openAddCustomEngine">
        <Icon icon="ri:add-line" class="w-5 h-5" />
        <span>{{ t("searchSettings.addCustom") }}</span>
      </button>
    </div>

    <Teleport to="body">
      <div
        v-if="showCustomEngineDialog"
        class="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
        @click.self="showCustomEngineDialog = false"
      >
        <div class="w-full max-w-md p-6 shadow-2xl dialog-bg rounded-2xl" @click.stop>
          <h2 class="mb-4 text-lg font-semibold text-primary">
            {{ editingEngine ? t("searchSettings.editCustomTitle") : t("searchSettings.addCustomTitle") }}
          </h2>
          <form class="space-y-4" @submit.prevent="saveCustomEngine">
            <div>
              <label class="block mb-1 text-xs font-medium text-secondary">{{ t("searchSettings.name") }}</label>
              <input
                v-model="customEngineName"
                type="text"
                class="w-full px-3 py-2 text-sm border rounded-lg input-bg border-color text-primary"
                :placeholder="t('searchSettings.namePlaceholder')"
                required
              />
            </div>
            <div>
              <label class="block mb-1 text-xs font-medium text-secondary">{{ t("searchSettings.url") }}</label>
              <input
                v-model="customEngineUrl"
                type="text"
                class="w-full px-3 py-2 text-sm border rounded-lg input-bg border-color text-primary"
                :placeholder="t('searchSettings.urlPlaceholder')"
                required
              />
              <p class="mt-1 text-xs text-muted">{{ t("searchSettings.urlHint") }}</p>
            </div>
            <div>
              <label class="block mb-1 text-xs font-medium text-secondary">{{ t("searchSettings.icon") }}</label>
              <input
                v-model="customEngineIcon"
                type="text"
                class="w-full px-3 py-2 text-sm border rounded-lg input-bg border-color text-primary"
                placeholder="ri:search-line"
              />
              <p class="mt-1 text-xs text-muted">{{ t("searchSettings.iconHint") }}</p>
            </div>
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" class="px-4 py-2 text-sm text-secondary" @click="showCustomEngineDialog = false">
                {{ t("common.cancel") }}
              </button>
              <button type="submit" class="px-5 py-2 text-sm text-white rounded-lg btn-accent">
                {{ t("common.save") }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </SettingsDialog>
</template>

<style scoped>
@import "./settings-form.css";

.bg-accent-light { background-color: rgb(var(--color-accent) / 0.12); }
.icon-bg { background-color: rgb(var(--color-border) / 0.3); }
.hidden-badge {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 9999px;
  background: rgb(var(--color-border) / 0.45);
  color: rgb(var(--color-text-muted));
}
.custom-action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px;
  border-radius: 8px;
  color: rgb(var(--color-text-muted));
}
.custom-action-btn:hover { background-color: rgb(var(--color-border) / 0.25); color: rgb(var(--color-text)); }
.custom-action-btn-danger:hover { background-color: rgb(239 68 68 / 0.12); color: rgb(239 68 68); }
.add-custom-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px;
  margin-top: 8px;
  border: 1.5px dashed rgb(var(--color-border));
  border-radius: 12px;
  color: rgb(var(--color-text-secondary));
  font-size: 13.5px;
}
.add-custom-btn:hover { border-color: rgb(var(--color-accent)); color: rgb(var(--color-accent)); }
.dialog-bg { background: rgb(var(--dropdown-bg)); }
.text-primary { color: rgb(var(--color-text)); }
.text-secondary { color: rgb(var(--color-text-secondary)); }
.text-muted { color: rgb(var(--color-text-muted)); }
.input-bg { background: rgb(var(--color-bg)); }
.border-color { border-color: rgb(var(--color-border)); }
.btn-accent { background: rgb(var(--color-accent)); }
</style>
