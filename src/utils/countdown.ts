/**
 * Dynamic countdown / count-up syntax support matching [toTime yyyy-MM-dd].
 * Example: "高考 [toTime 2027-06-07]" -> "高考 还有 160 天"
 */
import type { LocaleCode } from "@/types";

const TO_TIME_REGEX = /\[toTime\s+(\d{4}-\d{2}-\d{2})\]/g;

function getLocalMidnightTimestamp(dateStr: string): number | null {
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3) return null;
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return null;
  }
  return dt.getTime();
}

export function getDayDifference(targetDateStr: string, now: Date = new Date()): number | null {
  const target = getLocalMidnightTimestamp(targetDateStr);
  if (target === null) return null;
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - todayMidnight) / 86400000);
}

export function formatCountdownLabel(diffDays: number, locale: LocaleCode = "zh-CN"): string {
  if (diffDays === 0) {
    if (locale === "en") return "today";
    return "就在今天";
  }
  if (diffDays > 0) {
    if (locale === "en") return diffDays === 1 ? "in 1 day" : `in ${diffDays} days`;
    if (locale === "zh-TW") return `還有 ${diffDays} 天`;
    return `还有 ${diffDays} 天`;
  }
  const past = Math.abs(diffDays);
  if (locale === "en") return past === 1 ? "1 day ago" : `${past} days ago`;
  if (locale === "zh-TW") return `已過去 ${past} 天`;
  return `已过去 ${past} 天`;
}

/**
 * Replace [toTime yyyy-MM-dd] tokens with plain text (for previews & single-line text).
 */
export function resolveCountdownPlainText(text: string, locale: LocaleCode = "zh-CN", now: Date = new Date()): string {
  return text.replace(TO_TIME_REGEX, (match, dateStr: string) => {
    const diff = getDayDifference(dateStr, now);
    if (diff === null) return match;
    return formatCountdownLabel(diff, locale);
  });
}

/**
 * Replace [toTime yyyy-MM-dd] tokens inside already-rendered safe HTML with styled badge spans.
 */
export function resolveCountdownBadgesInHtml(
  safeHtml: string,
  locale: LocaleCode = "zh-CN",
  now: Date = new Date()
): string {
  return safeHtml.replace(TO_TIME_REGEX, (match, dateStr: string) => {
    const diff = getDayDifference(dateStr, now);
    if (diff === null) return match;
    const label = formatCountdownLabel(diff, locale);
    const variant = diff === 0 ? "today" : diff > 0 ? "future" : "past";
    return `<span class="countdown-badge countdown-${variant}" data-target="${dateStr}">${label}</span>`;
  });
}
