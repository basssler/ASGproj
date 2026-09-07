export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function safeHref(value, fallback = "#") {
  const href = String(value ?? "").trim();
  if (!href) return fallback;
  if (href.startsWith("#/")) return escapeHtml(href);
  if (!/^https?:\/\//i.test(href)) return fallback;

  try {
    const parsed = new URL(href, globalThis.window?.location?.origin || "https://asg.local");
    if (["http:", "https:"].includes(parsed.protocol)) return escapeHtml(parsed.href);
  } catch {
    // Invalid or unsupported links use the non-navigating fallback.
  }

  return fallback;
}
