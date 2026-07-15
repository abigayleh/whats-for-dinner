import { useEffect, useRef } from 'react';

// Grows a one-line textarea to fit its text, so a long value is never truncated.
function autoGrow(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

// Keeps a set of one-line textareas sized to their text. `register`'s identity
// changes each render, so React re-runs it and heights track the value for free;
// the listener covers resizes, which re-wrap the text without re-rendering.
export function useAutoGrowTextareas<K>() {
  const elements = useRef<Map<K, HTMLTextAreaElement>>(new Map());

  useEffect(() => {
    const handleResize = () => elements.current.forEach(autoGrow);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // `track: false` still grows the element but keeps it out of the map — for a
  // drag overlay, which duplicates a live row and would clobber its entry.
  const register = (key: K, options?: { track?: boolean }) => (el: HTMLTextAreaElement | null) => {
    autoGrow(el);
    if (options?.track === false) return;
    if (el) elements.current.set(key, el);
    else elements.current.delete(key);
  };

  return { register, elements };
}
