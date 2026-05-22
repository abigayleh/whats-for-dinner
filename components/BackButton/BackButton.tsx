"use client";

import { useRouter } from 'next/navigation';
import type { BackButtonProps } from './types';
import styles from './styles.module.scss';

export default function BackButton({ fallbackHref = '/' }: BackButtonProps) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
      return;
    }

    router.push(fallbackHref);
  };

  return (
    <button type="button" onClick={handleBack} className={styles.backButton}>
      Back
    </button>
  );
}
