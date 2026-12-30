<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from "vue";
import { Icon } from "@iconify/vue";

export interface ContextMenuItem {
  id: string;
  label: string;
  icon?: string;
  danger?: boolean;
  disabled?: boolean;
  divider?: boolean;
  onClick?: () => void | Promise<void>;
}

const props = defineProps<{
  x: number;
  y: number;
  items: ContextMenuItem[];
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const menuRef = ref<HTMLDivElement | null>(null);
const offsetX = ref(0);
const offsetY = ref(0);

const stylePos = computed(() => ({
  left: `${props.x + offsetX.value}px`,
  top: `${props.y + offsetY.value}px`,
}));

function handleClick(item: ContextMenuItem) {
  if (item.disabled || item.divider) return;
  item.onClick?.();
  emit("close");
}

function handleOutside() {
  emit("close");
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === "Escape") emit("close");
}

onMounted(() => {
  if (menuRef.value) {
    const rect = menuRef.value.getBoundingClientRect();
    if (props.x + rect.width > window.innerWidth - 8) {
      offsetX.value = -rect.width;
    }
    if (props.y + rect.height > window.innerHeight - 8) {
      offsetY.value = -rect.height;
    }
  }
  setTimeout(() => {
    document.addEventListener("click", handleOutside);
    document.addEventListener("contextmenu", handleOutside);
    document.addEventListener("keydown", handleKeydown);
  }, 0);
});

onUnmounted(() => {
  document.removeEventListener("click", handleOutside);
  document.removeEventListener("contextmenu", handleOutside);
  document.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <Teleport to="body">
    <div
      ref="menuRef"
      class="context-menu"
      :style="stylePos"
      data-no-context
      @click.stop
      @contextmenu.prevent.stop
    >
      <template v-for="item in items" :key="item.id">
        <div v-if="item.divider" class="ctx-divider" />
        <button
          v-else
          type="button"
          class="ctx-item"
          :class="{ 'ctx-danger': item.danger, 'ctx-disabled': item.disabled }"
          :disabled="item.disabled"
          @click="handleClick(item)"
        >
          <Icon v-if="item.icon" :icon="item.icon" class="w-4 h-4 shrink-0 opacity-80" />
          <span class="truncate">{{ item.label }}</span>
        </button>
      </template>
    </div>
  </Teleport>
</template>

<style scoped>
.context-menu {
  position: fixed;
  z-index: 9000;
  min-width: 170px;
  max-width: 260px;
  padding: 5px;
  border-radius: 12px;
  background: rgb(var(--dropdown-bg) / 0.96);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgb(var(--color-border) / 0.5);
  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.22);
}

.ctx-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  font-size: 13px;
  text-align: left;
  border-radius: 8px;
  color: rgb(var(--color-text));
  transition: background-color 0.12s ease;
}

.ctx-item:hover:not(:disabled) {
  background: rgb(var(--color-border) / 0.3);
}

.ctx-danger {
  color: rgb(var(--color-danger));
}

.ctx-danger:hover:not(:disabled) {
  background: rgb(var(--color-danger) / 0.12);
}

.ctx-disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.ctx-divider {
  height: 1px;
  margin: 4px 6px;
  background: rgb(var(--color-border) / 0.4);
}
</style>
