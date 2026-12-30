<script setup lang="ts">
import { ref, watch } from "vue";
import { Icon } from "@iconify/vue";
import { VueDraggable } from "vue-draggable-plus";
import { useI18n } from "vue-i18n";
import { useAppsStore } from "@/stores/apps";
import type { AppItem } from "@/types";
import ContextMenu, { type ContextMenuItem } from "./ContextMenu.vue";

const { t } = useI18n();
const appsStore = useAppsStore();

const props = defineProps<{
  folder: AppItem;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "launch", app: AppItem): void;
  (e: "edit-app", app: AppItem, folderId: string): void;
  (e: "add-app", folderId: string): void;
}>();

const editingName = ref(false);
const folderNameInput = ref(props.folder.name);
const localChildren = ref<AppItem[]>([...(props.folder.children || [])]);
const contextMenu = ref<{ open: boolean; x: number; y: number; items: ContextMenuItem[] }>({
  open: false,
  x: 0,
  y: 0,
  items: [],
});

watch(
  () => props.folder.children,
  children => {
    localChildren.value = [...(children || [])];
  },
  { deep: true }
);

watch(
  () => props.folder.name,
  name => {
    folderNameInput.value = name;
  }
);

async function saveName() {
  editingName.value = false;
  if (folderNameInput.value.trim()) {
    await appsStore.renameFolder(props.folder.id, folderNameInput.value.trim());
  } else {
    folderNameInput.value = props.folder.name;
  }
}

async function onDragEnd() {
  await appsStore.reorderFolderChildren(props.folder.id, localChildren.value);
}

async function handleDissolve() {
  if (confirm(t("appGrid.confirmDissolve", { name: props.folder.name }))) {
    await appsStore.dissolveFolder(props.folder.id);
    emit("close");
  }
}

function openChildMenu(event: MouseEvent, app: AppItem) {
  event.preventDefault();
  event.stopPropagation();
  contextMenu.value = {
    open: true,
    x: event.clientX,
    y: event.clientY,
    items: [
      {
        id: "edit",
        label: t("appGrid.editShortcut"),
        icon: "ri:edit-line",
        onClick: () => emit("edit-app", app, props.folder.id),
      },
      {
        id: "move-out",
        label: t("appGrid.moveOutOfFolder"),
        icon: "ri:folder-upload-line",
        onClick: () => appsStore.moveAppOutOfFolder(app.id, props.folder.id),
      },
      { id: "div", label: "", divider: true },
      {
        id: "delete",
        label: t("common.delete"),
        icon: "ri:delete-bin-line",
        danger: true,
        onClick: () => {
          if (confirm(t("appGrid.confirmDelete", { name: app.name }))) {
            appsStore.deleteApp(app.id, props.folder.id);
          }
        },
      },
    ],
  };
}
</script>

<template>
  <div class="folder-overlay" data-no-context @click.self="emit('close')">
    <div class="folder-card" @click.stop>
      <div class="folder-header">
        <input
          v-if="editingName"
          v-model="folderNameInput"
          type="text"
          class="folder-name-input"
          autofocus
          @blur="saveName"
          @keyup.enter="saveName"
        />
        <button v-else type="button" class="folder-title-btn" @click="editingName = true">
          <span>{{ folder.name }}</span>
          <Icon icon="ri:edit-line" class="w-3.5 h-3.5 opacity-60" />
        </button>

        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="header-icon-btn"
            :title="t('appGrid.dissolveFolder')"
            @click="handleDissolve"
          >
            <Icon icon="ri:folder-reduce-line" class="w-4 h-4" />
          </button>
          <button type="button" class="header-icon-btn" :title="t('common.close')" @click="emit('close')">
            <Icon icon="ri:close-line" class="w-5 h-5" />
          </button>
        </div>
      </div>

      <div class="folder-grid">
        <VueDraggable v-model="localChildren" :animation="150" class="draggable-contents" @end="onDragEnd">
          <button
            v-for="child in localChildren"
            :key="child.id"
            type="button"
            class="folder-child"
            @click="emit('launch', child)"
            @contextmenu="openChildMenu($event, child)"
          >
            <div class="child-icon-box" :style="{ backgroundColor: child.backgroundColor || 'rgb(var(--dropdown-bg))' }">
              <Icon
                v-if="child.iconType === 'iconify'"
                :icon="child.icon"
                class="w-6 h-6"
                :style="{ color: child.iconColor || 'rgb(var(--color-text-secondary))' }"
              />
              <img v-else-if="child.iconType === 'url'" :src="child.icon" :alt="child.name" class="w-6 h-6 object-contain" />
              <span v-else class="text-lg font-bold" :style="{ color: child.iconColor || 'rgb(var(--color-text))' }">
                {{ child.name.charAt(0) }}
              </span>
            </div>
            <span class="child-name">{{ child.name }}</span>
          </button>
        </VueDraggable>

        <button type="button" class="folder-child" @click="emit('add-app', folder.id)">
          <div class="child-icon-box add-box">
            <Icon icon="ri:add-line" class="w-6 h-6" />
          </div>
          <span class="child-name">{{ t("appGrid.add") }}</span>
        </button>
      </div>

      <p v-if="localChildren.length === 0" class="empty-tip">{{ t("appGrid.emptyFolder") }}</p>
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
.folder-overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  padding: 16px;
}

.folder-card {
  width: 100%;
  max-width: 460px;
  padding: 20px;
  border-radius: 24px;
  background: rgb(var(--dialog-bg) / 0.92);
  border: 1px solid rgba(255, 255, 255, 0.25);
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.28);
}

.folder-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.folder-title-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 16px;
  font-weight: 600;
  color: rgb(var(--color-text));
  padding: 4px 8px;
  border-radius: 8px;
}

.folder-title-btn:hover {
  background: rgb(var(--color-border) / 0.25);
}

.folder-name-input {
  font-size: 16px;
  font-weight: 600;
  color: rgb(var(--color-text));
  background: rgb(var(--color-bg));
  border: 1px solid rgb(var(--color-accent));
  border-radius: 8px;
  padding: 3px 8px;
  outline: none;
}

.header-icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 9999px;
  color: rgb(var(--color-text-muted));
}

.header-icon-btn:hover {
  background: rgb(var(--color-border) / 0.3);
  color: rgb(var(--color-text));
}

.folder-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  justify-items: center;
}

.draggable-contents {
  display: contents;
}

.folder-child {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.child-icon-box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: 14px;
  box-shadow: var(--shadow-sm);
  transition: transform 0.15s ease;
}

.folder-child:hover .child-icon-box {
  transform: scale(1.06);
}

.add-box {
  background: rgb(var(--color-border) / 0.3);
  color: rgb(var(--color-text-secondary));
}

.child-name {
  font-size: 12px;
  color: rgb(var(--color-text-secondary));
  max-width: 72px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty-tip {
  text-align: center;
  font-size: 12.5px;
  color: rgb(var(--color-text-muted));
  margin-top: 12px;
}
</style>
