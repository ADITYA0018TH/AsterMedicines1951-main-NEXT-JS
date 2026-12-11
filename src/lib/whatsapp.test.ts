import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { parseWebhook, verifySignature } from "@/lib/whatsapp";

const payload = {
  entry: [{
    changes: [{
      field: "messages",
      value: {
        metadata: { phone_number_id: "111" },
        contacts: [{ wa_id: "919876543210", profile: { name: "Khatri Medical" } }],
        messages: [
          { id: "wamid.A", from: "919876543210", type: "text", text: { body: "Atropine 100" } },
          { id: "wamid.B", from: "919876543210", type: "image", image: { id: "m1", mime_type: "image/jpeg", caption: "order" } },
        ],
        statuses: [{ id: "x", status: "read" }],
      },
    }],
  }],
};

describe("parseWebhook", () => {
  it("reads text and photo messages with sender details", () => {
    const msgs = parseWebhook(payload);
    expect(msgs).toHaveLength(2);
    expect(msgs[0]).toMatchObject({ id: "wamid.A", from: "919876543210", name: "Khatri Medical", phoneNumberId: "111", text: "Atropine 100" });
    expect(msgs[1]).toMatchObject({ type: "image", media: { id: "m1", mimeType: "image/jpeg" }, text: "order" });
  });

  it("ignores status-only and junk payloads", () => {
    expect(parseWebhook({ entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: "1" }, statuses: [{}] } }] }] })).toEqual([]);
    expect(parseWebhook(null)).toEqual([]);
  });
});

describe("verifySignature", () => {
  const body = JSON.stringify(payload);
  const sig = "sha256=" + crypto.createHmac("sha256", "s3cret").update(body).digest("hex");
  it("accepts Meta's signature", () => expect(verifySignature(body, sig, "s3cret")).toBe(true));
  it("rejects wrong secret, tampered body and missing header", () => {
    expect(verifySignature(body, sig, "other")).toBe(false);
    expect(verifySignature(body + " ", sig, "s3cret")).toBe(false);
    expect(verifySignature(body, null, "s3cret")).toBe(false);
  });
});
