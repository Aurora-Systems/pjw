import { describe, it, expect } from "vitest";

process.env.JWT_SECRET ??= "test-secret-for-unit-tests-only-0123456789";
const t = await import("@/lib/totp");

// RFC 6238 appendix B test secret (SHA-1): ASCII "12345678901234567890".
const RFC_SECRET = t.base32Encode(Buffer.from("12345678901234567890"));

describe("authenticator codes (TOTP)", () => {
  it("matches the RFC 6238 test vectors (last 6 digits)", () => {
    expect(t.codeAt(RFC_SECRET, Math.floor(59 / 30))).toBe("287082");
    expect(t.codeAt(RFC_SECRET, Math.floor(1111111109 / 30))).toBe("081804");
    expect(t.codeAt(RFC_SECRET, Math.floor(1234567890 / 30))).toBe("005924");
    expect(t.codeAt(RFC_SECRET, Math.floor(2000000000 / 30))).toBe("279037");
  });

  it("base32 round-trips", () => {
    const b = Buffer.from([0, 1, 2, 250, 251, 252, 253, 254, 255, 9]);
    expect(t.base32Decode(t.base32Encode(b)).equals(b)).toBe(true);
  });

  it("accepts the current code and one step of drift, refuses older ones", () => {
    const secret = t.newSecret();
    const now = 1_700_000_000_000;
    const step = t.currentStep(now);
    expect(t.verifyCode(secret, t.codeAt(secret, step), null, now)).toBe(step);
    expect(t.verifyCode(secret, t.codeAt(secret, step - 1), null, now)).toBe(step - 1);
    expect(t.verifyCode(secret, t.codeAt(secret, step + 1), null, now)).toBe(step + 1);
    expect(t.verifyCode(secret, t.codeAt(secret, step - 3), null, now)).toBeNull();
  });

  it("a code works once (the step already used is refused)", () => {
    const secret = t.newSecret();
    const now = 1_700_000_000_000;
    const step = t.currentStep(now);
    const code = t.codeAt(secret, step);
    expect(t.verifyCode(secret, code, step, now)).toBeNull();
  });

  it("rejects junk", () => {
    const secret = t.newSecret();
    for (const c of ["", "12345", "1234567", "abcdef", "12 34 5x"]) expect(t.verifyCode(secret, c, null)).toBeNull();
  });

  it("stores the secret encrypted, and tampering is detected", () => {
    const secret = t.newSecret();
    const sealed = t.sealSecret(secret);
    expect(sealed).not.toContain(secret);
    expect(t.openSecret(sealed)).toBe(secret);
    const parts = sealed.split(".");
    parts[2] = parts[2].slice(0, -2) + (parts[2].endsWith("AA") ? "BB" : "AA");
    expect(() => t.openSecret(parts.join("."))).toThrow();
  });

  it("makes ten distinct recovery codes, compared by hash, case-insensitively", () => {
    const codes = t.newRecoveryCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[a-z0-9]{4}-[a-z0-9]{4}$/);
    expect(t.hashRecovery(codes[0].toUpperCase())).toBe(t.hashRecovery(codes[0]));
  });

  it("the otpauth link carries issuer and secret", () => {
    const url = t.otpauthUrl("ABCDEF", "admin@example.com");
    expect(url).toMatch(/^otpauth:\/\/totp\/PocketJobs%3Aadmin%40example\.com\?secret=ABCDEF&issuer=PocketJobs/);
  });
});
