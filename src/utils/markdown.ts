import DOMPurify from "dompurify";
import { marked } from "marked";
import type { LocaleCode } from "@/types";
import { resolveCountdownBadgesInHtml } from "./countdown";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Render Markdown safely using `marked`, sanitized by `DOMPurify`,
 * then enrich `[toTime yyyy-MM-dd]` markers into countdown badges.
 */
export async function renderSafeMarkdown(content: string, locale: LocaleCode = "zh-CN"): Promise<string> {
  if (!content) return "";
  try {
    const rawHtml = await marked.parse(content, {
      breaks: true,
      gfm: true,
    });
    const sanitized = DOMPurify.sanitize(String(rawHtml), {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ["style", "script", "iframe", "object", "embed", "form"],
      FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "style"],
    });
    const withSafeLinks = sanitized.replace(
      /<a\s+([^>]*href=["']https?:\/\/[^"']+["'][^>]*)>/gi,
      (_m, attrs: string) => {
        const cleaned = attrs
          .replace(/\s*target=["'][^"']*["']/gi, "")
          .replace(/\s*rel=["'][^"']*["']/gi, "");
        return `<a ${cleaned} target="_blank" rel="noopener noreferrer">`;
      }
    );
    return resolveCountdownBadgesInHtml(withSafeLinks, locale);
  } catch (error) {
    console.error("Failed to render markdown:", error);
    return escapeHtml(content).replace(/\n/g, "<br>");
  }
}

export function sanitizePlainHtml(raw: string): string {
  return escapeHtml(raw);
}
