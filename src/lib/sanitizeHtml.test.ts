import { describe, expect, it } from 'vitest';
import { sanitizeHtml } from './sanitizeHtml';

describe('sanitizeHtml', () => {
  it('keeps normal formatting', () => {
    const html = '<h2>Title</h2><p>Text <strong>bold</strong> <a href="https://example.com">link</a></p><img src="https://res.cloudinary.com/x.webp" alt="x">';
    expect(sanitizeHtml(html)).toBe('<h2>Title</h2><p>Text <strong>bold</strong> <a href="https://example.com">link</a></p><img src="https://res.cloudinary.com/x.webp" alt="x">');
  });

  it('removes scripts and event handlers', () => {
    expect(sanitizeHtml('<p>a</p><script>alert(1)</script>')).toBe('<p>a</p>');
    expect(sanitizeHtml('<img src="x" onerror="alert(1)">')).toBe('<img src="x">');
    expect(sanitizeHtml('<div ONCLICK=alert(1)>x</div>')).toBe('<div>x</div>');
  });

  it('removes javascript: links', () => {
    expect(sanitizeHtml('<a href="javascript:alert(1)">x</a>')).toBe('<a>x</a>');
    expect(sanitizeHtml('<a href=" jav&#x09;ascript:alert(1)">x</a>')).toBe('<a>x</a>');
    expect(sanitizeHtml('<a href="JaVaScRiPt:alert(1)">x</a>')).toBe('<a>x</a>');
  });

  it('keeps YouTube embeds and drops other iframes', () => {
    expect(sanitizeHtml('<iframe src="https://www.youtube.com/embed/abc"></iframe>')).toBe('<iframe src="https://www.youtube.com/embed/abc"></iframe>');
    expect(sanitizeHtml('<iframe src="https://evil.example"></iframe>')).toBe('');
  });

  it('drops svg and forms', () => {
    expect(sanitizeHtml('<svg onload=alert(1)><script>x</script></svg>ok')).toBe('ok');
    expect(sanitizeHtml('<form action="https://x"><input name=a></form>')).toBe('');
  });
});
