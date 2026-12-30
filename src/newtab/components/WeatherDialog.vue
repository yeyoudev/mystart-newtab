<script setup lang="ts">
import { ref, computed } from "vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "vue-i18n";
import { useWeatherStore, weatherCodeToIcon, type GeoCityOption } from "@/stores/weather";
import { useSettingsStore } from "@/stores/settings";

const { t } = useI18n();
const weatherStore = useWeatherStore();
const settingsStore = useSettingsStore();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const cityQuery = ref("");
const cityResults = ref<GeoCityOption[]>([]);
const searching = ref(false);

const weekRange = computed(() => {
  const daily = weatherStore.data?.daily || [];
  if (daily.length === 0) return { min: 0, max: 1 };
  const min = Math.min(...daily.map(d => d.tempMin));
  const max = Math.max(...daily.map(d => d.tempMax));
  return { min, max: Math.max(max, min + 1) };
});

function rangeStyle(dMin: number, dMax: number) {
  const span = weekRange.value.max - weekRange.value.min;
  const left = ((dMin - weekRange.value.min) / span) * 100;
  const width = Math.max(8, ((dMax - dMin) / span) * 100);
  return { left: `${left}%`, width: `${width}%` };
}

function formatDay(dateStr: string, idx: number): string {
  if (idx === 0) return t("weather.today");
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString(settingsStore.settings.language, { weekday: "short", month: "numeric", day: "numeric" });
}

async function handleCitySearch() {
  if (!cityQuery.value.trim()) {
    cityResults.value = [];
    return;
  }
  searching.value = true;
  try {
    cityResults.value = await weatherStore.searchCities(cityQuery.value);
  } finally {
    searching.value = false;
  }
}

async function selectCity(city: GeoCityOption) {
  cityResults.value = [];
  cityQuery.value = "";
  await weatherStore.setCity(city);
}

async function useAutoLocation() {
  cityResults.value = [];
  cityQuery.value = "";
  await weatherStore.clearCity();
}
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" data-no-context @click.self="emit('close')">
    <div class="weather-card" @click.stop>
      <!-- Header -->
      <div class="flex items-center justify-between gap-2 pb-3 border-b border-color">
        <div class="flex items-center gap-2 min-w-0">
          <Icon icon="ri:map-pin-line" class="w-4 h-4 text-accent shrink-0" />
          <h2 class="text-base font-semibold text-primary truncate">
            {{ weatherStore.data?.city || t("weather.title") }}
          </h2>
        </div>
        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="icon-action-btn"
            :title="t('weather.refresh')"
            @click="weatherStore.fetchWeather(true)"
          >
            <Icon icon="ri:refresh-line" class="w-4 h-4" :class="{ 'animate-spin': weatherStore.loading }" />
          </button>
          <button type="button" class="icon-action-btn" :title="t('common.close')" @click="emit('close')">
            <Icon icon="ri:close-line" class="w-5 h-5" />
          </button>
        </div>
      </div>

      <!-- City search -->
      <div class="relative mt-3 mb-4">
        <div class="flex gap-2">
          <input
            v-model="cityQuery"
            type="text"
            class="flex-1 px-3 py-1.5 text-sm rounded-lg city-input"
            :placeholder="t('weather.searchCity')"
            @keyup.enter="handleCitySearch"
          />
          <button type="button" class="px-3 py-1.5 text-xs rounded-lg city-btn" @click="handleCitySearch">
            {{ t("common.search") }}
          </button>
          <button type="button" class="px-3 py-1.5 text-xs rounded-lg city-btn" @click="useAutoLocation">
            {{ t("weather.autoLocation") }}
          </button>
        </div>

        <div v-if="cityResults.length > 0" class="city-results">
          <button
            v-for="city in cityResults"
            :key="`${city.latitude}-${city.longitude}`"
            type="button"
            class="city-result-item"
            @click="selectCity(city)"
          >
            <span class="font-medium">{{ city.name }}</span>
            <span class="text-xs text-muted">{{ [city.admin1, city.country].filter(Boolean).join(", ") }}</span>
          </button>
        </div>
      </div>

      <!-- Content -->
      <div v-if="weatherStore.data" class="space-y-4 overflow-y-auto flex-1 pr-1">
        <!-- Current -->
        <div class="flex items-center justify-between p-4 rounded-2xl metric-surface">
          <div class="flex items-center gap-4">
            <Icon
              :icon="weatherCodeToIcon(weatherStore.data.current.weatherCode, weatherStore.data.current.isDay)"
              class="w-12 h-12 text-accent"
            />
            <div>
              <div class="text-4xl font-bold text-primary">{{ weatherStore.data.current.temp }}°</div>
              <div class="text-xs text-muted">
                {{ t("weather.feelsLike") }} {{ weatherStore.data.current.apparentTemp }}°
              </div>
            </div>
          </div>
          <div v-if="weatherStore.data.current.aqi !== null" class="text-right">
            <div class="text-xs text-muted">{{ t("weather.aqi") }}</div>
            <div class="text-lg font-semibold text-primary">{{ weatherStore.data.current.aqi }}</div>
            <div v-if="weatherStore.data.current.pm25 !== null" class="text-[11px] text-muted">
              PM2.5: {{ weatherStore.data.current.pm25 }}
            </div>
          </div>
        </div>

        <!-- 24h Hourly -->
        <div>
          <h3 class="text-xs font-semibold text-muted mb-2">{{ t("weather.hourlyTitle") }}</h3>
          <div class="flex gap-2 overflow-x-auto pb-2 hourly-strip">
            <div v-for="h in weatherStore.data.hourly" :key="h.time" class="hourly-item">
              <span class="text-[11px] text-muted">{{ h.time.slice(11, 16) }}</span>
              <Icon :icon="weatherCodeToIcon(h.weatherCode)" class="w-5 h-5 text-secondary" />
              <span class="text-sm font-medium text-primary">{{ h.temp }}°</span>
              <span class="text-[10px] text-accent">{{ h.precipitationProb }}%</span>
            </div>
          </div>
        </div>

        <!-- 10-day forecast -->
        <div>
          <h3 class="text-xs font-semibold text-muted mb-2">{{ t("weather.dailyTitle") }}</h3>
          <div class="space-y-1.5 p-3 rounded-2xl metric-surface">
            <div v-for="(d, idx) in weatherStore.data.daily" :key="d.date" class="flex items-center gap-3 text-xs">
              <span class="w-20 text-secondary shrink-0">{{ formatDay(d.date, idx) }}</span>
              <Icon :icon="weatherCodeToIcon(d.weatherCode)" class="w-4 h-4 text-accent shrink-0" />
              <span class="w-8 text-muted text-right shrink-0">{{ d.tempMin }}°</span>
              <div class="flex-1 h-1.5 rounded-full range-track relative">
                <div class="absolute h-full rounded-full range-fill" :style="rangeStyle(d.tempMin, d.tempMax)" />
              </div>
              <span class="w-8 text-primary font-medium shrink-0">{{ d.tempMax }}°</span>
            </div>
          </div>
        </div>

        <!-- Detail metrics grid -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div class="detail-tile">
            <span class="detail-label">{{ t("weather.humidity") }}</span>
            <span class="detail-val">{{ weatherStore.data.current.humidity }}%</span>
          </div>
          <div class="detail-tile">
            <span class="detail-label">{{ t("weather.precipitation") }}</span>
            <span class="detail-val">{{ weatherStore.data.current.precipitation }} mm</span>
          </div>
          <div class="detail-tile">
            <span class="detail-label">{{ t("weather.wind") }}</span>
            <span class="detail-val">{{ weatherStore.data.current.windSpeed }} km/h</span>
          </div>
          <div class="detail-tile">
            <span class="detail-label">{{ t("weather.gust") }}</span>
            <span class="detail-val">{{ weatherStore.data.current.windGusts }} km/h</span>
          </div>
          <div class="detail-tile">
            <span class="detail-label">{{ t("weather.pressure") }}</span>
            <span class="detail-val">{{ weatherStore.data.current.pressure }} hPa</span>
          </div>
          <div class="detail-tile">
            <span class="detail-label">{{ t("weather.visibility") }}</span>
            <span class="detail-val">
              {{ weatherStore.data.current.visibility !== null ? `${weatherStore.data.current.visibility} km` : "--" }}
            </span>
          </div>
          <div class="detail-tile">
            <span class="detail-label">{{ t("weather.uv") }}</span>
            <span class="detail-val">{{ weatherStore.data.current.uvIndex ?? "--" }}</span>
          </div>
          <div class="detail-tile">
            <span class="detail-label">{{ t("weather.sunrise") }} / {{ t("weather.sunset") }}</span>
            <span class="detail-val text-xs">{{ weatherStore.data.current.sunrise }} / {{ weatherStore.data.current.sunset }}</span>
          </div>
        </div>

        <p class="text-[11px] text-muted text-center pb-1">{{ t("weather.poweredBy") }}</p>
      </div>

      <div v-else-if="weatherStore.loading" class="flex-1 flex items-center justify-center py-12 text-muted">
        <Icon icon="ri:loader-4-line" class="w-6 h-6 animate-spin mr-2" />
        <span>{{ t("common.loading") }}</span>
      </div>

      <div v-else class="flex-1 flex items-center justify-center py-12 text-sm text-muted text-center">
        {{ t("weather.loadFailed") }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.weather-card {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 580px;
  max-height: 85vh;
  padding: 20px;
  border-radius: 20px;
  background: rgb(var(--dialog-bg));
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
}

.border-color { border-color: rgb(var(--color-border) / 0.35); }
.text-primary { color: rgb(var(--color-text)); }
.text-secondary { color: rgb(var(--color-text-secondary)); }
.text-muted { color: rgb(var(--color-text-muted)); }
.text-accent { color: rgb(var(--color-accent)); }

.icon-action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 9999px;
  color: rgb(var(--color-text-muted));
}
.icon-action-btn:hover {
  background: rgb(var(--color-border) / 0.3);
  color: rgb(var(--color-text));
}

.city-input {
  background: rgb(var(--dialog-item-bg));
  border: 1px solid rgb(var(--color-border) / 0.5);
  color: rgb(var(--color-text));
}
.city-btn {
  background: rgb(var(--color-border) / 0.25);
  color: rgb(var(--color-text-secondary));
  white-space: nowrap;
}
.city-btn:hover {
  background: rgb(var(--color-accent) / 0.16);
  color: rgb(var(--color-accent));
}

.city-results {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(100% + 4px);
  z-index: 20;
  border-radius: 12px;
  padding: 4px;
  background: rgb(var(--dropdown-bg));
  border: 1px solid rgb(var(--color-border) / 0.5);
  box-shadow: var(--shadow-lg);
}
.city-result-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 13px;
  color: rgb(var(--color-text));
}
.city-result-item:hover {
  background: var(--hover-bg);
}

.metric-surface {
  background: rgb(var(--dialog-item-bg));
}

.hourly-strip {
  scrollbar-width: thin;
}
.hourly-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 56px;
  padding: 8px 6px;
  border-radius: 12px;
  background: rgb(var(--dialog-item-bg));
}

.range-track {
  background: rgb(var(--color-border) / 0.35);
}
.range-fill {
  background: linear-gradient(90deg, #60a5fa, rgb(var(--color-accent)), #f59e0b);
}

.detail-tile {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgb(var(--dialog-item-bg));
}
.detail-label {
  font-size: 11px;
  color: rgb(var(--color-text-muted));
}
.detail-val {
  font-size: 14px;
  font-weight: 600;
  color: rgb(var(--color-text));
}
</style>
