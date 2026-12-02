export function serializeJsonLd(data: object): string {
  // JSON in an HTML script element must not contain a literal opening angle bracket.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
