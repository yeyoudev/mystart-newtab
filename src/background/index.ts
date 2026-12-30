import browser from "webextension-polyfill";

interface BingResponse {
  images?: Array<{
    url: string;
    urlbase?: string;
    copyright: string;
    title: string;
    copyrightlink?: string;
  }>;
}

interface WorkerMessage {
  type: string;
  resolution?: "1080p" | "original";
  locale?: string;
  query?: string;
  engineId?: string;
  language?: string;
}

const MKT_MAP: Record<string, string> = {
  "zh-CN": "zh-CN",
  "zh-TW": "zh-TW",
  en: "en-US",
};

browser.runtime.onMessage.addListener((message: unknown) => {
  const req = message as WorkerMessage;
  if (!req || typeof req !== "object") return undefined;

  if (req.type === "FETCH_BING_WALLPAPER") {
    return fetchBingWallpaper(req.resolution || "1080p", req.locale || "zh-CN")
      .then(data => ({ success: true, data }))
      .catch((error: Error) => ({ success: false, error: error.message }));
  }

  if (req.type === "FETCH_SEARCH_SUGGESTIONS") {
    return fetchSuggestions(req.query || "", req.engineId || "bing", req.language || "zh-CN")
      .then(suggestions => ({ success: true, suggestions }))
      .catch(() => ({ success: false, suggestions: [] }));
  }

  return undefined;
});

async function fetchBingWallpaper(resolution: "1080p" | "original", locale: string) {
  const mkt = MKT_MAP[locale] || "zh-CN";
  const endpoint = `https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=1&mkt=${mkt}`;
  const response = await fetch(endpoint);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const data = (await response.json()) as BingResponse;
  const image = data.images?.[0];
  if (!image) {
    throw new Error("No images returned from Bing");
  }

  const base = image.urlbase ? `https://www.bing.com${image.urlbase}` : null;
  const hdUrl = base ? `${base}_1920x1080.jpg` : `https://www.bing.com${image.url}`;
  const uhdUrl = base ? `${base}_UHD.jpg` : hdUrl;

  return {
    url: resolution === "original" ? uhdUrl : hdUrl,
    originalUrl: uhdUrl,
    copyright: image.copyright,
    title: image.title,
    copyrightLink: image.copyrightlink,
  };
}

async function fetchSuggestions(query: string, engineId: string, language: string): Promise<string[]> {
  const q = query.trim();
  if (!q) return [];
  const encoded = encodeURIComponent(q);

  let url = "";
  let parser: (data: unknown) => string[];

  if (engineId === "baidu") {
    url = `https://suggestion.baidu.com/su?wd=${encoded}&action=opensearch`;
    parser = d => (Array.isArray(d) && Array.isArray(d[1]) ? (d[1] as string[]) : []);
  } else if (engineId === "duckduckgo") {
    url = `https://duckduckgo.com/ac/?q=${encoded}&type=list`;
    parser = d => (Array.isArray(d) && Array.isArray(d[1]) ? (d[1] as string[]) : []);
  } else if (engineId === "yandex") {
    url = `https://yandex.com/suggest/suggest-ya.cgi?part=${encoded}&uil=en`;
    parser = d => (Array.isArray(d) && Array.isArray(d[1]) ? (d[1] as string[]) : []);
  } else if (engineId === "google" || engineId === "default") {
    const hl = language === "en" ? "en" : "zh-CN";
    url = `https://suggestqueries.google.com/complete/search?client=firefox&hl=${hl}&q=${encoded}`;
    parser = d => (Array.isArray(d) && Array.isArray(d[1]) ? (d[1] as string[]) : []);
  } else {
    url = `https://api.bing.com/osjson.aspx?query=${encoded}`;
    parser = d => (Array.isArray(d) && Array.isArray(d[1]) ? (d[1] as string[]) : []);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];
    const json = (await res.json()) as unknown;
    return parser(json)
      .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
      .slice(0, 8);
  } finally {
    clearTimeout(timeout);
  }
}
