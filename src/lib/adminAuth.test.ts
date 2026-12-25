import { afterEach, describe, expect, it, vi } from "vitest";
import type { Session } from "next-auth";
import { canApproveRates } from "@/lib/adminAuth";

const session = (email: string): Session => ({
  user: { id: "1", role: "admin", email },
  expires: "2099-01-01",
});

afterEach(() => vi.unstubAllEnvs());

describe("canApproveRates", () => {
  it("lets every admin approve when MD_EMAILS is not set", () => {
    vi.stubEnv("MD_EMAILS", "");
    expect(canApproveRates(session("staff@example.com"))).toBe(true);
  });

  it("only lets listed MD emails approve, case-insensitive", () => {
    vi.stubEnv("MD_EMAILS", "md@example.com, Owner@Example.com");
    expect(canApproveRates(session("staff@example.com"))).toBe(false);
    expect(canApproveRates(session("MD@example.com"))).toBe(true);
    expect(canApproveRates(session("owner@example.com"))).toBe(true);
  });
});
