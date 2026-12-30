<script setup lang="ts">
import { ref, computed } from "vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "vue-i18n";
import { useSettingsStore } from "@/stores/settings";

const { t } = useI18n();
const settingsStore = useSettingsStore();

const props = withDefaults(
  defineProps<{
    title: string;
    showLargeTitle?: boolean;
    showSearch?: boolean;
    searchPlaceholder?: string;
  }>(),
  {
    showLargeTitle: true,
    showSearch: false,
    searchPlaceholder: "",
  }
);

const emit = defineEmits<{
  (e: "close"): void;
}>();

const searchQuery = defineModel<string>("searchQuery", { default: "" });
const scrollTop = ref(0);

const titleFadeThreshold = 56;
const largeTitleOpacity = computed(() =>
  !props.showLargeTitle ? 0 : Math.max(0, 1 - scrollTop.value / titleFadeThreshold)
);
const headerTitleOpacity = computed(() =>
  !props.showLargeTitle ? 1 : Math.min(1, scrollTop.value / titleFadeThreshold)
);

function handleScroll(e: Event) {
  scrollTop.value = (e.target as HTMLElement).scrollTop;
}
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center dialog-backdrop dialog-perspective"
    data-no-context
    @click.self="emit('close')"
  >
    <div
      :class="[
        'relative w-full h-full shadow-2xl dialog-bg sm:rounded-2xl overflow-hidden flex flex-col dialog-card sm:w-[620px] sm:h-[540px]',
        { 'no-tilt': settingsStore.settings.reduceMotion },
      ]"
      @click.stop
    >
      <div class="relative flex items-center justify-center h-12 px-5 border-b shrink-0 border-color">
        <h2 class="text-sm font-semibold transition-opacity duration-200 text-primary" :style="{ opacity: headerTitleOpacity }">
          {{ title }}
        </h2>
        <button
          type="button"
          class="absolute top-0 right-0 flex items-center justify-end w-16 h-12 pr-3 close-trigger-zone"
          :title="t('common.close')"
          @click="emit('close')"
        >
          <span class="flex items-center justify-center rounded-full close-button w-8 h-8 text-muted">
            <Icon icon="ri:close-line" class="w-5 h-5" />
          </span>
        </button>
      </div>

      <div class="flex-1 min-h-0 px-5 py-4 overflow-y-auto dialog-content" @scroll="handleScroll">
        <h1
          v-if="showLargeTitle"
          class="mb-4 text-xl font-bold transition-opacity duration-200 text-primary"
          :style="{ opacity: largeTitleOpacity }"
        >
          {{ title }}
        </h1>

        <div v-if="showSearch" class="mb-4">
          <input
            v-model="searchQuery"
            type="text"
            :placeholder="searchPlaceholder || t('generalSettings.searchPlaceholder')"
            class="w-full px-3 py-2 text-sm rounded-lg search-input text-secondary placeholder:text-muted focus:outline-none"
          />
        </div>

        <slot />
      </div>
    </div>
  </div>
</template>

<style scoped>
.dialog-perspective { perspective: 1200px; }
.dialog-backdrop { background-color: rgba(0, 0, 0, 0.42); }
.dialog-bg { background: rgb(var(--dialog-bg)); }
.text-primary { color: rgb(var(--color-text)); }
.text-secondary { color: rgb(var(--color-text-secondary)); }
.text-muted { color: rgb(var(--color-text-muted)); }
.border-color { border-color: rgb(var(--color-border) / 0.3); }
.close-button { background-color: rgb(var(--color-border) / 0.2); transition: all 0.2s ease; }
.close-trigger-zone:hover .close-button { background-color: rgb(var(--color-border) / 0.38); }
.search-input {
  background-color: rgba(128, 128, 128, 0.1);
  border: 1.5px solid transparent;
}
.search-input:focus {
  background-color: rgb(var(--dialog-item-bg));
  border-color: rgb(var(--color-accent));
}
</style>
