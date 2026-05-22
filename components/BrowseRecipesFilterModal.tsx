"use client";

import { Modal } from '@mui/material';
import Filter from './Filter';
import type { BrowseRecipesFilterModalProps } from '../app/components/types';
import styles from '../app/styles.module.scss';

export default function BrowseRecipesFilterModal({ open, onClose, filterProps }: BrowseRecipesFilterModalProps) {
  return (
    <Modal open={open} onClose={onClose}>
      <div className={styles.modalContent}>
        <Filter {...filterProps} />
      </div>
    </Modal>
  );
}