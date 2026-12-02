// Browser-only helpers for photos people upload (Joey headshots, Host home photos).

/**
 * Shrinks a photo to at most `maxSize` px on its long side and re-encodes it as JPEG. Phone photos
 * are often 5–10 MB, so this keeps uploads quick on slow connections, and re-encoding drops the
 * photo's metadata, including where it was taken. Turned the right way up from its EXIF orientation.
 * Throws a friendly message if the browser can't read the file (HEIC outside Safari, for example).
 */
export async function shrinkImage(file: File, maxSize = 2000, quality = 0.85): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("We couldn't open that photo. Please choose a JPEG or PNG.");
  }
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("We couldn't process that photo. Please try again.");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("We couldn't process that photo. Please try again.");
  return blob;
}

/** A unique object name in the owner's folder, as the Storage policies require ({uid}/...). */
export function photoPath(ownerId: string, prefix: string) {
  return `${ownerId}/${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
}
