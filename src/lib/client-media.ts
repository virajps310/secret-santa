import { JPEG_DATA_URL_PREFIX, MAX_PHOTO_CHARS, type GeoPoint } from "@/lib/gift-proof";

const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const START_EDGE_PX = 1280;
const MIN_EDGE_PX = 480;
const QUALITIES = [0.8, 0.7, 0.6, 0.5];
const SHRINK_FACTOR = 0.75;
const GEO_TIMEOUT_MS = 12_000;
const COORD_DECIMALS = 1e6;

/** Resizes and re-encodes a picked photo as a JPEG data URL small enough to upload. Browser only. */
export async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please pick an image file.");
  if (file.size > MAX_INPUT_BYTES) throw new Error("That photo is too large (max 20 MB).");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file); // applies EXIF rotation
  } catch {
    throw new Error("Could not read that image. Try a JPEG or PNG.");
  }

  try {
    for (let edge = START_EDGE_PX; edge >= MIN_EDGE_PX; edge = Math.floor(edge * SHRINK_FACTOR)) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not process the photo on this device.");
      ctx.fillStyle = "#fff"; // JPEG has no transparency
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of QUALITIES) {
        const url = canvas.toDataURL("image/jpeg", quality);
        if (url.startsWith(JPEG_DATA_URL_PREFIX) && url.length <= MAX_PHOTO_CHARS) return url;
      }
    }
  } finally {
    bitmap.close();
  }
  throw new Error("Could not shrink that photo enough. Try a different one.");
}

export type LocationResult = { ok: true; point: GeoPoint } | { ok: false; reason: string };

/** One GPS fix. Never rejects: failure comes back as a reason the UI can show. */
export function getLocation(): Promise<LocationResult> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve({ ok: false, reason: "This device cannot share its location." });
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          ok: true,
          point: {
            lat: Math.round(pos.coords.latitude * COORD_DECIMALS) / COORD_DECIMALS,
            lng: Math.round(pos.coords.longitude * COORD_DECIMALS) / COORD_DECIMALS,
            accuracy: Math.round(pos.coords.accuracy),
          },
        }),
      (err) =>
        resolve({
          ok: false,
          reason:
            err.code === err.PERMISSION_DENIED
              ? "Location permission was denied."
              : "Could not get your location.",
        }),
      { enableHighAccuracy: true, timeout: GEO_TIMEOUT_MS, maximumAge: 0 },
    );
  });
}
