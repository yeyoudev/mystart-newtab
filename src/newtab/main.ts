import { createApp } from "vue";
import { createPinia } from "pinia";
import { addCollection } from "@iconify/vue";
import riIcons from "@iconify-json/ri/icons.json";
import App from "./App.vue";
import { i18n } from "../locales";
import "../styles/main.css";

// Register Remix Icons locally so all ri:* icons render 100% offline.
addCollection(riIcons);

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
app.use(i18n);
app.mount("#app");
