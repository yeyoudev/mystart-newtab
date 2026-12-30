<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "vue-i18n";
import { useNotesStore } from "@/stores/notes";
import { useSettingsStore } from "@/stores/settings";
import type { LocaleCode, NoteItem } from "@/types";
import { renderSafeMarkdown } from "@/utils/markdown";

const { t } = useI18n();

const emit = defineEmits<{
  (e: "open-notes", noteId?: string): void;
}>();

const notesStore = useNotesStore();
const settingsStore = useSettingsStore();

const showFullContent = computed(() => settingsStore.settings.showFullNote);
const renderedMap = ref<Record<string, string>>({});

async function refreshRendered() {
  if (!showFullContent.value) {
    renderedMap.value = {};
    return;
  }
  const locale = settingsStore.settings.language as LocaleCode;
  const next: Record<string, string> = {};
  for (const note of notesStore.pinnedNotes) {
    const truncated = note.content.length > 600 ? note.content.slice(0, 600) + "..." : note.content;
    next[note.id] = await renderSafeMarkdown(truncated || t("notes.emptyNote"), locale);
  }
  renderedMap.value = next;
}

watch(
  [() => notesStore.pinnedNotes, showFullContent, () => settingsStore.settings.language],
  refreshRendered,
  { immediate: true, deep: true }
);

function handleUnpin(e: MouseEvent, noteId: string) {
  e.stopPropagation();
  notesStore.unpin(noteId);
}

function previewText(note: NoteItem): string {
  return notesStore.getNotePreview(note, t("notes.emptyNote"));
}
</script>

<template>
  <div v-if="notesStore.pinnedNotes.length > 0" class="pinned-notes-container" data-no-context>
    <TransitionGroup name="pinned-note">
      <div
        v-for="note in notesStore.pinnedNotes"
        :key="note.id"
        class="pinned-note"
        :class="{ 'pinned-note-full': showFullContent }"
        @click="emit('open-notes', note.id)"
      >
        <button
          type="button"
          class="pinned-note-close"
          :title="t('notes.unpin')"
          @click="handleUnpin($event, note.id)"
        >
          <Icon icon="ri:close-line" class="w-3.5 h-3.5" />
        </button>

        <div class="pinned-note-content">
          <!-- Rendered HTML is sanitized through DOMPurify inside renderSafeMarkdown() -->
          <div
            v-if="showFullContent"
            class="pinned-markdown"
            v-html="renderedMap[note.id] || ''"
          />
          <p v-else class="pinned-note-text">{{ previewText(note) }}</p>
          <span class="pinned-note-date">{{ notesStore.formatDate(note.updatedAt) }}</span>
        </div>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.pinned-notes-container {
  position: absolute;
  top: 16px;
  left: 16px;
  z-index: 25;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 280px;
}

.pinned-note {
  position: relative;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 12px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

:global(.dark) .pinned-note {
  background: rgba(30, 30, 30, 0.9);
}

.pinned-note:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.18);
}

.pinned-note-close {
  position: absolute;
  top: -6px;
  right: -6px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  background: rgba(0, 0, 0, 0.65);
  color: #fff;
  border-radius: 50%;
  opacity: 0;
  transition: opacity 0.15s ease, background 0.15s ease;
}

.pinned-note:hover .pinned-note-close {
  opacity: 1;
}

.pinned-note-close:hover {
  background: rgba(239, 68, 68, 0.9);
}

.pinned-note-content {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pinned-note-text {
  font-size: 13px;
  line-height: 1.4;
  color: rgba(0, 0, 0, 0.85);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:global(.dark) .pinned-note-text {
  color: rgba(255, 255, 255, 0.9);
}

.pinned-markdown {
  font-size: 12.5px;
  line-height: 1.5;
  color: rgba(0, 0, 0, 0.88);
  max-height: 14em;
  overflow-y: auto;
  word-break: break-word;
}

:global(.dark) .pinned-markdown {
  color: rgba(255, 255, 255, 0.92);
}

.pinned-markdown :deep(p) {
  margin-bottom: 0.35em;
}

.pinned-markdown :deep(p:last-child) {
  margin-bottom: 0;
}

.pinned-markdown :deep(h1),
.pinned-markdown :deep(h2),
.pinned-markdown :deep(h3) {
  font-weight: 600;
  font-size: 1.05em;
  margin-bottom: 0.25em;
}

.pinned-markdown :deep(ul),
.pinned-markdown :deep(ol) {
  padding-left: 1.2em;
  list-style: disc;
  margin-bottom: 0.35em;
}

.pinned-markdown :deep(a) {
  color: rgb(var(--color-accent));
  text-decoration: underline;
}

.pinned-markdown :deep(code) {
  padding: 0.1em 0.3em;
  border-radius: 4px;
  background: rgba(128, 128, 128, 0.18);
}

.pinned-markdown :deep(.countdown-badge) {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 9999px;
  font-size: 0.85em;
  font-weight: 600;
  background: rgb(var(--color-accent) / 0.18);
  color: rgb(var(--color-accent));
}

.pinned-markdown :deep(.countdown-today) {
  background: rgba(245, 158, 11, 0.22);
  color: #d97706;
}

.pinned-markdown :deep(.countdown-past) {
  background: rgba(128, 128, 128, 0.22);
  color: rgba(128, 128, 128, 0.95);
}

.pinned-note-date {
  font-size: 11px;
  color: rgba(0, 0, 0, 0.45);
}

:global(.dark) .pinned-note-date {
  color: rgba(255, 255, 255, 0.5);
}

.pinned-note-enter-active,
.pinned-note-leave-active {
  transition: all 0.25s ease;
}

.pinned-note-enter-from,
.pinned-note-leave-to {
  opacity: 0;
  transform: translateX(-16px) scale(0.95);
}
</style>
