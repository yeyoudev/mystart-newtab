<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "vue-i18n";
import { useSearchStore } from "@/stores/search";
import { useNotesStore } from "@/stores/notes";
import { showToast } from "@/utils/toast";

interface Poetry {
  content: string;
  origin: string;
}

const { t } = useI18n();
const searchStore = useSearchStore();
const notesStore = useNotesStore();

const poetries: Poetry[] = [
  { content: "满目山河空念远，落花风雨更伤春。", origin: "浣溪沙·一向年光有限身" },
  { content: "人生若只如初见，何事秋风悲画扇。", origin: "木兰词·拟古决绝词柬友" },
  { content: "山有木兮木有枝，心悦君兮君不知。", origin: "越人歌" },
  { content: "水光潋滟晴方好，山色空蒙雨亦奇。", origin: "饮湖上初晴后雨" },
  { content: "天意怜幽草，人间重晚晴。", origin: "晚晴" },
  { content: "曾经沧海难为水，除却巫山不是云。", origin: "离思五首·其四" },
  { content: "此情可待成追忆，只是当时已惘然。", origin: "锦瑟" },
  { content: "两情若是久长时，又岂在朝朝暮暮。", origin: "鹊桥仙·纤云弄巧" },
  { content: "春风得意马蹄疾，一日看尽长安花。", origin: "登科后" },
  { content: "海内存知己，天涯若比邻。", origin: "送杜少府之任蜀州" },
  { content: "但愿人长久，千里共婵娟。", origin: "水调歌头·明月几时有" },
  { content: "采菊东篱下，悠然见南山。", origin: "饮酒·其五" },
  { content: "会当凌绝顶，一览众山小。", origin: "望岳" },
  { content: "长风破浪会有时，直挂云帆济沧海。", origin: "行路难·其一" },
  { content: "天生我材必有用，千金散尽还复来。", origin: "将进酒" },
  { content: "桃李春风一杯酒，江湖夜雨十年灯。", origin: "寄黄几复" },
];

const currentPoetry = ref<Poetry>(poetries[0]);
const showOrigin = ref(false);
const isHovered = ref(false);
const showMenu = ref(false);
let menuCloseTimeout: ReturnType<typeof setTimeout> | null = null;

function getRandomPoetry() {
  let nextIdx = Math.floor(Math.random() * poetries.length);
  if (poetries.length > 1 && poetries[nextIdx].content === currentPoetry.value.content) {
    nextIdx = (nextIdx + 1) % poetries.length;
  }
  currentPoetry.value = poetries[nextIdx];
  showOrigin.value = false;
}

function handleQuoteClick() {
  if (!showOrigin.value) {
    showOrigin.value = true;
  } else {
    getRandomPoetry();
  }
}

function toggleMenu(e: MouseEvent) {
  e.stopPropagation();
  cancelCloseMenu();
  showMenu.value = !showMenu.value;
}

function closeMenu() {
  if (menuCloseTimeout) clearTimeout(menuCloseTimeout);
  menuCloseTimeout = setTimeout(() => {
    showMenu.value = false;
    menuCloseTimeout = null;
  }, 180);
}

function cancelCloseMenu() {
  if (menuCloseTimeout) {
    clearTimeout(menuCloseTimeout);
    menuCloseTimeout = null;
  }
}

async function copyPoetry(e: MouseEvent) {
  e.stopPropagation();
  const text = `${currentPoetry.value.content} —— ${currentPoetry.value.origin}`;
  try {
    await navigator.clipboard.writeText(text);
    showToast(t("common.copied"), "success");
  } catch {
    showToast(text, "info");
  }
  closeMenu();
}

function searchPoetry(e: MouseEvent) {
  e.stopPropagation();
  searchStore.search(currentPoetry.value.content);
  closeMenu();
}

async function savePoetryToNotes(e: MouseEvent) {
  e.stopPropagation();
  await notesStore.init();
  await notesStore.addNote(`> ${currentPoetry.value.content}\n\n—— ${currentPoetry.value.origin}`);
  showToast(t("poetry.savedToNotes"), "success");
  closeMenu();
}

defineExpose({ refresh: getRandomPoetry });

onMounted(() => {
  getRandomPoetry();
});

onUnmounted(() => {
  cancelCloseMenu();
});
</script>

<template>
  <div
    class="poetry-wrapper"
    data-poetry-area
    @mouseenter="
      isHovered = true;
      cancelCloseMenu();
    "
    @mouseleave="
      isHovered = false;
      closeMenu();
    "
    @mousedown.prevent
  >
    <div class="poetry-container" :class="{ 'poetry-hovered': isHovered }" @click="handleQuoteClick">
      <div class="poetry-content">「{{ currentPoetry.content }}」</div>
      <div class="poetry-origin" :class="{ 'origin-visible': showOrigin || isHovered }">
        —— {{ currentPoetry.origin }}
      </div>

      <Transition name="fade">
        <button v-if="isHovered" type="button" class="menu-btn" @click="toggleMenu">
          <Icon icon="ri:more-2-fill" class="w-4 h-4" />
        </button>
      </Transition>

      <Transition name="dropdown">
        <div v-if="showMenu" class="poetry-menu" @mouseenter="cancelCloseMenu" @mouseleave="closeMenu">
          <button type="button" class="menu-item" @click="copyPoetry">
            <Icon icon="ri:file-copy-line" class="w-4 h-4" />
            <span>{{ t("poetry.copy") }}</span>
          </button>
          <button type="button" class="menu-item" @click="searchPoetry">
            <Icon icon="ri:search-line" class="w-4 h-4" />
            <span>{{ t("poetry.search") }}</span>
          </button>
          <button type="button" class="menu-item" @click="savePoetryToNotes">
            <Icon icon="ri:sticky-note-add-line" class="w-4 h-4" />
            <span>{{ t("poetry.saveToNotes") }}</span>
          </button>
          <button type="button" class="menu-item" @click.stop="getRandomPoetry(); showMenu = false">
            <Icon icon="ri:refresh-line" class="w-4 h-4" />
            <span>{{ t("poetry.next") }}</span>
          </button>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.poetry-wrapper {
  position: relative;
}

.poetry-container {
  position: relative;
  text-align: center;
  cursor: pointer;
  user-select: none;
  color: rgba(255, 255, 255, 0.88);
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.25);
  letter-spacing: 0.04em;
  padding: 12px 40px;
  border-radius: 12px;
  transition: background-color 0.2s ease;
}

.poetry-hovered {
  background-color: rgba(255, 255, 255, 0.1);
}

.poetry-content {
  font-size: 13px;
  line-height: 1.6;
}

@media (min-width: 640px) {
  .poetry-content {
    font-size: 14px;
  }
}

.poetry-origin {
  margin-top: 4px;
  font-size: 11px;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.poetry-origin.origin-visible {
  opacity: 0.72;
}

.menu-btn {
  position: absolute;
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  color: rgba(255, 255, 255, 0.8);
}

.menu-btn:hover {
  background-color: rgba(255, 255, 255, 0.18);
}

.poetry-menu {
  position: absolute;
  bottom: calc(100% + 6px);
  right: 0;
  padding: 5px;
  min-width: 132px;
  background-color: rgba(24, 24, 24, 0.82);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
  z-index: 50;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  font-size: 12.5px;
  color: #fff;
  border-radius: 7px;
  white-space: nowrap;
}

.menu-item:hover {
  background-color: rgba(255, 255, 255, 0.16);
}

.fade-enter-active,
.fade-leave-active,
.dropdown-enter-active,
.dropdown-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.fade-enter-from,
.fade-leave-to,
.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: translateY(4px);
}
</style>
