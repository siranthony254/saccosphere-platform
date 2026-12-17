import fs from "node:fs";
import path from "node:path";

/**
 * Checks whether a file exists inside /public at build time.
 * Lets the site show a Download button only when the file has been uploaded,
 * and show a graceful fallback otherwise.
 */
export function publicFileExists(publicPath: string): boolean {
  try {
    return fs.existsSync(path.join(process.cwd(), "public", publicPath));
  } catch {
    return false;
  }
}

/** Returns the first photo found for a person, trying common extensions. */
export function findPhoto(slug: string): string | null {
  for (const ext of ["jpg", "jpeg", "png", "webp"]) {
    const p = `directors/${slug}.${ext}`;
    if (publicFileExists(p)) return `/${p}`;
  }
  return null;
}
