import { z } from "zod";

/** Photo is a client-compressed JPEG sent as base64; keeps the request under the 1 MB action limit. */
export const MAX_PHOTO_CHARS = 700_000;
export const JPEG_DATA_URL_PREFIX = "data:image/jpeg;base64,";
const JPEG_BASE64_MAGIC = "/9j/"; // base64 of the JPEG start bytes FF D8 FF

/** Structural check: valid base64 length, JPEG start FF D8 FF and end FF D9 markers. */
export function isWellFormedJpegBase64(b64: string): boolean {
  if (b64.length < 8 || b64.length % 4 !== 0) return false;
  let bytes: string;
  try {
    bytes = atob(b64);
  } catch {
    return false;
  }
  const at = (i: number) => bytes.charCodeAt(i);
  const last = bytes.length - 1;
  return at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff && at(last - 1) === 0xff && at(last) === 0xd9;
}

const photoSchema = z
  .string()
  .max(MAX_PHOTO_CHARS)
  .refine((s) => s.startsWith(JPEG_DATA_URL_PREFIX + JPEG_BASE64_MAGIC), "Photo must be a JPEG")
  .refine((s) => isWellFormedJpegBase64(s.slice(JPEG_DATA_URL_PREFIX.length)), "Bad photo data");

const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(1_000_000),
});

export const proofSchema = z.object({
  photo: photoSchema.nullable(),
  location: locationSchema.nullable(),
});

export type GiftProofInput = z.infer<typeof proofSchema>;
export type GeoPoint = z.infer<typeof locationSchema>;

export const NO_PROOF: GiftProofInput = { photo: null, location: null };

/** Never throws: anything invalid is an error message for the user. */
export function parseProof(
  raw: unknown,
): { ok: true; proof: GiftProofInput } | { ok: false; error: string } {
  if (raw === undefined || raw === null) return { ok: true, proof: NO_PROOF };
  const parsed = proofSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid gift proof." };
  }
  return { ok: true, proof: parsed.data };
}

export function mapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat},${lng}`;
}
