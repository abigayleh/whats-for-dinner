"use client";

import { Modal } from '@mui/material';
import type { DeleteRecipeModalProps } from './types';
import styles from '../styles.module.scss';

export default function DeleteRecipeModal({
  open,
  recipeName,
  isDeleting,
  onClose,
  onConfirm,
}: DeleteRecipeModalProps) {
  return (
    <Modal open={open} onClose={() => !isDeleting && onClose()}>
      <div className={styles.deleteModalContent}>
        <h3 className={styles.deleteModalTitle}>Delete Recipe?</h3>
        <p className={styles.deleteModalText}>
          This will permanently remove
          <strong> {recipeName}</strong>
          . This action cannot be undone.
        </p>
        <div className={styles.deleteModalActions}>
          <button
            type="button"
            className={styles.deleteCancelButton}
            onClick={onClose}
            disabled={isDeleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className={styles.deleteConfirmButton}
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? 'Deleting...' : 'Delete Recipe'}
          </button>
        </div>
      </div>
    </Modal>
  );
}