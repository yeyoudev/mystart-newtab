<script setup lang="ts">
import { onMounted, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useWeatherStore, weatherCodeToIcon } from "@/stores/weather";
import { useSettingsStore } from "@/stores/settings";

const weatherStore = useWeatherStore();
const settingsStore = useSettingsStore();

const emit = defineEmits<{
  (e: "open"): void;
}>();

onMounted(() => {
  if (settingsStore.settings.showWeather) {
    weatherStore.fetchWeather();
  }
});

watch(
  () => settingsStore.settings.showWeather,
  enabled => {
    if (enabled) weatherStore.fetchWeather();
  }
);
</script>

<template>
  <button
    v-if="settingsStore.settings.showWeather"
    type="button"
    class="weather-pill"
    data-no-context
    @click.stop="emit('open')"
  >
    <Icon
      :icon="
        weatherStore.data
          ? weatherCodeToIcon(weatherStore.data.current.weatherCode, weatherStore.data.current.isDay)
          : weatherStore.loading
          ? 'ri:loader-4-line'
          : 'ri:cloudy-line'
      "
      class="w-4 h-4"
      :class="{ 'animate-spin': weatherStore.loading && !weatherStore.data }"
    />
    <span v-if="weatherStore.data">{{ weatherStore.data.current.temp }}°</span>
    <span v-else>--°</span>
  </button>
</template>

<style scoped>
.weather-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 36px;
  padding: 0 12px;
  border-radius: 9999px;
  color: rgba(255, 255, 255, 0.92);
  font-size: 13.5px;
  font-weight: 500;
  background: rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  transition: background-color 0.2s ease;
}

.weather-pill:hover {
  background: rgba(255, 255, 255, 0.24);
}
</style>
