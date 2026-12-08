/**
 * Where to send someone after signing in. Only paths on this site: "/app", "/join/abc".
 * Refuses "//evil.com" and "/\evil.com" (browsers read both as another website),
 * and anything with spaces or control characters.
 */
export function safeNext(v: unknown, fallback = "/app"): string {
  const s = typeof v === "string" ? v : "";
  if (!s.startsWith("/") || s.startsWith("//")) return fallback;
  if (/[\\\s\u0000-\u001f\u007f]/.test(s)) return fallback;
  return s.slice(0, 300);
}
