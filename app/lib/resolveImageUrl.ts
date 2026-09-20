const ENTITIES: Record<string, string> = { '&amp;': '&', '&quot;': '"', '&#39;': "'", '&#x27;': "'" };

// Scraped image URLs can be relative, protocol-relative, or HTML-escaped; the browser needs an absolute one.
export function resolveImageUrl(raw: string | undefined, pageUrl: string): string {
  const decoded = (raw || '').trim().replace(/&(?:amp|quot|#39|#x27);/g, (entity) => ENTITIES[entity]);
  if (!decoded) return '';
  try {
    const resolved = new URL(decoded, pageUrl);
    return resolved.protocol === 'http:' || resolved.protocol === 'https:' ? resolved.toString() : '';
  } catch {
    return '';
  }
}
