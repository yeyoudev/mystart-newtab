import { defineStore } from "pinia";
import { ref } from "vue";
import type { WeatherData } from "@/types";
import { getWeatherCache, saveWeatherCache } from "@/utils/storage";
import { useSettingsStore } from "./settings";

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

export interface GeoCityOption {
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

/** Map WMO weather codes from Open-Meteo to Remix Icon names */
export function weatherCodeToIcon(code: number, isDay = true): string {
  if (code === 0) return isDay ? "ri:sun-line" : "ri:moon-clear-line";
  if (code <= 2) return isDay ? "ri:sun-cloudy-line" : "ri:moon-cloudy-line";
  if (code === 3) return "ri:cloudy-line";
  if (code === 45 || code === 48) return "ri:mist-line";
  if (code >= 51 && code <= 67) return "ri:rainy-line";
  if (code >= 71 && code <= 77) return "ri:snowy-line";
  if (code >= 80 && code <= 82) return "ri:showers-line";
  if (code >= 85 && code <= 86) return "ri:snowy-fill";
  if (code >= 95) return "ri:thunderstorms-line";
  return "ri:cloudy-line";
}

export const useWeatherStore = defineStore("weather", () => {
  const data = ref<WeatherData | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  const settingsStore = useSettingsStore();

  async function detectLocationByIp(): Promise<{ city: string; lat: number; lon: number } | null> {
    try {
      const res = await fetch("https://get.geojs.io/v1/ip/geo.json");
      if (!res.ok) return null;
      const json = (await res.json()) as { city?: string; latitude?: string; longitude?: string };
      const lat = Number(json.latitude);
      const lon = Number(json.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
      return { city: json.city || "", lat, lon };
    } catch {
      return null;
    }
  }

  async function searchCities(query: string): Promise<GeoCityOption[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const lang = settingsStore.settings.language.startsWith("zh") ? "zh" : "en";
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=6&language=${lang}&format=json`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      results?: Array<{ name: string; country?: string; admin1?: string; latitude: number; longitude: number }>;
    };
    return (json.results || []).map(r => ({
      name: r.name,
      country: r.country || "",
      admin1: r.admin1,
      latitude: r.latitude,
      longitude: r.longitude,
    }));
  }

  async function fetchWeather(force = false) {
    if (!settingsStore.settings.showWeather && !force) return;

    if (!force) {
      const cached = await getWeatherCache();
      if (cached && Date.now() - cached.updatedAt < CACHE_TTL_MS) {
        data.value = cached;
        return;
      }
    }

    loading.value = true;
    error.value = null;

    try {
      let lat = settingsStore.settings.weatherLat;
      let lon = settingsStore.settings.weatherLon;
      let city = settingsStore.settings.weatherCity;

      if (lat === null || lon === null) {
        const ipLoc = await detectLocationByIp();
        if (!ipLoc) {
          throw new Error("Location unavailable");
        }
        lat = ipLoc.lat;
        lon = ipLoc.lon;
        city = city || ipLoc.city;
      }

      const forecastUrl =
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_gusts_10m` +
        `&hourly=temperature_2m,weather_code,precipitation_probability,visibility,uv_index` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset` +
        `&forecast_days=10&timezone=auto`;

      const aqiUrl =
        `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5`;

      const [forecastRes, aqiRes] = await Promise.all([
        fetch(forecastUrl),
        fetch(aqiUrl).catch(() => null),
      ]);

      if (!forecastRes.ok) {
        throw new Error(`Weather API error: ${forecastRes.status}`);
      }

      const f = (await forecastRes.json()) as {
        current: {
          time: string;
          temperature_2m: number;
          relative_humidity_2m: number;
          apparent_temperature: number;
          is_day: number;
          precipitation: number;
          weather_code: number;
          pressure_msl: number;
          wind_speed_10m: number;
          wind_gusts_10m: number;
        };
        hourly: {
          time: string[];
          temperature_2m: number[];
          weather_code: number[];
          precipitation_probability: number[];
          visibility?: number[];
          uv_index?: number[];
        };
        daily: {
          time: string[];
          weather_code: number[];
          temperature_2m_max: number[];
          temperature_2m_min: number[];
          precipitation_probability_max: number[];
          sunrise: string[];
          sunset: string[];
        };
      };

      let aqi: number | null = null;
      let pm25: number | null = null;
      if (aqiRes?.ok) {
        const aqiJson = (await aqiRes.json()) as { current?: { us_aqi?: number; pm2_5?: number } };
        aqi = aqiJson.current?.us_aqi ?? null;
        pm25 = aqiJson.current?.pm2_5 ?? null;
      }

      const currentHourKey = f.current.time.slice(0, 13);
      let startIdx = f.hourly.time.findIndex(t => t.startsWith(currentHourKey));
      if (startIdx < 0) startIdx = 0;

      const hourly = f.hourly.time.slice(startIdx, startIdx + 24).map((time, i) => {
        const idx = startIdx + i;
        return {
          time,
          temp: Math.round(f.hourly.temperature_2m[idx]),
          weatherCode: f.hourly.weather_code[idx],
          precipitationProb: f.hourly.precipitation_probability?.[idx] ?? 0,
        };
      });

      const daily = f.daily.time.slice(0, 10).map((date, idx) => ({
        date,
        weatherCode: f.daily.weather_code[idx],
        tempMax: Math.round(f.daily.temperature_2m_max[idx]),
        tempMin: Math.round(f.daily.temperature_2m_min[idx]),
        precipitationProb: f.daily.precipitation_probability_max?.[idx] ?? 0,
      }));

      const nextData: WeatherData = {
        city: city || `${lat.toFixed(1)}, ${lon.toFixed(1)}`,
        latitude: lat,
        longitude: lon,
        updatedAt: Date.now(),
        current: {
          temp: Math.round(f.current.temperature_2m),
          apparentTemp: Math.round(f.current.apparent_temperature),
          humidity: Math.round(f.current.relative_humidity_2m),
          precipitation: f.current.precipitation,
          weatherCode: f.current.weather_code,
          windSpeed: Math.round(f.current.wind_speed_10m),
          windGusts: Math.round(f.current.wind_gusts_10m),
          pressure: Math.round(f.current.pressure_msl),
          visibility:
            f.hourly.visibility && f.hourly.visibility[startIdx] !== undefined
              ? Math.round(f.hourly.visibility[startIdx] / 1000)
              : null,
          uvIndex:
            f.hourly.uv_index && f.hourly.uv_index[startIdx] !== undefined
              ? Math.round(f.hourly.uv_index[startIdx] * 10) / 10
              : null,
          isDay: f.current.is_day === 1,
          aqi,
          pm25: pm25 !== null ? Math.round(pm25 * 10) / 10 : null,
          sunrise: f.daily.sunrise?.[0]?.slice(11, 16) || "--:--",
          sunset: f.daily.sunset?.[0]?.slice(11, 16) || "--:--",
        },
        hourly,
        daily,
      };

      data.value = nextData;
      await saveWeatherCache(nextData);
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Failed to load weather";
    } finally {
      loading.value = false;
    }
  }

  async function setCity(city: GeoCityOption) {
    await settingsStore.updateSettings(
      {
        weatherCity: city.name,
        weatherLat: city.latitude,
        weatherLon: city.longitude,
      },
      true
    );
    await fetchWeather(true);
  }

  async function clearCity() {
    await settingsStore.updateSettings(
      {
        weatherCity: "",
        weatherLat: null,
        weatherLon: null,
      },
      true
    );
    await fetchWeather(true);
  }

  return {
    data,
    loading,
    error,
    searchCities,
    fetchWeather,
    setCity,
    clearCity,
  };
});
