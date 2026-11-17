const ALLOWED_PROTOCOLS = new Set(['https:']);

/**
 * Returns a safe URL string or null.
 * Allows https: absolute URLs and same-origin relative paths/anchors only,
 * which blocks javascript:, data:, vbscript: and other dangerous schemes.
 * @param {unknown} value
 * @returns {string | null}
 */
export function safeUrl(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Same-page anchors and root-relative paths (but not protocol-relative "//host").
  if (trimmed.startsWith('#') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed);
    return ALLOWED_PROTOCOLS.has(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/** True when the URL points to a different origin. */
export function isExternal(url) {
  try {
    return new URL(url, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
}
