"use client";

import { useGoBack } from '../../app/hooks/useGoBack';
import type { BackButtonProps } from './types';
import styles from './styles.module.scss';

export default function BackButton({ fallbackHref = '/' }: BackButtonProps) {
  const handleBack = useGoBack(fallbackHref);

  return (
    <button type="button" onClick={handleBack} className={styles.backButton}>
      Back
    </button>
  );
}
