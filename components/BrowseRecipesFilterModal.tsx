"use client";

import AppModal from './Modal/Modal';
import Filter from './Filter';
import type { BrowseRecipesFilterModalProps } from '../app/components/types';
import styles from '../app/styles.module.scss';

export default function BrowseRecipesFilterModal({ open, onClose, filterProps }: BrowseRecipesFilterModalProps) {
  return (
    <AppModal
      open={open}
      onClose={onClose}
      width="min(1180px, calc(100% - 24px))"
      padding="18px"
      className={styles.modalContent}
    >
      <Filter {...filterProps} />
    </AppModal>
  );
}