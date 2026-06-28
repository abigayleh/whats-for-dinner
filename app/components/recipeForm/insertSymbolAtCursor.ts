export function insertSymbolAtCursor(
  textarea: HTMLTextAreaElement | null,
  currentValue: string,
  symbol: string
): { nextValue: string; nextCursor: number } {
  const start = textarea?.selectionStart ?? currentValue.length;
  const end = textarea?.selectionEnd ?? currentValue.length;
  const nextValue = currentValue.slice(0, start) + symbol + currentValue.slice(end);
  return { nextValue, nextCursor: start + symbol.length };
}
