"use client";

import { Modal } from '@mui/material';
import Filter from '../../components/Filter';
import type { BrowseRecipesFilterModalProps } from './types';
import styles from '../styles.module.scss';

export default function BrowseRecipesFilterModal({ open, onClose, filterProps }: BrowseRecipesFilterModalProps) {
  return (
    <Modal open={open} onClose={onClose}>
      <div className={styles.modalContent}>
        <Filter {...filterProps} />
      </div>
    </Modal>
  );
}