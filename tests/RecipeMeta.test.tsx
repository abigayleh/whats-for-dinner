// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import RecipeMeta from '@/components/RecipeMeta/RecipeMeta';
import { renderWithProviders } from '@/tests/setup/renderWithProviders';

describe('RecipeMeta', () => {
  it('renders nothing when there is no cook time and no rating and rating is disabled', () => {
    const { container } = renderWithProviders(<RecipeMeta />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders the cook time when positive', () => {
    renderWithProviders(<RecipeMeta cookTime={15} />);
    expect(screen.getByText('15 min cook')).toBeInTheDocument();
  });

  it('does not render a zero or negative cook time', () => {
    const { container } = renderWithProviders(<RecipeMeta cookTime={0} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders a read-only rating with its numeric value when stars are present', () => {
    renderWithProviders(<RecipeMeta stars={4.5} />);
    expect(screen.getByText('4.5')).toBeInTheDocument();
    // Read-only MUI Rating exposes an img role labelled with the value.
    expect(screen.getByRole('img', { name: /4\.5 Stars/i })).toBeInTheDocument();
  });

  it('renders a separator between cook time and rating when both are present', () => {
    renderWithProviders(<RecipeMeta cookTime={15} stars={3} />);
    expect(screen.getByText('15 min cook')).toBeInTheDocument();
    expect(screen.getByText('3.0')).toBeInTheDocument();
    expect(screen.getByText('◆')).toBeInTheDocument();
  });

  it('shows no separator when only one item is present', () => {
    renderWithProviders(<RecipeMeta cookTime={15} />);
    expect(screen.queryByText('◆')).not.toBeInTheDocument();
  });

  it('shows empty interactive stars (no numeric value) when canRate but unrated', () => {
    const onRate = vi.fn();
    renderWithProviders(<RecipeMeta onRate={onRate} canRate />);
    // An interactive Rating exposes radio inputs; the value label is absent.
    expect(screen.getAllByRole('radio').length).toBeGreaterThan(0);
    expect(screen.queryByText(/^\d\.\d$/)).not.toBeInTheDocument();
  });

  it('calls onRate when an interactive star is clicked', () => {
    const onRate = vi.fn();
    renderWithProviders(<RecipeMeta onRate={onRate} canRate />);

    // MUI's radio inputs are visually hidden, so userEvent won't click them;
    // fireEvent targets the input directly.
    fireEvent.click(screen.getByRole('radio', { name: '4 Stars' }));
    expect(onRate).toHaveBeenCalledWith(4);
  });

  it('renders read-only stars (no radios) when a rating exists but canRate is false', () => {
    renderWithProviders(<RecipeMeta stars={4} />);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });
});