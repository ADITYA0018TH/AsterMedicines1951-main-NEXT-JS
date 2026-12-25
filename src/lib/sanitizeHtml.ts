/**
 * Basic HTML clean-up for admin-written blog content before it is rendered
 * with dangerouslySetInnerHTML. Pure string work, so it gives the same result
 * on the server and in the browser (no hydration mismatch).
 *
 * Removes elements that can run code or load other pages (script, style,
 * iframe except YouTube embeds, object, embed, form controls, meta, link,
 * base), every on* event attribute, srcdoc, and javascript:/vbscript:/data:
 * URLs in href/src/action (data:image is kept for inline pictures).
 */

const DROP_WITH_CONTENT = ['script', 'style', 'noscript', 'template', 'textarea', 'select', 'xmp', 'plaintext', 'title'];
const DROP_TAG_ONLY = ['object', 'embed', 'applet', 'form', 'input', 'button', 'meta', 'link', 'base', 'frame', 'frameset', 'svg', 'math'];

const YOUTUBE_EMBED = /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\//i;

function cleanUrl(value: string, allowDataImage: boolean): string | null {
  // Strip control characters and whitespace browsers ignore inside schemes.
  const decoded = value
    .replace(/&#x([0-9a-f]+);?/gi, (_m, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);?/g, (_m, dec: string) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&colon;/gi, ':')
    .replace(/&(tab|newline);/gi, '')
    .replace(/[\u0000-\u0020\u007f]+/g, '')
    .toLowerCase();
  if (/^(javascript|vbscript):/.test(decoded)) return null;
  if (decoded.startsWith('data:')) {
    return allowDataImage && /^data:image\/(png|jpe?g|gif|webp);/.test(decoded) ? value : null;
  }
  return value;
}

function cleanAttributes(tag: string, attrs: string): string {
  const out: string[] = [];
  const re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrs))) {
    const name = m[1].toLowerCase();
    const raw = m[2] ?? m[3] ?? m[4];
    if (name.startsWith('on') || name === 'srcdoc' || name === 'formaction' || name === 'style' && raw && /expression\s*\(|url\s*\(\s*['"]?\s*javascript:/i.test(raw)) continue;
    if (raw === undefined) {
      out.push(name);
      continue;
    }
    let value = raw;
    if (['href', 'src', 'action', 'xlink:href', 'poster', 'background', 'cite', 'data'].includes(name)) {
      const safe = cleanUrl(value, name === 'src' && tag === 'img');
      if (safe === null) continue;
      if (tag === 'iframe' && name === 'src' && !YOUTUBE_EMBED.test(safe)) return '\u0000DROP';
      value = safe;
    }
    out.push(`${name}="${value.replace(/"/g, '&quot;')}"`);
  }
  if (tag === 'a' && out.some((a) => a.startsWith('target='))) {
    out.push('rel="noopener noreferrer"');
  }
  return out.length ? ' ' + out.join(' ') : '';
}

export function sanitizeHtml(input: string): string {
  if (!input) return '';
  let html = String(input);

  // Comments can hide conditional markup.
  html = html.replace(/<!--[\s\S]*?-->/g, '');

  for (const tag of DROP_WITH_CONTENT) {
    html = html.replace(new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}\\s*>`, 'gi'), '');
    html = html.replace(new RegExp(`<\\/?${tag}\\b[^>]*>`, 'gi'), '');
  }

  // Only YouTube embeds may stay; other iframes go with their content.
  html = html.replace(/<iframe\b([^>]*)>[\s\S]*?<\/iframe\s*>/gi, (block, attrs: string) => {
    const src = /\ssrc\s*=\s*["']?([^"'\s>]+)/i.exec(attrs)?.[1] || '';
    return YOUTUBE_EMBED.test(src) ? block : '';
  });

  // svg/math can carry scripts; drop the whole block.
  html = html.replace(/<(svg|math)\b[\s\S]*?<\/\1\s*>/gi, '');

  return html.replace(/<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>/g, (_whole, slash: string, rawTag: string, attrs: string) => {
    const tag = rawTag.toLowerCase();
    if (DROP_TAG_ONLY.includes(tag)) return '';
    if (slash) return `</${tag}>`;
    const selfClose = /\/\s*$/.test(attrs) ? ' /' : '';
    const cleaned = cleanAttributes(tag, attrs.replace(/\/\s*$/, ''));
    if (cleaned === '\u0000DROP') return '';
    if (tag === 'iframe' && !/\ssrc="/.test(cleaned)) return '';
    return `<${tag}${cleaned}${selfClose}>`;
  });
}
