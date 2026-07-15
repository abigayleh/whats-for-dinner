"use client";

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export const EXIT_DURATION = 220;
const MOVE_DURATION = 260;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * FLIP: records each child's box before paint, then animates it from its previous
 * box to its new one so CSS-grid reflows slide instead of snapping.
 * Children opt in with a `data-flip-key` attribute.
 */
export function useFlipGrid<T extends HTMLElement>(enabled = true) {
  const ref = useRef<T | null>(null);
  const boxes = useRef(new Map<string, DOMRect>());

  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid) return;

    // While disabled (mid-drag) dnd-kit owns the transforms, so drop the recorded
    // boxes: the next enabled render then re-measures instead of animating from a
    // dragged position and double-animating dnd-kit's own drop transition.
    if (!enabled || prefersReducedMotion()) {
      boxes.current = new Map();
      return;
    }

    const next = new Map<string, DOMRect>();
    grid.querySelectorAll<HTMLElement>('[data-flip-key]').forEach((el) => {
      const key = el.dataset.flipKey;
      if (!key) return;

      const box = el.getBoundingClientRect();
      next.set(key, box);

      const old = boxes.current.get(key);
      if (!old) return;

      const dx = old.left - box.left;
      const dy = old.top - box.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;

      // WAAPI keeps this off inline styles, so dnd-kit's transform stays untouched.
      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
        { duration: MOVE_DURATION, easing: 'ease' },
      );
    });

    boxes.current = next;
  });

  return ref;
}

/**
 * Keeps items that disappeared from `items` in the list for one exit animation,
 * re-inserted at the index they held, so they can fade out in place.
 */
export function useExitingItems<T>(items: T[], getKey: (item: T) => string) {
  const [exiting, setExiting] = useState<Array<{ item: T; index: number }>>([]);
  const prevItems = useRef<T[]>(items);
  const getKeyRef = useRef(getKey);
  getKeyRef.current = getKey;
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    const key = getKeyRef.current;
    const liveKeys = new Set(items.map(key));
    const gone = prevItems.current
      .map((item, index) => ({ item, index }))
      .filter((entry) => !liveKeys.has(key(entry.item)));
    prevItems.current = items;

    if (gone.length === 0 || prefersReducedMotion()) return;

    setExiting((current) => [...current, ...gone]);

    // `items` is rebuilt each render, so this effect reruns constantly — the timer is
    // tracked for unmount rather than cleaned up here, or it would never fire.
    const goneKeys = new Set(gone.map((entry) => key(entry.item)));
    timers.current.push(
      setTimeout(
        () => setExiting((current) => current.filter((entry) => !goneKeys.has(key(entry.item)))),
        EXIT_DURATION,
      ),
    );
  }, [items]);

  // Drop anything that came back (re-favorited mid-exit) so it never renders twice.
  const liveKeys = new Set(items.map(getKey));
  const stillExiting = exiting.filter((entry) => !liveKeys.has(getKey(entry.item)));

  const merged = [...items];
  stillExiting.forEach(({ item, index }) => merged.splice(Math.min(index, merged.length), 0, item));

  return { merged, exitingKeys: new Set(stillExiting.map((entry) => getKey(entry.item))) };
}
