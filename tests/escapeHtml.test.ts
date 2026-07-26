import { describe, expect, it } from 'vitest';
import { escapeHtml } from '@/app/lib/escapeHtml';

describe('escapeHtml', () => {
  it('escapes angle brackets', () => {
    expect(escapeHtml('<div>hi</div>')).toBe('&lt;div&gt;hi&lt;/div&gt;');
  });

  it('escapes ampersands', () => {
    expect(escapeHtml('salt & pepper')).toBe('salt &amp; pepper');
  });

  it('escapes both quote characters (href attribute safety)', () => {
    expect(escapeHtml(`"'`)).toBe('&quot;&#039;');
  });

  it('escapes ampersand before the others so entities are not double-encoded', () => {
    expect(escapeHtml('<>')).toBe('&lt;&gt;');
    expect(escapeHtml('&<>"\'')).toBe('&amp;&lt;&gt;&quot;&#039;');
  });

  it('coerces null and undefined to an empty string', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });

  it('coerces non-string values via String()', () => {
    expect(escapeHtml(42)).toBe('42');
    expect(escapeHtml(0)).toBe('0');
    expect(escapeHtml(false)).toBe('false');
  });

  it('leaves safe text untouched', () => {
    expect(escapeHtml('Plain text 123')).toBe('Plain text 123');
  });
});
