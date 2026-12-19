import { describe, expect, it } from "vitest";
import {
  isWellFormedJpegBase64,
  JPEG_DATA_URL_PREFIX,
  mapsUrl,
  MAX_PHOTO_CHARS,
  parseProof,
} from "@/lib/gift-proof";

const validB64 = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]).toString("base64");
const jpeg = `${JPEG_DATA_URL_PREFIX}${validB64}`;

describe("parseProof", () => {
  it("treats a missing proof as empty", () => {
    expect(parseProof(undefined)).toEqual({ ok: true, proof: { photo: null, location: null } });
  });
  it("accepts a jpeg and a valid location", () => {
    const res = parseProof({ photo: jpeg, location: { lat: 19.07, lng: 72.87, accuracy: 12 } });
    expect(res.ok).toBe(true);
  });
  it("rejects non-jpeg data", () => {
    expect(parseProof({ photo: "data:image/png;base64,iVBOR", location: null }).ok).toBe(false);
    expect(parseProof({ photo: "data:text/html;base64,PGh0bWw+", location: null }).ok).toBe(false);
  });
  it("rejects base64 with illegal characters", () => {
    expect(parseProof({ photo: `${jpeg}<script>`, location: null }).ok).toBe(false);
  });
  it("rejects a jpeg start with no end marker or bad padding", () => {
    const noEnd = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x01, 0x02]).toString("base64");
    expect(parseProof({ photo: `${JPEG_DATA_URL_PREFIX}${noEnd}`, location: null }).ok).toBe(false);
    expect(parseProof({ photo: `${JPEG_DATA_URL_PREFIX}/9j/4AAQSkZJRg`, location: null }).ok).toBe(false);
  });
  it("rejects oversized photos", () => {
    const big = `${JPEG_DATA_URL_PREFIX}/9j/${"A".repeat(MAX_PHOTO_CHARS)}`;
    expect(parseProof({ photo: big, location: null }).ok).toBe(false);
  });
  it("rejects out-of-range coordinates", () => {
    expect(parseProof({ photo: null, location: { lat: 91, lng: 0, accuracy: 1 } }).ok).toBe(false);
    expect(parseProof({ photo: null, location: { lat: 0, lng: 181, accuracy: 1 } }).ok).toBe(false);
    expect(parseProof({ photo: null, location: { lat: 0, lng: 0, accuracy: -1 } }).ok).toBe(false);
  });
  it("rejects non-object input", () => {
    expect(parseProof("hello").ok).toBe(false);
  });
});

describe("isWellFormedJpegBase64", () => {
  it("accepts a minimal jpeg and rejects junk", () => {
    expect(isWellFormedJpegBase64(validB64)).toBe(true);
    expect(isWellFormedJpegBase64("")).toBe(false);
    expect(isWellFormedJpegBase64("!!!!!!!!")).toBe(false);
  });
});

describe("mapsUrl", () => {
  it("links to the coordinates", () => {
    expect(mapsUrl(19.07, 72.87)).toBe("https://www.google.com/maps?q=19.07,72.87");
  });
});
