"use client";

import { Modal } from '@mui/material';
import type { CSSProperties, ReactNode } from 'react';
import styles from './Modal.module.scss';

interface AppModalProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  // Blocks backdrop/Esc close while an action is in flight.
  busy?: boolean;
  variant?: 'default' | 'danger';
  // Omit for a content-sized box; pass e.g. 'min(520px, calc(100% - 24px))'.
  width?: string;
  padding?: string;
  // Extra classes for content-specific layout (flex, max-height, header bleed).
  className?: string;
}

export default function AppModal({
  open,
  onClose,
  children,
  busy = false,
  variant = 'default',
  width,
  padding,
  className,
}: AppModalProps) {
  const style: CSSProperties = {};
  if (width) style.width = width;
  if (padding) style.padding = padding;

  const shellClass = [styles.shell, variant === 'danger' ? styles.danger : '', className]
    .filter(Boolean)
    .join(' ');

  return (
    <Modal open={open} onClose={busy ? undefined : onClose}>
      <div className={shellClass} style={style}>
        {children}
      </div>
    </Modal>
  );
}
