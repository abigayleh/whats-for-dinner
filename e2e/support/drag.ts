import type { Locator, Page } from '@playwright/test';

/**
 * dnd-kit drag helpers. There is no single approach because the app configures
 * two different sensor sets:
 *
 *  - Handle mode (grocery LIST cards) registers a KeyboardSensor, so a drag can be
 *    driven by keystrokes — fully deterministic, no coordinates involved.
 *  - Row mode (grocery ITEMS), SortableRecipeGrid and FolderTabsRow register only
 *    Mouse/Touch sensors, so those need simulated pointer movement.
 *
 * Prefer keyboardDrag wherever a KeyboardSensor exists.
 */

/** Space to lift, arrow keys to move, Space to drop. */
export async function keyboardDrag(
  handle: Locator,
  direction: 'down' | 'up' | 'left' | 'right',
  steps = 1
) {
  const key = {
    down: 'ArrowDown',
    up: 'ArrowUp',
    left: 'ArrowLeft',
    right: 'ArrowRight',
  }[direction];

  // Lifting renders a DragOverlay clone that duplicates the handle's label, so
  // pin to the original element before the drag starts.
  const grip = handle.first();
  await grip.focus();
  await grip.press(' ');
  for (let i = 0; i < steps; i += 1) {
    await grip.press(key);
  }
  await grip.press(' ');
}

/**
 * Press, move in several increments, release. The increments matter: dnd-kit's
 * MouseSensor arms on a 4px move and then needs continued movement to compute a
 * drop target, so a single jump from A to B registers as no drag at all.
 */
export async function mouseDrag(page: Page, source: Locator, target: Locator, steps = 12) {
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error('Cannot drag: an element has no bounding box');

  const startX = from.x + from.width / 2;
  const startY = from.y + from.height / 2;
  const endX = to.x + to.width / 2;
  const endY = to.y + to.height / 2;

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  // Clear the activation distance before aiming at the target.
  await page.mouse.move(startX + 6, startY + 6, { steps: 2 });

  for (let i = 1; i <= steps; i += 1) {
    await page.mouse.move(
      startX + ((endX - startX) * i) / steps,
      startY + ((endY - startY) * i) / steps,
      { steps: 2 }
    );
  }

  // Settle on the target so closestCenter resolves before the drop.
  await page.mouse.move(endX, endY, { steps: 2 });
  await page.mouse.up();
}
