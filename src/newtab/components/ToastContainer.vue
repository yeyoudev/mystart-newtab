<script setup lang="ts">
import { Icon } from "@iconify/vue";
import { toastQueue } from "@/utils/toast";

const iconMap = {
  info: "ri:information-line",
  success: "ri:checkbox-circle-line",
  warning: "ri:alert-line",
  error: "ri:error-warning-line",
};
</script>

<template>
  <Teleport to="body">
    <div class="toast-stack" aria-live="polite">
      <TransitionGroup name="toast-item">
        <div v-for="toast in toastQueue" :key="toast.id" class="toast-pill" :class="`toast-${toast.type}`">
          <Icon :icon="iconMap[toast.type]" class="w-4 h-4 shrink-0" />
          <span>{{ toast.text }}</span>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9999;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}

.toast-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 9px 16px;
  border-radius: 9999px;
  font-size: 13px;
  font-weight: 500;
  color: #fff;
  background: rgba(24, 24, 24, 0.88);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
  max-width: 90vw;
}

.toast-success {
  background: rgba(22, 163, 74, 0.92);
}

.toast-warning {
  background: rgba(217, 119, 6, 0.92);
}

.toast-error {
  background: rgba(220, 38, 38, 0.92);
}

.toast-item-enter-active,
.toast-item-leave-active {
  transition: all 0.22s ease;
}

.toast-item-enter-from,
.toast-item-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.95);
}
</style>
