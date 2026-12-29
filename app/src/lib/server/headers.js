const TYPES = { svg: "image/svg+xml", png: "image/png", gif: "image/gif", jpg: "image/jpeg" };

export function safeHeaders(name) {
  return {
    "content-type": TYPES[name.split(".").pop()] ?? "application/octet-stream",
    "x-content-type-options": "nosniff",
    // Displays contain scripts. They must never run with access to Harmony.
    "content-security-policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:",
    "cache-control": "no-store"
  };
}
