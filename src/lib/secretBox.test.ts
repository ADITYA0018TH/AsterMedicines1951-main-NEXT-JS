import { afterEach, describe, expect, it } from "vitest";
import { openSecret, sealSecret } from "@/lib/secretBox";

describe("secretBox", () => {
  const old = process.env.NEXTAUTH_SECRET;
  afterEach(() => { process.env.NEXTAUTH_SECRET = old; });

  it("round-trips and does not store the plain token", () => {
    process.env.NEXTAUTH_SECRET = "test-secret-at-least-16";
    const sealed = sealSecret("EAAG-token-123");
    expect(sealed).not.toContain("EAAG");
    expect(openSecret(sealed)).toBe("EAAG-token-123");
  });

  it("fails with a different key or tampered data", () => {
    process.env.NEXTAUTH_SECRET = "test-secret-at-least-16";
    const sealed = sealSecret("EAAG-token-123");
    process.env.NEXTAUTH_SECRET = "another-secret-16-chars";
    expect(() => openSecret(sealed)).toThrow();
    process.env.NEXTAUTH_SECRET = "test-secret-at-least-16";
    expect(() => openSecret(sealed.slice(0, -4) + "AAAA")).toThrow();
  });
});
