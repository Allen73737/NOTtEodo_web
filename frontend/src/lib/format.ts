export function formatBytes(n: number): string {
  if (!n) return "";
  const mb = n / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
}

/**
 * Dates are printed in one fixed zone. The server renders in UTC and the visitor's browser in its
 * own zone, so near midnight they would print different days; React then finds text that does not
 * match, throws the server page away and draws it again, which also strips the theme off <html>.
 */
export const SITE_TZ = "Asia/Kolkata";

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: SITE_TZ });
}

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}
