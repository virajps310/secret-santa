import { describe, expect, it } from "vitest";
import { openSecret, sealSecret } from "@/lib/vault";

const SECRET = "a-long-server-secret-0123456789abcdef";

describe("sealSecret / openSecret", () => {
  it("round-trips a password", () => {
    const sealed = sealSecret("Santa-2026-xyz", SECRET);
    expect(openSecret(sealed, SECRET)).toBe("Santa-2026-xyz");
  });

  it("does not contain the plain text", () => {
    const sealed = sealSecret("Santa-2026-xyz", SECRET);
    expect(sealed).not.toContain("Santa-2026-xyz");
    expect(Buffer.from(sealed, "base64").toString("utf8")).not.toContain("Santa-2026-xyz");
  });

  it("uses a fresh iv so the same password seals differently each time", () => {
    expect(sealSecret("same", SECRET)).not.toBe(sealSecret("same", SECRET));
  });

  it("handles unicode and long passwords", () => {
    const pw = "pässwörd-🎄-".repeat(10);
    expect(openSecret(sealSecret(pw, SECRET), SECRET)).toBe(pw);
  });

  it("returns null with the wrong secret", () => {
    const sealed = sealSecret("hello", SECRET);
    expect(openSecret(sealed, "a-different-server-secret-0123456789")).toBeNull();
  });

  it("returns null when the data was tampered with", () => {
    const bytes = Buffer.from(sealSecret("hello", SECRET), "base64");
    bytes[bytes.length - 1] ^= 0xff;
    expect(openSecret(bytes.toString("base64"), SECRET)).toBeNull();
  });

  it("returns null for garbage or too-short input", () => {
    expect(openSecret("", SECRET)).toBeNull();
    expect(openSecret("not base64 !!", SECRET)).toBeNull();
    expect(openSecret(Buffer.alloc(5).toString("base64"), SECRET)).toBeNull();
  });
});
