import { describe, expect, it } from 'vitest';
import { resolveImageUrl } from '@/app/lib/resolveImageUrl';

const page = 'https://example.com/recipes/pie';

describe('resolveImageUrl', () => {
  it('resolves relative and protocol-relative URLs against the page', () => {
    expect(resolveImageUrl('/img/pie.jpg', page)).toBe('https://example.com/img/pie.jpg');
    expect(resolveImageUrl('//cdn.example.com/pie.jpg', page)).toBe('https://cdn.example.com/pie.jpg');
  });

  it('decodes HTML-escaped query strings', () => {
    expect(resolveImageUrl('https://a.com/p.jpg?w=1&amp;h=2', page)).toBe('https://a.com/p.jpg?w=1&h=2');
  });

  it('rejects empty and non-http URLs', () => {
    expect(resolveImageUrl('', page)).toBe('');
    expect(resolveImageUrl('data:image/png;base64,AAAA', page)).toBe('');
  });
});
