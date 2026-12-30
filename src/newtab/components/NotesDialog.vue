<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from "vue";
import { Icon } from "@iconify/vue";
import { VueDraggable } from "vue-draggable-plus";
import { useI18n } from "vue-i18n";
import { useNotesStore } from "@/stores/notes";
import { useSettingsStore } from "@/stores/settings";
import type { LocaleCode, NoteItem } from "@/types";
import { renderSafeMarkdown } from "@/utils/markdown";
import { showToast } from "@/utils/toast";

const { t } = useI18n();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const notesStore = useNotesStore();
const settingsStore = useSettingsStore();

const editorContent = ref("");
const editorRef = ref<HTMLTextAreaElement | null>(null);
const showPreview = ref(true);
const showSplitView = ref(true);
const isFullscreen = ref(false);
const saveStatus = ref<"saved" | "saving" | "idle">("idle");
const markdownHtml = ref("");
const selectedIds = ref<Set<string>>(new Set());
const draggableNotes = ref<NoteItem[]>([]);

let saveTimeout: ReturnType<typeof setTimeout> | null = null;
let lastNoteId: string | null = null;
let ignoreNextEditorWatch = false;

const wordCount = computed(() => editorContent.value.length);

watch(
  () => notesStore.sortedNotes,
  list => {
    draggableNotes.value = [...list];
  },
  { immediate: true, deep: true }
);

watch(
  [() => editorContent.value, () => showPreview.value, () => settingsStore.settings.language],
  async ([content, preview, lang]) => {
    if (!content || !preview) {
      markdownHtml.value = "";
      return;
    }
    markdownHtml.value = await renderSafeMarkdown(content, lang as LocaleCode);
  },
  { immediate: true }
);

async function flushPendingSave() {
  if (saveTimeout) {
    clearTimeout(saveTimeout);
    saveTimeout = null;
  }
  if (lastNoteId) {
    await notesStore.updateNote(lastNoteId, editorContent.value);
    saveStatus.value = "saved";
  }
}

watch(
  () => notesStore.selectedNote,
  note => {
    ignoreNextEditorWatch = true;
    lastNoteId = note?.id ?? null;
    if (note) {
      editorContent.value = note.content;
      saveStatus.value = "saved";
    } else {
      editorContent.value = "";
      saveStatus.value = "idle";
    }
    nextTick(() => {
      ignoreNextEditorWatch = false;
    });
  },
  { immediate: true }
);

watch(editorContent, newContent => {
  if (ignoreNextEditorWatch || !notesStore.selectedNoteId) return;
  if (saveTimeout) clearTimeout(saveTimeout);
  saveStatus.value = "saving";
  const targetId = notesStore.selectedNoteId;
  saveTimeout = setTimeout(async () => {
    saveTimeout = null;
    await notesStore.updateNote(targetId, newContent);
    saveStatus.value = "saved";
  }, 400);
});

async function handleNewNote() {
  await flushPendingSave();
  selectedIds.value = new Set();
  const note = await notesStore.addNote("");
  notesStore.selectNote(note.id);
  await nextTick();
  editorRef.value?.focus();
}

async function handleSelectNote(event: MouseEvent, id: string) {
  if (event.ctrlKey || event.metaKey) {
    const next = new Set(selectedIds.value);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    selectedIds.value = next;
    return;
  }
  selectedIds.value = new Set();
  if (notesStore.selectedNoteId !== id) {
    await flushPendingSave();
    notesStore.selectNote(id);
  }
}

async function handleReorderNotes() {
  await notesStore.reorderNotes(draggableNotes.value);
}

async function handleDeleteCurrent() {
  if (!notesStore.selectedNoteId) return;
  const idx = notesStore.sortedNotes.findIndex(n => n.id === notesStore.selectedNoteId);
  await notesStore.deleteNote(notesStore.selectedNoteId);
  if (notesStore.sortedNotes.length > 0) {
    notesStore.selectNote(notesStore.sortedNotes[Math.min(idx, notesStore.sortedNotes.length - 1)].id);
  }
}

async function handleBatchDelete() {
  const ids = Array.from(selectedIds.value);
  if (ids.length === 0) return;
  if (confirm(t("notes.confirmBatchDelete", { count: ids.length }))) {
    await notesStore.deleteNotes(ids);
    selectedIds.value = new Set();
  }
}

async function handleTogglePin() {
  if (!notesStore.selectedNoteId) return;
  const ok = await notesStore.togglePin(notesStore.selectedNoteId);
  if (!ok) {
    showToast(t("notes.pinLimit", { max: notesStore.maxPinnedNotes }), "warning");
  }
}

function insertCountdownToken() {
  const future = new Date(Date.now() + 7 * 86400000);
  const dateStr = `${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, "0")}-${String(
    future.getDate()
  ).padStart(2, "0")}`;
  const snippet = `[toTime ${dateStr}]`;
  const ta = editorRef.value;
  if (!ta) {
    editorContent.value += snippet;
    return;
  }
  const start = ta.selectionStart ?? editorContent.value.length;
  const end = ta.selectionEnd ?? editorContent.value.length;
  editorContent.value = editorContent.value.slice(0, start) + snippet + editorContent.value.slice(end);
  nextTick(() => {
    ta.focus();
    ta.setSelectionRange(start + snippet.length, start + snippet.length);
  });
}

async function handleClose() {
  await flushPendingSave();
  emit("close");
}

onMounted(async () => {
  await notesStore.init();
  if (notesStore.sortedNotes.length > 0 && !notesStore.selectedNoteId) {
    notesStore.selectNote(notesStore.sortedNotes[0].id);
  }
});

onUnmounted(() => {
  flushPendingSave();
});
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex dialog-backdrop p-0 sm:p-4"
    :class="{ 'items-center justify-center': !isFullscreen }"
    data-no-context
    @click.self="handleClose"
  >
    <div
      class="relative w-full h-full shadow-2xl dialog-bg sm:rounded-2xl overflow-hidden flex flex-col dialog-card sm:w-[860px] sm:h-[580px]"
      :class="{ 'dialog-fullscreen': isFullscreen }"
      @click.stop
    >
      <!-- Header -->
      <div class="flex items-center justify-between h-12 px-5 border-b shrink-0 border-color">
        <div class="flex items-center gap-3">
          <h2 class="text-base font-semibold text-primary">{{ t("notes.title") }}</h2>
          <span class="hidden sm:inline text-[11px] text-muted">{{ t("notes.batchSelectTip") }}</span>
        </div>
        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="header-btn"
            :title="isFullscreen ? t('notes.exitFullscreen') : t('notes.fullscreen')"
            @click="isFullscreen = !isFullscreen"
          >
            <Icon :icon="isFullscreen ? 'ri:fullscreen-exit-line' : 'ri:fullscreen-line'" class="w-4 h-4" />
          </button>
          <button type="button" class="header-btn" :title="t('common.close')" @click="handleClose">
            <Icon icon="ri:close-line" class="w-5 h-5" />
          </button>
        </div>
      </div>

      <!-- Body -->
      <div class="flex flex-1 min-h-0">
        <!-- Left Sidebar -->
        <div class="w-[240px] sm:w-[270px] shrink-0 border-r border-color flex flex-col">
          <button type="button" class="new-note-btn" @click="handleNewNote">
            <Icon icon="ri:add-line" class="w-4 h-4" />
            <span>{{ t("notes.newNote") }}</span>
          </button>

          <button
            v-if="selectedIds.size > 0"
            type="button"
            class="batch-delete-btn"
            @click="handleBatchDelete"
          >
            <Icon icon="ri:delete-bin-line" class="w-3.5 h-3.5" />
            <span>{{ t("notes.deleteSelected", { count: selectedIds.size }) }}</span>
          </button>

          <div class="flex-1 overflow-y-auto px-2 pb-2">
            <VueDraggable v-model="draggableNotes" :animation="150" @end="handleReorderNotes">
              <div
                v-for="note in draggableNotes"
                :key="note.id"
                class="note-item"
                :class="{
                  'note-item-active': notesStore.selectedNoteId === note.id,
                  'note-item-selected': selectedIds.has(note.id),
                }"
                @click="handleSelectNote($event, note.id)"
              >
                <div class="flex items-center gap-1.5 min-w-0">
                  <Icon v-if="note.isPinned" icon="ri:pushpin-fill" class="w-3 h-3 shrink-0 text-accent" />
                  <span class="note-item-preview">{{ notesStore.getNotePreview(note, t("notes.emptyNote")) }}</span>
                </div>
                <span class="note-item-date">{{ notesStore.formatDate(note.updatedAt) }}</span>
              </div>
            </VueDraggable>

            <div v-if="draggableNotes.length === 0" class="empty-state">
              <Icon icon="ri:sticky-note-line" class="w-10 h-10 text-muted opacity-50" />
              <p class="text-xs text-muted">{{ t("notes.noNotes") }}</p>
            </div>
          </div>
        </div>

        <!-- Right Editor / Preview -->
        <div class="flex flex-col flex-1 min-w-0">
          <div class="flex items-center gap-1 px-3 py-2 border-b border-color">
            <button
              type="button"
              class="toolbar-btn"
              :class="{ 'toolbar-btn-active': notesStore.selectedNote?.isPinned }"
              :disabled="!notesStore.selectedNoteId"
              :title="notesStore.selectedNote?.isPinned ? t('notes.unpin') : t('notes.pin')"
              @click="handleTogglePin"
            >
              <Icon icon="ri:pushpin-line" class="w-4 h-4" />
            </button>

            <button
              type="button"
              class="toolbar-btn"
              :disabled="!notesStore.selectedNoteId"
              :title="t('notes.insertCountdown')"
              @click="insertCountdownToken"
            >
              <Icon icon="ri:calendar-event-line" class="w-4 h-4" />
            </button>

            <button
              type="button"
              class="toolbar-btn"
              :class="{ 'toolbar-btn-active': showPreview }"
              :disabled="!notesStore.selectedNoteId"
              :title="t('notes.preview')"
              @click="showPreview = !showPreview"
            >
              <Icon icon="ri:markdown-line" class="w-4 h-4" />
            </button>

            <button
              v-if="showPreview"
              type="button"
              class="toolbar-btn"
              :class="{ 'toolbar-btn-active': showSplitView }"
              :disabled="!notesStore.selectedNoteId"
              :title="t('notes.splitView')"
              @click="showSplitView = !showSplitView"
            >
              <Icon icon="ri:layout-column-line" class="w-4 h-4" />
            </button>

            <button
              type="button"
              class="toolbar-btn toolbar-btn-danger"
              :disabled="!notesStore.selectedNoteId"
              :title="t('common.delete')"
              @click="handleDeleteCurrent"
            >
              <Icon icon="ri:delete-bin-line" class="w-4 h-4" />
            </button>

            <div class="flex-1" />

            <div v-if="notesStore.selectedNoteId" class="flex items-center gap-3 text-xs text-muted">
              <span>{{ t("notes.wordCount", { count: wordCount }) }}</span>
              <span class="flex items-center gap-1">
                <Icon v-if="saveStatus === 'saved'" icon="ri:check-line" class="w-3.5 h-3.5" />
                <Icon v-else-if="saveStatus === 'saving'" icon="ri:loader-4-line" class="w-3.5 h-3.5 animate-spin" />
                {{ saveStatus === "saved" ? t("notes.saved") : saveStatus === "saving" ? t("notes.saving") : "" }}
              </span>
            </div>
          </div>

          <div class="flex flex-1 min-h-0">
            <div
              v-if="!showPreview || showSplitView"
              class="flex-1 min-w-0 editor-container"
              :class="{ 'border-r border-color': showPreview && showSplitView }"
            >
              <textarea
                v-if="notesStore.selectedNoteId"
                ref="editorRef"
                v-model="editorContent"
                class="note-editor"
                :placeholder="t('notes.placeholder')"
              />
              <div v-else class="flex items-center justify-center h-full">
                <div class="text-center">
                  <Icon icon="ri:sticky-note-line" class="w-12 h-12 mx-auto mb-3 text-muted opacity-50" />
                  <p class="text-sm text-muted">{{ t("notes.selectOrCreate") }}</p>
                </div>
              </div>
            </div>

            <div v-if="showPreview && notesStore.selectedNoteId" class="flex-1 min-w-0 overflow-y-auto p-4 preview-container">
              <!-- Rendered HTML is sanitized through DOMPurify inside renderSafeMarkdown() -->
              <div class="markdown-preview" v-html="markdownHtml" />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dialog-backdrop {
  background: rgba(0, 0, 0, 0.42);
}

.dialog-card.dialog-fullscreen {
  width: 100% !important;
  height: 100% !important;
  max-width: none !important;
  max-height: none !important;
  border-radius: 16px;
}

.dialog-bg {
  background: rgb(var(--dialog-bg));
}

.text-primary {
  color: rgb(var(--color-text));
}

.text-muted {
  color: rgb(var(--color-text-muted));
}

.text-accent {
  color: rgb(var(--color-accent));
}

.border-color {
  border-color: rgb(var(--color-border) / 0.35);
}

.header-btn,
.toolbar-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  color: rgb(var(--color-text-muted));
  transition: all 0.15s ease;
}

.header-btn:hover,
.toolbar-btn:hover:not(:disabled) {
  background: rgb(var(--color-border) / 0.3);
  color: rgb(var(--color-text));
}

.toolbar-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.toolbar-btn-active {
  background: rgb(var(--color-accent) / 0.15);
  color: rgb(var(--color-accent));
}

.toolbar-btn-danger:hover:not(:disabled) {
  background: rgb(239 68 68 / 0.14);
  color: rgb(239 68 68);
}

.new-note-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 12px;
  padding: 9px 14px;
  font-size: 13.5px;
  font-weight: 500;
  color: rgb(var(--color-accent));
  background: rgb(var(--color-accent) / 0.12);
  border-radius: 10px;
}

.batch-delete-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin: 0 12px 8px;
  padding: 7px 12px;
  font-size: 12.5px;
  font-weight: 500;
  color: #fff;
  background: rgb(var(--color-danger));
  border-radius: 8px;
}

.note-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  margin-bottom: 4px;
  border-radius: 10px;
  cursor: pointer;
  border: 1.5px solid transparent;
}

.note-item:hover {
  background: rgb(var(--color-border) / 0.2);
}

.note-item-active {
  background: rgb(var(--color-accent) / 0.14);
}

.note-item-selected {
  border-color: rgb(var(--color-danger) / 0.65);
  background: rgb(var(--color-danger) / 0.08);
}

.note-item-preview {
  font-size: 13px;
  font-weight: 500;
  color: rgb(var(--color-text));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.note-item-date {
  font-size: 11px;
  color: rgb(var(--color-text-muted));
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 40px 16px;
}

.note-editor {
  width: 100%;
  height: 100%;
  padding: 16px;
  font-size: 14px;
  line-height: 1.65;
  color: rgb(var(--color-text));
  background: transparent;
  border: none;
  outline: none;
  resize: none;
}

.markdown-preview {
  font-size: 14px;
  line-height: 1.65;
  color: rgb(var(--color-text));
}

.markdown-preview :deep(h1),
.markdown-preview :deep(h2),
.markdown-preview :deep(h3) {
  font-weight: 600;
  margin: 0.9em 0 0.4em;
}

.markdown-preview :deep(h1) { font-size: 1.4em; }
.markdown-preview :deep(h2) { font-size: 1.2em; }
.markdown-preview :deep(h3) { font-size: 1.05em; }
.markdown-preview :deep(p) { margin-bottom: 0.7em; }
.markdown-preview :deep(ul),
.markdown-preview :deep(ol) { padding-left: 1.4em; margin-bottom: 0.7em; }
.markdown-preview :deep(ul) { list-style: disc; }
.markdown-preview :deep(ol) { list-style: decimal; }
.markdown-preview :deep(code) {
  padding: 0.15em 0.35em;
  border-radius: 4px;
  font-size: 0.88em;
  background: rgb(var(--color-border) / 0.35);
}
.markdown-preview :deep(pre) {
  padding: 12px;
  border-radius: 8px;
  background: rgb(var(--color-border) / 0.25);
  overflow-x: auto;
  margin-bottom: 0.8em;
}
.markdown-preview :deep(blockquote) {
  border-left: 3px solid rgb(var(--color-accent));
  padding-left: 10px;
  color: rgb(var(--color-text-secondary));
  margin-bottom: 0.7em;
}
.markdown-preview :deep(a) {
  color: rgb(var(--color-accent));
  text-decoration: underline;
}
.markdown-preview :deep(.countdown-badge) {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 9999px;
  font-size: 0.82em;
  font-weight: 600;
  background: rgb(var(--color-accent) / 0.16);
  color: rgb(var(--color-accent));
}
.markdown-preview :deep(.countdown-today) {
  background: rgba(245, 158, 11, 0.2);
  color: #d97706;
}
.markdown-preview :deep(.countdown-past) {
  background: rgb(var(--color-border) / 0.45);
  color: rgb(var(--color-text-muted));
}
</style>
