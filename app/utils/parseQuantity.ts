export function parseQuantityInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const mixedMatch = trimmed.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const [, whole, numerator, denominator] = mixedMatch;
    const den = Number(denominator);
    if (!den) return null;
    return Number(whole) + Number(numerator) / den;
  }

  const fractionMatch = trimmed.match(/^(\d+)\/(\d+)$/);
  if (fractionMatch) {
    const [, numerator, denominator] = fractionMatch;
    const den = Number(denominator);
    if (!den) return null;
    return Number(numerator) / den;
  }

  const decimal = Number(trimmed);
  return Number.isFinite(decimal) ? decimal : null;
}
