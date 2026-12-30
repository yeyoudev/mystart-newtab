import { defineStore } from "pinia";
import { ref, computed } from "vue";
import type { LocaleCode, NoteItem } from "@/types";
import { getNotes, saveNotes, generateId } from "@/utils/storage";
import { resolveCountdownPlainText } from "@/utils/countdown";
import { useSettingsStore } from "./settings";

export const useNotesStore = defineStore("notes", () => {
  const notes = ref<NoteItem[]>([]);
  const selectedNoteId = ref<string | null>(null);
  const isInitialized = ref(false);

  const settingsStore = useSettingsStore();

  const maxPinnedNotes = computed(() => Math.max(1, settingsStore.settings.maxPinnedNotes || 3));

  const selectedNote = computed(() => {
    if (!selectedNoteId.value) return null;
    return notes.value.find(note => note.id === selectedNoteId.value) || null;
  });

  const sortedNotes = computed(() => {
    return [...notes.value].sort((a, b) => {
      if (typeof a.order === "number" && typeof b.order === "number") {
        return a.order - b.order;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  });

  const pinnedNotes = computed(() => sortedNotes.value.filter(note => note.isPinned));
  const pinnedCount = computed(() => pinnedNotes.value.length);
  const canPin = computed(() => pinnedCount.value < maxPinnedNotes.value);

  async function init() {
    if (isInitialized.value) return;
    notes.value = await getNotes();
    isInitialized.value = true;
  }

  async function reload() {
    notes.value = await getNotes();
    isInitialized.value = true;
  }

  async function persist() {
    await saveNotes(notes.value);
  }

  async function addNote(content = ""): Promise<NoteItem> {
    const now = new Date().toISOString();
    const minOrder = notes.value.reduce((min, n, i) => Math.min(min, typeof n.order === "number" ? n.order : i), 0);
    const newNote: NoteItem = {
      id: generateId(),
      content,
      createdAt: now,
      updatedAt: now,
      isPinned: false,
      order: minOrder - 1,
    };
    notes.value.unshift(newNote);
    await persist();
    return newNote;
  }

  async function updateNote(id: string, content: string) {
    const note = notes.value.find(n => n.id === id);
    if (!note || note.content === content) return;
    note.content = content;
    note.updatedAt = new Date().toISOString();
    await persist();
  }

  async function deleteNote(id: string) {
    await deleteNotes([id]);
  }

  async function deleteNotes(ids: string[]) {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    notes.value = notes.value.filter(n => !idSet.has(n.id));
    if (selectedNoteId.value && idSet.has(selectedNoteId.value)) {
      selectedNoteId.value = null;
    }
    await persist();
  }

  async function reorderNotes(newOrder: NoteItem[]) {
    const map = new Map(notes.value.map(n => [n.id, n]));
    const updated: NoteItem[] = [];
    newOrder.forEach((n, index) => {
      const existing = map.get(n.id);
      if (existing) {
        existing.order = index;
        updated.push(existing);
      }
    });
    notes.value = updated;
    await persist();
  }

  async function togglePin(id: string): Promise<boolean> {
    const note = notes.value.find(n => n.id === id);
    if (!note) return false;
    if (!note.isPinned && !canPin.value) {
      return false;
    }
    note.isPinned = !note.isPinned;
    note.updatedAt = new Date().toISOString();
    await persist();
    return true;
  }

  async function unpin(id: string) {
    const note = notes.value.find(n => n.id === id);
    if (note && note.isPinned) {
      note.isPinned = false;
      note.updatedAt = new Date().toISOString();
      await persist();
    }
  }

  function selectNote(id: string | null) {
    selectedNoteId.value = id;
  }

  function getNotePreview(note: NoteItem, emptyLabel = ""): string {
    const raw = note.content.trim();
    if (!raw) return emptyLabel;
    const locale = settingsStore.settings.language as LocaleCode;
    const firstLine = resolveCountdownPlainText(raw.split("\n")[0], locale);
    return firstLine.length > 50 ? firstLine.slice(0, 50) + "..." : firstLine || emptyLabel;
  }

  function formatDate(dateString: string): string {
    const date = new Date(dateString);
    const now = new Date();
    const locale = settingsStore.settings.language || "zh-CN";
    const isToday = date.toDateString() === now.toDateString();

    if (isToday) {
      return date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
    }
    return date.toLocaleDateString(locale, {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return {
    notes,
    selectedNoteId,
    selectedNote,
    pinnedNotes,
    sortedNotes,
    pinnedCount,
    canPin,
    maxPinnedNotes,
    isInitialized,
    init,
    reload,
    addNote,
    updateNote,
    deleteNote,
    deleteNotes,
    reorderNotes,
    togglePin,
    unpin,
    selectNote,
    getNotePreview,
    formatDate,
  };
});
