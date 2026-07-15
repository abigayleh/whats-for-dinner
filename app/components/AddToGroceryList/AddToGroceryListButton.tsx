"use client";

import { useState } from 'react';
import AddToGroceryListModal from './AddToGroceryListModal';
import type { MergeableIngredient } from '../../utils/groceryItemMerge';
import styles from './styles.module.scss';

interface AddToGroceryListButtonProps {
  ingredients: MergeableIngredient[];
  baseServings: number;
  currentServings: number;
}

export default function AddToGroceryListButton({
  ingredients,
  baseServings,
  currentServings,
}: AddToGroceryListButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button type="button" className={styles.triggerButton} onClick={() => setIsOpen(true)}>
        Add to Grocery List
      </button>
      <AddToGroceryListModal
        open={isOpen}
        onClose={() => setIsOpen(false)}
        ingredients={ingredients}
        baseServings={baseServings}
        initialServings={currentServings}
      />
    </>
  );
}
