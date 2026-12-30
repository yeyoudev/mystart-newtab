<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from "vue";
import { useSettingsStore } from "@/stores/settings";

const settingsStore = useSettingsStore();
const canvasRef = ref<HTMLCanvasElement | null>(null);

interface Flake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  speedX: number;
  opacity: number;
  wobble: number;
}

let rafId: number | null = null;
let flakes: Flake[] = [];
let width = 0;
let height = 0;

function initFlakes() {
  const count = Math.min(85, Math.max(32, Math.floor((width * height) / 22000)));
  flakes = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 1 + Math.random() * 2.8,
    speedY: 0.4 + Math.random() * 1.1,
    speedX: -0.25 + Math.random() * 0.5,
    opacity: 0.25 + Math.random() * 0.55,
    wobble: Math.random() * Math.PI * 2,
  }));
}

function resize() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
  initFlakes();
}

function stopLoop() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function draw() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);

  for (const f of flakes) {
    f.wobble += 0.015;
    f.y += f.speedY;
    f.x += f.speedX + Math.sin(f.wobble) * 0.25;

    if (f.y > height + 6) {
      f.y = -6;
      f.x = Math.random() * width;
    }
    if (f.x > width + 6) f.x = -6;
    if (f.x < -6) f.x = width + 6;

    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity})`;
    ctx.fill();
  }

  rafId = requestAnimationFrame(draw);
}

function syncState() {
  stopLoop();
  const active =
    settingsStore.settings.winterEffect &&
    !settingsStore.settings.smoothMode &&
    !settingsStore.settings.reduceMotion;

  if (active && canvasRef.value) {
    resize();
    draw();
  }
}

watch(
  () => [
    settingsStore.settings.winterEffect,
    settingsStore.settings.smoothMode,
    settingsStore.settings.reduceMotion,
  ],
  syncState
);

onMounted(() => {
  window.addEventListener("resize", resize);
  syncState();
});

onUnmounted(() => {
  stopLoop();
  window.removeEventListener("resize", resize);
});
</script>

<template>
  <canvas
    v-show="settingsStore.settings.winterEffect && !settingsStore.settings.smoothMode && !settingsStore.settings.reduceMotion"
    ref="canvasRef"
    class="snow-canvas"
    aria-hidden="true"
  />
</template>

<style scoped>
.snow-canvas {
  position: fixed;
  inset: 0;
  z-index: 2;
  pointer-events: none;
}
</style>
