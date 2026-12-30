<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from "vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "vue-i18n";
import { useSettingsStore } from "@/stores/settings";

const { t } = useI18n();
const settingsStore = useSettingsStore();
const show = ref(false);
let showTimer: ReturnType<typeof setTimeout> | null = null;
let hideTimer: ReturnType<typeof setTimeout> | null = null;

const greeting = computed(() => {
  const hour = new Date().getHours();
  let textKey = "greeting.night";
  let icon = "ri:moon-clear-line";
  let color = "#6366f1";

  if (hour >= 5 && hour < 12) {
    textKey = "greeting.morning";
    icon = "ri:sun-line";
    color = "#f59e0b";
  } else if (hour >= 12 && hour < 14) {
    textKey = "greeting.noon";
    icon = "ri:sun-fill";
    color = "#f97316";
  } else if (hour >= 14 && hour < 18) {
    textKey = "greeting.afternoon";
    icon = "ri:cloudy-line";
    color = "#3b82f6";
  } else if (hour >= 18 && hour < 22) {
    textKey = "greeting.evening";
    icon = "ri:moon-line";
    color = "#8b5cf6";
  }

  let text = t(textKey);
  const username = settingsStore.settings.username.trim();
  if (username) {
    const separator = settingsStore.settings.language === "en" ? ", " : "，";
    text = `${text}${separator}${username}`;
  }
  return { text, icon, color };
});

onMounted(() => {
  const FLAG = "mystart_greeting_shown";
  if (!sessionStorage.getItem(FLAG)) {
    showTimer = setTimeout(() => {
      show.value = true;
      sessionStorage.setItem(FLAG, "true");
    }, 600);
    hideTimer = setTimeout(() => {
      show.value = false;
    }, 3600);
  }
});

onUnmounted(() => {
  if (showTimer) clearTimeout(showTimer);
  if (hideTimer) clearTimeout(hideTimer);
});
</script>

<template>
  <Transition name="toast">
    <div v-if="show" class="greeting-toast">
      <Icon :icon="greeting.icon" class="greeting-icon" :style="{ color: greeting.color }" />
      <span class="greeting-text">{{ greeting.text }}</span>
    </div>
  </Transition>
</template>

<style scoped>
.greeting-toast {
  position: fixed;
  top: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 100;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1.5rem;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-radius: 9999px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.14);
  color: rgb(var(--color-text));
  font-size: 0.875rem;
  font-weight: 500;
  user-select: none;
  pointer-events: none;
}

:global(.dark) .greeting-toast {
  background: rgba(30, 30, 30, 0.94);
}

.greeting-icon {
  width: 1.25rem;
  height: 1.25rem;
  flex-shrink: 0;
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-20px) scale(0.92);
}
</style>
