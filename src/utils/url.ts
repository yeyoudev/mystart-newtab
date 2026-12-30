/**
 * URL validation and safe navigation helpers.
 */

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

export function isSafeHttpUrl(raw: string | null | undefined): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return ALLOWED_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Normalize user input URL:
 * - Accepts explicit http:// or https:// URLs
 * - Prepends https:// for bare domains (e.g. "example.com" or "localhost:3000")
 * - Rejects unsafe protocols like javascript:, data:, vbscript:, file:
 */
export function normalizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return isSafeHttpUrl(trimmed) ? trimmed : null;
  }

  const candidate = `https://${trimmed}`;
  return isSafeHttpUrl(candidate) ? candidate : null;
}

/**
 * Heuristic check for whether a search bar query looks like a direct domain or URL.
 */
export function looksLikeDomainOrUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;

  if (/^https?:\/\//i.test(trimmed)) {
    return isSafeHttpUrl(trimmed) ? trimmed : null;
  }

  // Reject any non-http scheme like javascript:alert(1) or mailto:a@b
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^localhost(?::\d+)?(\/|$)/i.test(trimmed)) {
    return null;
  }

  // Match localhost[:port][/...] or IPv4[:port][/...] or domain.tld[:port][/...]
  const domainPattern =
    /^(?:localhost|\d{1,3}(?:\.\d{1,3}){3}|(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,})(?::\d{1,5})?(?:[/?#].*)?$/;

  if (!domainPattern.test(trimmed)) {
    return null;
  }

  const scheme = /^localhost|\d{1,3}(?:\.\d{1,3}){3}/.test(trimmed) ? "http://" : "https://";
  const candidate = `${scheme}${trimmed}`;
  return isSafeHttpUrl(candidate) ? candidate : null;
}

/**
 * Safely open an external http(s) URL obeying openInNewTab and noopener,noreferrer.
 */
export function openSafeUrl(raw: string, openInNewTab = true): boolean {
  const safe = isSafeHttpUrl(raw) ? raw.trim() : null;
  if (!safe) return false;

  if (openInNewTab) {
    const win = window.open(safe, "_blank", "noopener,noreferrer");
    if (win) win.opener = null;
  } else {
    window.location.href = safe;
  }
  return true;
}

/**
 * Extract a clean display title from a URL hostname (used when user leaves shortcut name blank).
 */
export function deriveTitleFromUrl(raw: string): string {
  const normalized = normalizeHttpUrl(raw);
  if (!normalized) return raw.trim();
  try {
    const hostname = new URL(normalized).hostname.replace(/^www\./i, "");
    return hostname || raw.trim();
  } catch {
    return raw.trim();
  }
}

/**
 * Return a favicon URL for a shortcut using the site's origin /favicon.ico.
 */
export function getFaviconUrl(raw: string): string | null {
  const normalized = normalizeHttpUrl(raw);
  if (!normalized) return null;
  try {
    const u = new URL(normalized);
    return `${u.origin}/favicon.ico`;
  } catch {
    return null;
  }
}
