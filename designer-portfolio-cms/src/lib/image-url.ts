/**
 * Shared image URL normalisation for CMS content.
 *
 * Google Drive "sharing" URLs return an HTML page, not an image. This module
 * detects the common sharing formats, extracts the file ID and rewrites them
 * to the direct `usercontent` delivery endpoint. Every other value — local
 * `/uploads/…` paths, ordinary external image URLs, data URIs — is returned
 * byte-for-byte unchanged so existing content keeps working.
 *
 * No network request is made here and no private file is fetched: the browser
 * still applies the Drive file's own sharing permissions when loading the URL.
 */

const DRIVE_HOSTS = new Set([
  "drive.google.com",
  "drive.usercontent.google.com",
  "drive.googleusercontent.com",
]);

const DRIVE_DIRECT = "https://drive.usercontent.google.com/download";
const ID_PATTERN = /^[A-Za-z0-9_-]+$/;

function parseUrl(raw: string): URL | null {
  try {
    return new URL(raw);
  } catch {
    try {
      return new URL(raw, "https://placeholder.invalid");
    } catch {
      return null;
    }
  }
}

/** Extract the Drive file ID from any supported sharing/direct URL. */
export function driveFileId(raw?: string | null): string | null {
  const value = (raw ?? "").trim();
  if (!value) return null;
  const url = parseUrl(value);
  if (!url || !DRIVE_HOSTS.has(url.hostname.toLowerCase())) return null;

  // /file/d/FILE_ID/view , /file/d/FILE_ID
  const fromPath = /\/file\/d\/([A-Za-z0-9_-]+)/.exec(url.pathname);
  if (fromPath) return fromPath[1];

  // open?id= , uc?id= , download?id= , thumbnail?id=
  const fromQuery = url.searchParams.get("id");
  return fromQuery && ID_PATTERN.test(fromQuery) ? fromQuery : null;
}

export function isGoogleDriveUrl(raw?: string | null): boolean {
  const value = (raw ?? "").trim();
  if (!value) return false;
  const url = parseUrl(value);
  return Boolean(url && DRIVE_HOSTS.has(url.hostname.toLowerCase()));
}

/** Convert a CMS image URL into something a browser can render as an image. */
export function normalizeImageUrl(raw?: string | null): string {
  const value = (raw ?? "").trim();
  if (!value) return "";
  const id = driveFileId(value);
  if (id) return `${DRIVE_DIRECT}?id=${encodeURIComponent(id)}&export=view&authuser=0`;
  return value;
}

export function isRemoteImageUrl(value: string): boolean {
  return /^https?:\/\//i.test(value) || value.startsWith("//");
}

/** Safe value for `background-image: <returned>`; quotes/backslashes escaped. */
export function cssImageValue(raw?: string | null): string | null {
  const value = normalizeImageUrl(raw);
  if (!value) return null;
  return `url("${value.replace(/["'\\\r\n]/g, (c) => encodeURIComponent(c))}")`;
}

/**
 * Non-blocking validation used by admin fields. Returns null when the value
 * is acceptable (including local paths and data URIs), otherwise a message.
 */
export function validateImageUrl(raw?: string | null): string | null {
  const value = (raw ?? "").trim();
  if (!value) return null;

  if (isGoogleDriveUrl(value) && !driveFileId(value)) {
    return "This Google Drive link has no file ID. Use a file link such as /file/d/FILE_ID/view.";
  }
  if (value.startsWith("data:image/")) return null;
  if (value.startsWith("/") || value.startsWith("./")) return null;

  if (/^https?:\/\//i.test(value) || value.startsWith("//")) {
    try {
      new URL(value, "https://placeholder.invalid");
      return null;
    } catch {
      return "This image URL is not valid.";
    }
  }
  return "Use an http(s) image URL, a Google Drive file link, or a /uploads/… path.";
}
