/**
 * Safe Redirect Utility (Open-Redirect Prevention)
 *
 * Ensures that redirect URLs provided by user input or query parameters
 * only resolve to internal application paths.
 */

export function getSafeRedirectUrl(
  targetUrl: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!targetUrl || typeof targetUrl !== "string") {
    return fallback;
  }

  const trimmed = targetUrl.trim();

  // Must start with '/' but NOT '//' or '/\' (protocol-relative or Windows-path bypass)
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }

  // Must not contain explicit protocols (e.g. javascript:, data:, http:, https:)
  if (
    trimmed.includes(":") ||
    trimmed.toLowerCase().startsWith("/javascript") ||
    trimmed.toLowerCase().startsWith("/data")
  ) {
    return fallback;
  }

  return trimmed;
}
