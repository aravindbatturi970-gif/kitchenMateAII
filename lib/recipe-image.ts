// Shared rules for admin recipe images. Safe to import from client and server.

export const RECIPE_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const RECIPE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export type RecipeImageType = (typeof RECIPE_IMAGE_TYPES)[number];
export const RECIPE_IMAGE_FALLBACK = "/images/recipes/hero-fallback.svg";

/** Reads the file signature so a renamed file cannot pass as an image. */
export function sniffImageType(bytes: Uint8Array): RecipeImageType | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return "image/gif";
  return null;
}

/** Accepts bundled files, uploaded files served by the app, or a secure URL. */
export function isValidImageUrl(value: string): boolean {
  return value.startsWith("/images/") || value.startsWith("/api/recipe-image/") || value.startsWith("https://");
}
