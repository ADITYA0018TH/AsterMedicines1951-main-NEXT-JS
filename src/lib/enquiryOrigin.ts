const storageKey = "aster-enquiry-entry-v1";
export const leadSources = ["Google referral", "Other referral", "Campaign", "Direct or unknown"] as const;
export const publicEntryPath = /^\/(?:products(?:\/[a-z0-9-]+)?|product-issues|manufacturing\/[a-z0-9-]+|blog(?:\/[a-z0-9-]+)?|contact|about)?$/;

export function enquiryOrigin() {
  if (typeof window === "undefined") return {};
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey) || "null");
    if (stored && leadSources.includes(stored.leadSource) && publicEntryPath.test(stored.entryPage)) {
      return { leadSource: stored.leadSource, entryPage: stored.entryPage };
    }
    const entryPage = location.pathname;
    if (!publicEntryPath.test(entryPage) || entryPage.length > 250) return {};
    const query = new URLSearchParams(location.search);
    const referrer = document.referrer ? new URL(document.referrer) : null;
    let leadSource: typeof leadSources[number] = "Direct or unknown";
    if (["gclid", "gbraid", "wbraid", "utm_source", "utm_medium"].some(key => query.has(key))) leadSource = "Campaign";
    else if (referrer && referrer.origin !== location.origin) {
      leadSource = /^(?:www\.)?google\.(?:com|co\.in|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(referrer.hostname) ? "Google referral" : "Other referral";
    }
    const origin = { entryPage, leadSource };
    sessionStorage.setItem(storageKey, JSON.stringify(origin));
    return origin;
  } catch {
    return {};
  }
}
