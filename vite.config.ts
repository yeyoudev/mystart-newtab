import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import webExtension from "vite-plugin-web-extension";
import { resolve } from "path";
import { readFileSync } from "fs";
import { viteStaticCopy } from "vite-plugin-static-copy";

const pkg = JSON.parse(readFileSync(resolve(__dirname, "package.json"), "utf-8")) as { version: string };

export default defineConfig(({ mode }) => {
  const browser = mode === "firefox" ? "firefox" : "chrome";

  return {
    plugins: [
      vue(),
      webExtension({
        browser,
        manifest: "manifest.json",
      }),
      viteStaticCopy({
        targets: [
          {
            src: "public/icons/*",
            dest: "icons",
          },
          {
            src: "icons/*.png",
            dest: "icons",
          },
          {
            src: "public/wallpaper/default.jpg",
            dest: "wallpaper",
          },
          {
            src: "_locales",
            dest: ".",
          },
        ],
      }),
    ],
    publicDir: false,
    define: {
      __IS_H5__: JSON.stringify(false),
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    resolve: {
      alias: {
        "@": resolve(__dirname, "src"),
      },
    },
    build: {
      outDir: `dist/${browser}`,
      sourcemap: false,
      minify: "esbuild",
      chunkSizeWarningLimit: 1800,
    },
  };
});
