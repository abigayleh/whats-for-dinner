'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import styles from './Dropdown.module.scss';

export interface DropdownOption {
  value: string;
  label: string;
  disabled?: boolean;
  // Optional custom node (e.g. a coloured chip) shown for both the option row
  // and the selected value in the trigger. Falls back to label when absent.
  render?: ReactNode;
}

interface DropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  id?: string;
  // Extra class on the root wrapper. The root has no width of its own, so it
  // fills a block/flex-column field by default; pass a class to size it in a
  // toolbar or grid cell (a width, or flex: 0 0 auto).
  className?: string;
  // Smaller trigger for dense rows (e.g. a grocery list row).
  compact?: boolean;
}

type MenuRect = { top: number; left: number; width: number };

export default function Dropdown({
  value,
  onChange,
  options,
  placeholder = 'Select...',
  disabled = false,
  ariaLabel,
  id,
  className,
  compact = false,
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuRect, setMenuRect] = useState<MenuRect | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  const selected = options.find((option) => option.value === value) || null;

  const close = () => {
    setOpen(false);
    setActiveIndex(-1);
  };

  // The menu is portaled to <body> so an overflow:auto modal body can't clip it,
  // which means it must be positioned from the trigger's viewport rect.
  const updatePosition = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) setMenuRect({ top: rect.bottom + 4, left: rect.left, width: rect.width });
  };

  // Highlight the current value (or the first option) so Enter works right after
  // opening, whether the menu was opened by click or by keyboard.
  const openMenu = () => {
    updatePosition();
    setOpen(true);
    const current = options.findIndex((option) => option.value === value);
    setActiveIndex(current >= 0 ? current : options.length > 0 ? 0 : -1);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) close();
    };
    // Capture so a scroll inside any ancestor (a modal body) keeps the menu glued.
    const reposition = () => updatePosition();
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    };
  }, [open]);

  const commit = (option?: DropdownOption) => {
    if (!option || option.disabled) return;
    onChange(option.value);
    close();
    // A mouse click leaves focus on the (now-unmounting) option button; pull it
    // back to the trigger so Tab order continues from here.
    triggerRef.current?.focus();
  };

  // Skip disabled options when arrowing.
  const moveActive = (delta: number) => {
    if (options.length === 0) return;
    let next = activeIndex;
    for (let step = 0; step < options.length; step += 1) {
      next = (next + delta + options.length) % options.length;
      if (!options[next]?.disabled) {
        setActiveIndex(next);
        return;
      }
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (disabled) return;

    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openMenu();
      }
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        moveActive(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveActive(-1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (activeIndex >= 0) commit(options[activeIndex]);
        break;
      case 'Escape':
        // MUI's Modal only honours stopPropagation (not preventDefault) for its
        // own Escape close, so without this, Escape here would close the modal.
        event.preventDefault();
        event.stopPropagation();
        close();
        break;
      case 'Tab':
        close();
        break;
    }
  };

  return (
    <div className={`${styles.root} ${className || ''}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`${styles.trigger} ${compact ? styles.triggerCompact : ''}`}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
      >
        <span className={`${styles.triggerValue} ${selected ? '' : styles.triggerPlaceholder}`}>
          {selected ? selected.render ?? selected.label : placeholder}
        </span>
        <KeyboardArrowDownIcon className={`${styles.caret} ${open ? styles.caretOpen : ''}`} fontSize="small" />
      </button>

      {open && menuRect && typeof document !== 'undefined' &&
        createPortal(
          <ul
            ref={menuRef}
            className={styles.menu}
            role="listbox"
            aria-label={ariaLabel}
            style={{ top: menuRect.top, left: menuRect.left, minWidth: menuRect.width }}
          >
            {options.map((option, index) => (
              <li key={option.value} role="option" aria-selected={option.value === value}>
                <button
                  type="button"
                  className={`${styles.option} ${option.value === value ? styles.optionSelected : ''} ${
                    index === activeIndex ? styles.optionActive : ''
                  }`}
                  onClick={() => commit(option)}
                  onMouseEnter={() => setActiveIndex(index)}
                  disabled={option.disabled}
                >
                  {option.render ?? option.label}
                </button>
              </li>
            ))}
          </ul>,
          document.body
        )}
    </div>
  );
}
