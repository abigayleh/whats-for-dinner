// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const back = vi.fn();
const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ back, push }),
}));

import BackButton from '@/components/BackButton/BackButton';
import { renderWithProviders } from '@/tests/setup/renderWithProviders';

afterEach(() => {
  back.mockReset();
  push.mockReset();
});

describe('BackButton', () => {
  it('renders a Back button', () => {
    renderWithProviders(<BackButton />);
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();
  });

  describe('with history to go back to', () => {
    beforeEach(() => {
      Object.defineProperty(window.history, 'length', { value: 3, configurable: true });
    });

    it('calls router.back() and does not push the fallback', async () => {
      const user = userEvent.setup();
      renderWithProviders(<BackButton fallbackHref="/home" />);
      await user.click(screen.getByRole('button', { name: 'Back' }));
      expect(back).toHaveBeenCalledTimes(1);
      expect(push).not.toHaveBeenCalled();
    });
  });

  describe('with no history (deep link)', () => {
    beforeEach(() => {
      Object.defineProperty(window.history, 'length', { value: 1, configurable: true });
    });

    it('pushes the fallback href instead of going back', async () => {
      const user = userEvent.setup();
      renderWithProviders(<BackButton fallbackHref="/home" />);
      await user.click(screen.getByRole('button', { name: 'Back' }));
      expect(push).toHaveBeenCalledWith('/home');
      expect(back).not.toHaveBeenCalled();
    });

    it('defaults the fallback to "/" when none is given', async () => {
      const user = userEvent.setup();
      renderWithProviders(<BackButton />);
      await user.click(screen.getByRole('button', { name: 'Back' }));
      expect(push).toHaveBeenCalledWith('/');
    });
  });
});
