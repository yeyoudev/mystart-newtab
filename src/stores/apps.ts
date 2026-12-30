import { defineStore } from "pinia";
import { ref, computed } from "vue";
import type { AppItem } from "@/types";
import { getApps, saveApps, generateId, getDefaultApps } from "@/utils/storage";

export const useAppsStore = defineStore("apps", () => {
  const apps = ref<AppItem[]>([]);

  const dockApps = computed(() =>
    [...apps.value]
      .filter(app => app.isInDock && app.itemType !== "folder")
      .sort((a, b) => (a.dockOrder ?? a.order) - (b.dockOrder ?? b.order))
  );

  const allApps = computed(() => [...apps.value].sort((a, b) => a.order - b.order));

  /** Flatten top-level apps and folder children for search matching */
  const flatShortcuts = computed(() => {
    const list: AppItem[] = [];
    for (const item of apps.value) {
      if (item.itemType === "folder" && Array.isArray(item.children)) {
        list.push(...item.children);
      } else {
        list.push(item);
      }
    }
    return list;
  });

  async function init() {
    apps.value = await getApps();
  }

  function nextDockOrder(): number {
    const maxOrder = Math.max(...apps.value.filter(a => a.isInDock).map(a => a.dockOrder ?? -1), -1);
    return maxOrder + 1;
  }

  async function persist() {
    await saveApps(apps.value);
  }

  async function addApp(app: Omit<AppItem, "id" | "order">, targetFolderId?: string | null) {
    const newApp: AppItem = {
      ...app,
      id: generateId(),
      itemType: "app",
      order: apps.value.length,
      dockOrder: app.isInDock ? nextDockOrder() : undefined,
    };

    if (targetFolderId) {
      const folder = apps.value.find(a => a.id === targetFolderId && a.itemType === "folder");
      if (folder) {
        if (!folder.children) folder.children = [];
        newApp.order = folder.children.length;
        newApp.isInDock = false;
        folder.children.push(newApp);
        await persist();
        return newApp;
      }
    }

    apps.value.push(newApp);
    await persist();
    return newApp;
  }

  async function addFolder(name: string, initialAppIds: string[] = []): Promise<AppItem> {
    const children: AppItem[] = [];
    if (initialAppIds.length > 0) {
      const remaining: AppItem[] = [];
      for (const item of apps.value) {
        if (item.itemType !== "folder" && initialAppIds.includes(item.id)) {
          children.push({ ...item, isInDock: false, order: children.length });
        } else {
          remaining.push(item);
        }
      }
      apps.value = remaining;
    }

    const folder: AppItem = {
      id: generateId(),
      name: name.trim() || "Folder",
      url: "#folder",
      icon: "ri:folder-line",
      iconType: "iconify",
      isInDock: false,
      itemType: "folder",
      children,
      order: apps.value.length,
    };
    apps.value.push(folder);
    apps.value.forEach((a, i) => (a.order = i));
    await persist();
    return folder;
  }

  async function updateApp(id: string, updates: Partial<AppItem>, folderId?: string | null) {
    if (folderId) {
      const folder = apps.value.find(a => a.id === folderId && a.itemType === "folder");
      if (folder?.children) {
        const idx = folder.children.findIndex(c => c.id === id);
        if (idx !== -1) {
          folder.children[idx] = { ...folder.children[idx], ...updates };
          await persist();
        }
      }
      return;
    }

    const index = apps.value.findIndex(app => app.id === id);
    if (index !== -1) {
      const prev = apps.value[index];
      const resolvedDockOrder =
        updates.isInDock === true && !prev.isInDock && prev.dockOrder === undefined
          ? nextDockOrder()
          : prev.dockOrder;
      apps.value[index] = { ...prev, ...updates, dockOrder: resolvedDockOrder };
      await persist();
    }
  }

  async function renameFolder(folderId: string, name: string) {
    const folder = apps.value.find(a => a.id === folderId && a.itemType === "folder");
    if (folder && name.trim()) {
      folder.name = name.trim();
      await persist();
    }
  }

  async function moveAppToFolder(appId: string, folderId: string) {
    const idx = apps.value.findIndex(a => a.id === appId && a.itemType !== "folder");
    const folder = apps.value.find(a => a.id === folderId && a.itemType === "folder");
    if (idx === -1 || !folder) return;

    const [item] = apps.value.splice(idx, 1);
    if (!folder.children) folder.children = [];
    folder.children.push({ ...item, isInDock: false, order: folder.children.length });
    apps.value.forEach((a, i) => (a.order = i));
    await persist();
  }

  async function moveAppOutOfFolder(appId: string, folderId: string) {
    const folder = apps.value.find(a => a.id === folderId && a.itemType === "folder");
    if (!folder?.children) return;
    const idx = folder.children.findIndex(c => c.id === appId);
    if (idx === -1) return;

    const [item] = folder.children.splice(idx, 1);
    folder.children.forEach((c, i) => (c.order = i));
    apps.value.push({ ...item, order: apps.value.length });
    await persist();
  }

  async function dissolveFolder(folderId: string) {
    const idx = apps.value.findIndex(a => a.id === folderId && a.itemType === "folder");
    if (idx === -1) return;
    const [folder] = apps.value.splice(idx, 1);
    const children = folder.children || [];
    apps.value.splice(idx, 0, ...children);
    apps.value.forEach((a, i) => (a.order = i));
    await persist();
  }

  async function reorderFolderChildren(folderId: string, children: AppItem[]) {
    const folder = apps.value.find(a => a.id === folderId && a.itemType === "folder");
    if (!folder) return;
    folder.children = children.map((c, idx) => ({ ...c, order: idx }));
    await persist();
  }

  async function deleteApp(id: string, folderId?: string | null) {
    if (folderId) {
      const folder = apps.value.find(a => a.id === folderId && a.itemType === "folder");
      if (folder?.children) {
        folder.children = folder.children.filter(c => c.id !== id);
        folder.children.forEach((c, i) => (c.order = i));
        await persist();
      }
      return;
    }

    apps.value = apps.value.filter(app => app.id !== id);
    apps.value.forEach((a, i) => (a.order = i));
    await persist();
  }

  async function reorderApps(newOrder: AppItem[]) {
    apps.value = newOrder.map((app, index) => ({ ...app, order: index }));
    await persist();
  }

  async function toggleDock(id: string) {
    const app = apps.value.find(a => a.id === id && a.itemType !== "folder");
    if (!app) return;
    app.isInDock = !app.isInDock;
    if (app.isInDock && app.dockOrder === undefined) {
      app.dockOrder = nextDockOrder();
    }
    await persist();
  }

  async function moveToDock(id: string) {
    const app = apps.value.find(a => a.id === id && a.itemType !== "folder");
    if (!app || app.isInDock) return;
    app.isInDock = true;
    app.dockOrder = nextDockOrder();
    await persist();
  }

  async function removeFromDock(id: string) {
    const app = apps.value.find(a => a.id === id);
    if (!app || !app.isInDock) return;
    app.isInDock = false;
    await persist();
  }

  async function reorderDockApps(newOrder: AppItem[]) {
    const appMap = new Map(apps.value.map(app => [app.id, app]));
    newOrder.forEach((app, index) => {
      const existing = appMap.get(app.id);
      if (existing && existing.isInDock) {
        existing.dockOrder = index;
      }
    });
    await persist();
  }

  async function resetToDefault() {
    apps.value = getDefaultApps();
    await persist();
  }

  return {
    apps,
    dockApps,
    allApps,
    flatShortcuts,
    init,
    addApp,
    addFolder,
    updateApp,
    renameFolder,
    moveAppToFolder,
    moveAppOutOfFolder,
    dissolveFolder,
    reorderFolderChildren,
    deleteApp,
    reorderApps,
    toggleDock,
    moveToDock,
    removeFromDock,
    reorderDockApps,
    resetToDefault,
  };
});
