import { describe, expect, it } from "vitest";
import { evaluateMathExpression } from "../math";
import { deriveTitleFromUrl, getFaviconUrl, isSafeHttpUrl, looksLikeDomainOrUrl, normalizeHttpUrl } from "../url";
import { formatCountdownLabel, getDayDifference, resolveCountdownPlainText } from "../countdown";
import { splitStringIntoUtf8Chunks, validateAndParseBackup } from "../storage";

describe("math evaluator", () => {
  it("evaluates arithmetic respecting precedence and parentheses", () => {
    expect(evaluateMathExpression("2+3*4")?.formatted).toBe("14");
    expect(evaluateMathExpression("(2+3)*4")?.formatted).toBe("20");
    expect(evaluateMathExpression("233 + 666")?.formatted).toBe("899");
    expect(evaluateMathExpression("0.1 + 0.2")?.formatted).toBe("0.3");
    expect(evaluateMathExpression("12 × 3 − 6 ÷ 2")?.formatted).toBe("33");
    expect(evaluateMathExpression("-5 + 12")?.formatted).toBe("7");
    expect(evaluateMathExpression("2 ^ 10")?.formatted).toBe("1024");
  });

  it("rejects non-expressions, single numbers, and division by zero", () => {
    expect(evaluateMathExpression("2026")).toBeNull();
    expect(evaluateMathExpression("hello world")).toBeNull();
    expect(evaluateMathExpression("10 / 0")).toBeNull();
    expect(evaluateMathExpression("1 + (2")).toBeNull();
    expect(evaluateMathExpression("javascript:alert(1)")).toBeNull();
  });
});

describe("url helpers", () => {
  it("validates only http and https protocols", () => {
    expect(isSafeHttpUrl("https://example.com")).toBe(true);
    expect(isSafeHttpUrl("http://localhost:3000/test")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeHttpUrl("file:///etc/passwd")).toBe(false);
  });

  it("normalizes domains and detects URL queries", () => {
    expect(normalizeHttpUrl("example.com")).toBe("https://example.com");
    expect(normalizeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(looksLikeDomainOrUrl("example.com/path")).toBe("https://example.com/path");
    expect(looksLikeDomainOrUrl("localhost:5173")).toBe("http://localhost:5173");
    expect(looksLikeDomainOrUrl("search query")).toBeNull();
    expect(looksLikeDomainOrUrl("javascript:void(0)")).toBeNull();
    expect(deriveTitleFromUrl("https://www.github.com/org/repo")).toBe("github.com");
    expect(getFaviconUrl("https://github.com/org/repo")).toBe("https://github.com/favicon.ico");
  });
});

describe("countdown helpers", () => {
  const fixedNow = new Date(2026, 11, 29); // 2026-12-29 local

  it("computes exact day differences and localized labels", () => {
    expect(getDayDifference("2026-12-29", fixedNow)).toBe(0);
    expect(getDayDifference("2027-01-01", fixedNow)).toBe(3);
    expect(getDayDifference("2026-12-20", fixedNow)).toBe(-9);
    expect(formatCountdownLabel(0, "zh-CN")).toBe("就在今天");
    expect(formatCountdownLabel(3, "zh-CN")).toBe("还有 3 天");
    expect(formatCountdownLabel(-2, "en")).toBe("2 days ago");
    expect(resolveCountdownPlainText("元旦 [toTime 2027-01-01]", "zh-CN", fixedNow)).toBe("元旦 还有 3 天");
    expect(resolveCountdownPlainText("Invalid [toTime 2027-02-31]", "zh-CN", fixedNow)).toBe(
      "Invalid [toTime 2027-02-31]"
    );
  });
});

describe("storage chunking and backup validation", () => {
  it("splits multi-byte UTF-8 strings strictly under byte cap", () => {
    const encoder = new TextEncoder();
    const input = "你好世界😀测试数据".repeat(400);
    const chunks = splitStringIntoUtf8Chunks(input, 500);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.join("")).toBe(input);
    for (const chunk of chunks) {
      expect(encoder.encode(chunk).length).toBeLessThanOrEqual(500);
    }
  });

  it("validates backup payloads and strips legacy local base64 wallpaper blobs", () => {
    const raw = JSON.stringify({
      settings: { theme: "dark", showWeather: true },
      apps: [{ id: "1", name: "Test", url: "https://example.com", icon: "ri:link", iconType: "iconify", isInDock: false, order: 0 }],
      notes: [],
      wallpaper: { type: "local", localIds: ["wp_old"], localImages: ["data:image/png;base64,AAA"] },
    });
    const parsed = validateAndParseBackup(raw);
    expect(parsed.schemaVersion).toBe(2);
    expect(parsed.settings.theme).toBe("dark");
    expect(parsed.wallpaper.localIds).toEqual([]);
    expect(() => validateAndParseBackup("not json")).toThrow();
    expect(() => validateAndParseBackup("{}")).toThrow();
  });
});
