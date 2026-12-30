/**
 * Centralized brand and namespace configuration.
 * Edit this file (plus manifest.json / _locales / package.json) to rebrand the extension.
 */
export const BRAND = {
  /** Short identifier used for storage keys, cache names, and zip filenames */
  id: "mystart",
  /** Display name (fallback when i18n isn't loaded yet) */
  name: "MyStart",
  /** Localized display names */
  names: {
    "zh-CN": "我的起始页",
    "zh-TW": "我的起始頁",
    en: "MyStart",
  },
  /** Project / repository links */
  repoUrl: "https://github.com/yeyoudev/mystart-newtab",
  websiteUrl: "",
  feedbackUrl: "https://github.com/yeyoudev/mystart-newtab/issues",
  /** Storage & cache namespace prefixes */
  storagePrefix: "mystart",
  cacheName: "mystart-wallpaper-cache-v1",
  /** Default footer text when user enables custom footer without entering text */
  defaultFooterText: "",
  /** Extension version (injected at build time from package.json via Vite define) */
  version: typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "2.0.0",
} as const;
