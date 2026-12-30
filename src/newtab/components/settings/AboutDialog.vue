<script setup lang="ts">
import { computed } from "vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "vue-i18n";
import { BRAND } from "@/config/brand";
import SettingsDialog from "./SettingsDialog.vue";

const { t } = useI18n();
const emit = defineEmits<{ (e: "close"): void }>();

const version = BRAND.version;
const links = computed(() =>
  [
    BRAND.repoUrl ? { label: t("about.github"), icon: "ri:github-fill", url: BRAND.repoUrl } : null,
    BRAND.feedbackUrl ? { label: t("about.feedback"), icon: "ri:feedback-line", url: BRAND.feedbackUrl } : null,
  ].filter(Boolean) as Array<{ label: string; icon: string; url: string }>
);
</script>

<template>
  <SettingsDialog :title="t('about.title')" :show-large-title="false" :show-search="false" @close="emit('close')">
    <div class="text-center py-4">
      <div class="flex items-center justify-center w-20 h-20 mx-auto mb-4 shadow-lg rounded-2xl logo-bg">
        <Icon icon="ri:compass-3-line" class="w-10 h-10 text-white" />
      </div>

      <h2 class="mb-1 text-xl font-semibold text-primary">{{ t("about.appName") }}</h2>
      <p class="mb-4 text-sm text-muted">{{ t("about.version") }} {{ version }}</p>
      <p class="mb-6 text-sm text-secondary max-w-md mx-auto">{{ t("about.description") }}</p>

      <div v-if="links.length > 0" class="flex justify-center gap-6 mb-6">
        <a
          v-for="link in links"
          :key="link.label"
          :href="link.url"
          target="_blank"
          rel="noopener noreferrer"
          class="flex flex-col items-center gap-1 transition-colors text-muted hover:text-accent"
        >
          <Icon :icon="link.icon" class="w-6 h-6" />
          <span class="text-xs">{{ link.label }}</span>
        </a>
      </div>

      <div class="mb-4 text-xs text-muted">{{ t("about.builtWith") }}</div>
      <p class="text-xs text-muted">© {{ new Date().getFullYear() }} {{ BRAND.name }}. MIT License.</p>
    </div>
  </SettingsDialog>
</template>

<style scoped>
@import "./settings-form.css";

.logo-bg {
  background: rgb(var(--color-accent));
}

.hover\:text-accent:hover {
  color: rgb(var(--color-accent));
}
</style>
