import { describe, expect, it } from "vitest";
import { formatCertificateDate, isCertificateValid, isoCertificate } from "./certifications";

describe("ISO certificate", () => {
  it("is valid through the last day in India and hidden after it", () => {
    expect(isCertificateValid(isoCertificate, new Date("2029-02-13T18:00:00Z"))).toBe(true);
    expect(isCertificateValid(isoCertificate, new Date("2029-02-13T18:30:00Z"))).toBe(false);
  });

  it("formats dates the way the certificate prints them", () => {
    expect(formatCertificateDate(isoCertificate.issued)).toBe("14 February 2026");
  });
});
