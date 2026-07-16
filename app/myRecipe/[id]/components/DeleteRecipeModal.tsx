"use client";

import AppModal from '../../../../components/Modal/Modal';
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
    <AppModal open={open} onClose={onClose} busy={isDeleting} variant="danger" width="min(520px, calc(100% - 24px))">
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
    </AppModal>
  );
}