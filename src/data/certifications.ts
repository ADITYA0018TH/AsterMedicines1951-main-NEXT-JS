/** Certificates shown on /quality and as the footer badge. Details as printed on the certificate. */
export interface Certificate {
  standard: string;
  system: string;
  body: string;
  accreditation: string;
  number: string;
  scope: string;
  /** Dates as YYYY-MM-DD, India time. */
  issued: string;
  expires: string;
  surveillance: string[];
  verifyUrl: string;
  /** Watermarked, medium-resolution copy; the original scan is never published. */
  image: { src: string; width: number; height: number };
}

export const isoCertificate: Certificate = {
  standard: "ISO 9001:2015",
  system: "Quality Management System",
  body: "Toris Management Pvt. Ltd.",
  accreditation: "EGAC accredited (CAB #012319A), IAF MLA member",
  number: "0214Q277526",
  scope: "Ethical manufacturer of tablets, oral liquid, external preparation & parenteral products",
  issued: "2026-02-14",
  expires: "2029-02-13",
  surveillance: ["2027-02-13", "2028-02-13"],
  verifyUrl: "https://www.torismanagement.com",
  image: { src: "/certificates/iso-9001-2015-certificate.webp", width: 900, height: 1273 },
};

/** True until the end of the expiry day in India (UTC+5:30). */
export function isCertificateValid(cert: Certificate, now = new Date()) {
  return now.getTime() < Date.parse(cert.expires + "T23:59:59.999+05:30");
}

export function formatCertificateDate(date: string) {
  return new Date(date + "T12:00:00+05:30").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
}
