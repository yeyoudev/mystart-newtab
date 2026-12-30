<script setup lang="ts">
import { ref, watch, computed, onMounted, onUnmounted } from "vue";
import { Icon } from "@iconify/vue";
import { VueDraggable } from "vue-draggable-plus";
import { useI18n } from "vue-i18n";
import { useAppsStore } from "@/stores/apps";
import { useSettingsStore } from "@/stores/settings";
import type { AppItem } from "@/types";
import { openSafeUrl } from "@/utils/url";
import EditAppDialog from "./EditAppDialog.vue";
import FolderModal from "./FolderModal.vue";
import ContextMenu, { type ContextMenuItem } from "./ContextMenu.vue";

const { t } = useI18n();

const emit = defineEmits<{
  (e: "open-notes"): void;
  (e: "open-wallpaper"): void;
}>();

const appsStore = useAppsStore();
const settingsStore = useSettingsStore();

const windowWidth = ref(window.innerWidth);
const currentPage = ref(0);
const activeFolderId = ref<string | null>(null);
const showAddMenu = ref(false);
const showFolderNamePrompt = ref(false);
const newFolderName = ref("");

const editingApp = ref<AppItem | null>(null);
const editingFolderId = ref<string | null>(null);
const showEditDialog = ref(false);
const isNewApp = ref(false);

const sortedApps = ref<AppItem[]>([]);
const isDragging = ref(false);

const contextMenu = ref<{ open: boolean; x: number; y: number; items: ContextMenuItem[] }>({
  open: false,
  x: 0,
  y: 0,
  items: [],
});

function updateWindowWidth() {
  windowWidth.value = window.innerWidth;
}

onMounted(() => window.addEventListener("resize", updateWindowWidth));
onUnmounted(() => window.removeEventListener("resize", updateWindowWidth));

const gridColumns = computed(() => {
  if (windowWidth.value >= 1280 && settingsStore.settings.showMoreShortcutsPerRow) return 7;
  if (windowWidth.value >= 480) return 5;
  return 4;
});

const itemsPerPage = computed(() => gridColumns.value * 3);
const isPaginated = computed(() => settingsStore.settings.showGridPagination && sortedApps.value.length + 1 > itemsPerPage.value);

const totalPages = computed(() => {
  if (!isPaginated.value) return 1;
  return Math.max(1, Math.ceil((sortedApps.value.length + 1) / itemsPerPage.value));
});

watch(totalPages, count => {
  if (currentPage.value >= count) currentPage.value = count - 1;
});

const visibleApps = computed({
  get() {
    if (!isPaginated.value) return sortedApps.value;
    const start = currentPage.value * itemsPerPage.value;
    return sortedApps.value.slice(start, start + itemsPerPage.value);
  },
  set(newSlice: AppItem[]) {
    if (!isPaginated.value) {
      sortedApps.value = newSlice;
      return;
    }
    const start = currentPage.value * itemsPerPage.value;
    const copy = [...sortedApps.value];
    copy.splice(start, visibleApps.value.length, ...newSlice);
    sortedApps.value = copy;
  },
});

const showAddTileOnCurrentPage = computed(() => {
  if (!isPaginated.value) return true;
  return currentPage.value === totalPages.value - 1;
});

const folders = computed(() => appsStore.allApps.filter(a => a.itemType === "folder"));
const activeFolder = computed(() => appsStore.apps.find(a => a.id === activeFolderId.value) || null);

watch(
  () => appsStore.allApps,
  newApps => {
    sortedApps.value = [...newApps];
  },
  { immediate: true, deep: true }
);

function isDefaultWhiteBg(color: string | null | undefined): boolean {
  if (!color) return true;
  const n = color.toLowerCase().trim();
  return n === "#ffffff" || n === "#fff" || n === "rgb(255, 255, 255)" || n === "white";
}

function getAppCssVars(app: AppItem) {
  const vars: Record<string, string> = {};
  if (app.backgroundColor && !isDefaultWhiteBg(app.backgroundColor)) {
    vars["--app-bg-color"] = app.backgroundColor;
  }
  if (app.iconColor) {
    vars["--app-icon-color"] = app.iconColor;
  }
  return Object.keys(vars).length > 0 ? vars : undefined;
}

function onDragStart() {
  isDragging.value = true;
}

async function onDragEnd() {
  isDragging.value = false;
  await appsStore.reorderApps(sortedApps.value);
}

function launchApp(app: AppItem) {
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

function handleAppClick(app: AppItem) {
  if (isDragging.value) return;
  if (app.itemType === "folder") {
    activeFolderId.value = app.id;
    return;
  }
  launchApp(app);
}

function handleEdit(app: AppItem, folderId: string | null = null) {
  editingApp.value = { ...app };
  editingFolderId.value = folderId;
  isNewApp.value = false;
  showEditDialog.value = true;
}

function handleDelete(app: AppItem) {
  if (confirm(t("appGrid.confirmDelete", { name: app.name }))) {
    appsStore.deleteApp(app.id);
  }
}

function handleAddNew(folderId: string | null = null) {
  showAddMenu.value = false;
  editingApp.value = {
    id: "",
    name: "",
    url: "",
    icon: "ri:link",
    iconType: "iconify",
    iconColor: "#4285f4",
    backgroundColor: "#ffffff",
    isInDock: false,
    order: 0,
  };
  editingFolderId.value = folderId;
  isNewApp.value = true;
  showEditDialog.value = true;
}

function openCreateFolder() {
  showAddMenu.value = false;
  newFolderName.value = "";
  showFolderNamePrompt.value = true;
}

async function confirmCreateFolder() {
  const folder = await appsStore.addFolder(newFolderName.value.trim() || t("appGrid.newFolder"));
  showFolderNamePrompt.value = false;
  activeFolderId.value = folder.id;
}

async function handleSaveApp(app: AppItem, folderId: string | null) {
  if (isNewApp.value) {
    await appsStore.addApp(app, folderId ?? editingFolderId.value);
  } else {
    await appsStore.updateApp(app.id, app, editingFolderId.value);
  }
  showEditDialog.value = false;
  editingApp.value = null;
  editingFolderId.value = null;
}

function openItemContextMenu(event: MouseEvent, app: AppItem) {
  event.preventDefault();
  event.stopPropagation();

  if (app.itemType === "folder") {
    contextMenu.value = {
      open: true,
      x: event.clientX,
      y: event.clientY,
      items: [
        {
          id: "open",
          label: t("common.show"),
          icon: "ri:folder-open-line",
          onClick: () => (activeFolderId.value = app.id),
        },
        {
          id: "dissolve",
          label: t("appGrid.dissolveFolder"),
          icon: "ri:folder-reduce-line",
          onClick: () => {
            if (confirm(t("appGrid.confirmDissolve", { name: app.name }))) {
              appsStore.dissolveFolder(app.id);
            }
          },
        },
        { id: "div", label: "", divider: true },
        {
          id: "delete",
          label: t("common.delete"),
          icon: "ri:delete-bin-line",
          danger: true,
          onClick: () => handleDelete(app),
        },
      ],
    };
    return;
  }

  const items: ContextMenuItem[] = [
    {
      id: "edit",
      label: t("appGrid.editShortcut"),
      icon: "ri:edit-line",
      onClick: () => handleEdit(app),
    },
    {
      id: "dock",
      label: app.isInDock ? t("appGrid.removeFromDock") : t("appGrid.addToDock"),
      icon: app.isInDock ? "ri:pushpin-2-line" : "ri:pushpin-line",
      onClick: () => appsStore.toggleDock(app.id),
    },
  ];

  if (folders.value.length > 0) {
    items.push({ id: "div-f", label: "", divider: true });
    for (const folder of folders.value) {
      items.push({
        id: `to-${folder.id}`,
        label: `${t("appGrid.moveToFolder")}: ${folder.name}`,
        icon: "ri:folder-received-line",
        onClick: () => appsStore.moveAppToFolder(app.id, folder.id),
      });
    }
  }

  items.push(
    { id: "div-d", label: "", divider: true },
    {
      id: "delete",
      label: t("common.delete"),
      icon: "ri:delete-bin-line",
      danger: true,
      onClick: () => handleDelete(app),
    }
  );

  contextMenu.value = { open: true, x: event.clientX, y: event.clientY, items };
}

function handleWheel(event: WheelEvent) {
  if (!isPaginated.value || totalPages.value <= 1) return;
  if (Math.abs(event.deltaY) < 20) return;
  if (event.deltaY > 0 && currentPage.value < totalPages.value - 1) {
    currentPage.value++;
  } else if (event.deltaY < 0 && currentPage.value > 0) {
    currentPage.value--;
  }
}

function handleContainerClick(e: MouseEvent) {
  showAddMenu.value = false;
  const target = e.target as HTMLElement;
  if (target.closest(".app-icon-card, button, .pagination-dots")) {
    e.stopPropagation();
  }
}
</script>

<template>
  <div
    class="app-grid-container"
    :class="{ 'app-grid-container-expanded': windowWidth >= 1280 && settingsStore.settings.showMoreShortcutsPerRow }"
    @click="handleContainerClick"
    @wheel="handleWheel"
  >
    <div class="app-grid" :style="{ gridTemplateColumns: `repeat(${gridColumns}, 1fr)` }">
      <VueDraggable
        v-model="visibleApps"
        :animation="150"
        class="draggable-contents"
        @start="onDragStart"
        @end="onDragEnd"
      >
        <div
          v-for="app in visibleApps"
          :key="app.id"
          class="app-grid-item group"
          :style="getAppCssVars(app)"
          data-no-context
          @click="handleAppClick(app)"
          @contextmenu="openItemContextMenu($event, app)"
        >
          <!-- Folder 3x3 mini preview card -->
          <div
            v-if="app.itemType === 'folder'"
            class="app-icon-card app-icon folder-tile"
            :class="{ 'app-icon-blur': settingsStore.settings.shortcutBlur }"
          >
            <div v-if="(app.children || []).length > 0" class="folder-mini-grid">
              <div v-for="c in (app.children || []).slice(0, 9)" :key="c.id" class="mini-icon">
                <Icon
                  v-if="c.iconType === 'iconify'"
                  :icon="c.icon"
                  class="w-3 h-3"
                  :style="{ color: c.iconColor || 'rgb(var(--color-text-secondary))' }"
                />
                <img v-else-if="c.iconType === 'url'" :src="c.icon" :alt="c.name" class="w-3 h-3 object-contain" />
                <span v-else class="text-[8px] font-bold" :style="{ color: c.iconColor || '#333' }">
                  {{ c.name.charAt(0) }}
                </span>
              </div>
            </div>
            <Icon v-else icon="ri:folder-line" class="w-7 h-7 text-white/75" />
          </div>

          <!-- Regular shortcut icon card -->
          <div
            v-else
            class="app-icon-card app-icon"
            :class="{
              'app-icon-default-bg': isDefaultWhiteBg(app.backgroundColor),
              'app-icon-custom-bg': !isDefaultWhiteBg(app.backgroundColor),
              'app-icon-blur': settingsStore.settings.shortcutBlur,
            }"
          >
            <Icon
              v-if="app.iconType === 'iconify'"
              :icon="app.icon"
              class="icon-size"
              :class="app.iconColor ? 'app-icon-custom-color' : 'app-icon-default-color'"
            />
            <img v-else-if="app.iconType === 'url'" :src="app.icon" :alt="app.name" class="object-contain icon-size" />
            <span
              v-else
              class="text-xl font-bold sm:text-2xl"
              :class="app.iconColor ? 'app-icon-custom-color' : 'app-icon-default-color'"
            >
              {{ app.name.charAt(0) }}
            </span>
          </div>

          <span class="app-name">{{ app.name }}</span>

          <!-- Hover edit/delete buttons -->
          <div v-if="app.itemType !== 'folder'" class="edit-buttons" @click.stop>
            <button type="button" class="edit-btn" :title="t('common.edit')" @click="handleEdit(app)">
              <Icon icon="ri:edit-line" class="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </button>
            <button type="button" class="edit-btn edit-btn-delete" :title="t('common.delete')" @click="handleDelete(app)">
              <Icon icon="ri:delete-bin-line" class="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </button>
          </div>
        </div>
      </VueDraggable>

      <!-- Add tile with shortcut / folder menu -->
      <div v-if="showAddTileOnCurrentPage" class="app-grid-item relative" data-no-context>
        <button
          type="button"
          class="app-icon-card app-icon add-btn-bg add-btn-icon"
          @click.stop="showAddMenu = !showAddMenu"
        >
          <Icon icon="ri:add-line" class="icon-size" />
        </button>
        <span class="app-name">{{ t("appGrid.add") }}</span>

        <div v-if="showAddMenu" class="add-popover" @click.stop>
          <button type="button" class="popover-item" @click="handleAddNew(null)">
            <Icon icon="ri:link" class="w-4 h-4" />
            <span>{{ t("appGrid.addShortcut") }}</span>
          </button>
          <button type="button" class="popover-item" @click="openCreateFolder">
            <Icon icon="ri:folder-add-line" class="w-4 h-4" />
            <span>{{ t("appGrid.newFolder") }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Pagination dots -->
    <div v-if="isPaginated && totalPages > 1" class="pagination-dots" @click.stop>
      <button
        v-for="p in totalPages"
        :key="p"
        type="button"
        class="page-dot"
        :class="{ 'page-dot-active': currentPage === p - 1 }"
        :aria-label="`Page ${p}`"
        @click="currentPage = p - 1"
      />
    </div>
  </div>

  <!-- Create Folder Modal -->
  <Teleport to="body">
    <div v-if="showFolderNamePrompt" class="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" @click.self="showFolderNamePrompt = false">
      <div class="w-full max-w-xs p-5 rounded-2xl shadow-2xl folder-prompt" @click.stop>
        <h3 class="text-base font-semibold mb-3 prompt-title">{{ t("appGrid.newFolder") }}</h3>
        <input
          v-model="newFolderName"
          type="text"
          class="w-full px-3 py-2 text-sm rounded-lg mb-4 prompt-input"
          :placeholder="t('appGrid.folderNamePlaceholder')"
          autofocus
          @keyup.enter="confirmCreateFolder"
        />
        <div class="flex justify-end gap-2">
          <button type="button" class="px-3 py-1.5 text-sm prompt-cancel" @click="showFolderNamePrompt = false">
            {{ t("common.cancel") }}
          </button>
          <button type="button" class="px-4 py-1.5 text-sm text-white rounded-lg prompt-confirm" @click="confirmCreateFolder">
            {{ t("common.add") }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>

  <!-- Folder Modal -->
  <FolderModal
    v-if="activeFolder"
    :folder="activeFolder"
    @close="activeFolderId = null"
    @launch="launchApp"
    @edit-app="(app, fid) => handleEdit(app, fid)"
    @add-app="fid => handleAddNew(fid)"
  />

  <!-- Edit dialog -->
  <EditAppDialog
    v-if="showEditDialog && editingApp"
    :app="editingApp"
    :is-new="isNewApp"
    :folders="folders"
    :initial-folder-id="editingFolderId"
    @save="handleSaveApp"
    @close="showEditDialog = false; editingApp = null; editingFolderId = null"
  />

  <ContextMenu
    v-if="contextMenu.open"
    :x="contextMenu.x"
    :y="contextMenu.y"
    :items="contextMenu.items"
    @close="contextMenu.open = false"
  />
</template>

<style scoped>
.app-grid-container {
  position: relative;
  width: 100%;
  max-width: 680px;
  margin: 0 auto;
  padding: 16px;
}

@media (min-width: 640px) {
  .app-grid-container {
    padding: 24px 32px;
  }
}

.app-grid-container-expanded {
  max-width: 880px !important;
}

.app-grid {
  display: grid;
  gap: 16px;
  justify-items: center;
}

@media (min-width: 640px) {
  .app-grid {
    gap: 24px;
  }
}

.draggable-contents {
  display: contents;
}

.app-grid-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.app-icon-card {
  border-radius: 16px;
  box-shadow: var(--shadow-sm);
  transition: all 0.2s ease;
}

.app-icon-card:hover {
  transform: scale(1.05);
  box-shadow: var(--shadow-md);
}

.app-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
}

@media (min-width: 480px) {
  .app-icon {
    width: 64px;
    height: 64px;
  }
}

@media (min-width: 640px) {
  .app-icon {
    width: 72px;
    height: 72px;
  }
}

.app-icon-default-bg {
  background-color: rgb(var(--dropdown-bg));
}

.app-icon-custom-bg {
  background-color: var(--app-bg-color);
}

.app-icon-blur {
  backdrop-filter: blur(20px) saturate(1.8);
  -webkit-backdrop-filter: blur(20px) saturate(1.8);
  background-color: rgba(255, 255, 255, 0.72) !important;
  border: 1px solid rgba(255, 255, 255, 0.35);
}

:global(.dark) .app-icon-blur {
  background-color: rgba(30, 30, 30, 0.72) !important;
}

.folder-tile {
  background-color: rgba(255, 255, 255, 0.32);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.3);
  padding: 8px;
}

.folder-mini-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(3, 1fr);
  gap: 3px;
  width: 100%;
  height: 100%;
}

.mini-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  background: rgb(var(--dropdown-bg) / 0.88);
}

.app-icon-default-color {
  color: rgb(var(--color-text-muted));
}

.app-icon-custom-color {
  color: var(--app-icon-color);
}

.icon-size {
  width: 24px;
  height: 24px;
}

@media (min-width: 640px) {
  .icon-size {
    width: 32px;
    height: 32px;
  }
}

.app-name {
  font-size: 12px;
  color: var(--app-name-color);
  text-shadow: var(--app-name-shadow);
  text-align: center;
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  user-select: none;
}

.edit-buttons {
  position: absolute;
  top: -8px;
  right: -8px;
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.app-grid-item:hover .edit-buttons {
  opacity: 1;
}

.edit-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 9999px;
  background: rgb(var(--dropdown-bg));
  color: rgb(var(--color-text-muted));
  box-shadow: var(--shadow-sm);
}

.edit-btn:hover {
  color: rgb(var(--color-accent));
}

.edit-btn-delete:hover {
  color: rgb(var(--color-danger));
}

.add-btn-bg {
  background: rgba(255, 255, 255, 0.24);
  backdrop-filter: blur(12px);
  border: 1px dashed rgba(255, 255, 255, 0.45);
}

.add-btn-icon {
  color: rgba(255, 255, 255, 0.9);
}

.add-popover {
  position: absolute;
  bottom: calc(100% + 8px);
  right: 0;
  z-index: 40;
  min-width: 156px;
  padding: 5px;
  border-radius: 12px;
  background: rgb(var(--dropdown-bg));
  box-shadow: var(--shadow-xl);
  border: 1px solid rgb(var(--color-border) / 0.4);
}

.popover-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 10px;
  font-size: 13px;
  border-radius: 8px;
  color: rgb(var(--color-text));
  white-space: nowrap;
}

.popover-item:hover {
  background: var(--hover-bg);
}

.pagination-dots {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-top: 20px;
}

.page-dot {
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.4);
  transition: all 0.2s ease;
}

.page-dot-active {
  width: 22px;
  background: rgba(255, 255, 255, 0.95);
}

.folder-prompt {
  background: rgb(var(--dropdown-bg));
}

.prompt-title {
  color: rgb(var(--color-text));
}

.prompt-input {
  background: rgb(var(--color-bg));
  border: 1px solid rgb(var(--color-border));
  color: rgb(var(--color-text));
}

.prompt-cancel {
  color: rgb(var(--color-text-secondary));
}

.prompt-confirm {
  background: rgb(var(--color-accent));
}
</style>
