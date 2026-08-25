"use client";

import Link from 'next/link';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { IconButton } from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../AuthContext';
import { authedFetch } from '../utils/authedFetch';
import { capitalizeItemName } from '../utils/groceryItemMerge';
import type { GroceryListFormData } from './types';
import { useMealPlanGenerator } from './hooks/useMealPlanGenerator';
import MealPlanGenerateModal from './components/MealPlanGenerateModal';
import styles from './styles.module.scss';

export default function AddGroceryListPage() {
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const [checkedItems, setCheckedItems] = useState<boolean[]>([]);

  const router = useRouter();
  const { user, getFamilyUserIdsForCurrentUser, getMyRecipes } = useAuth();

  const { register, handleSubmit, watch, setValue } = useForm<GroceryListFormData>({
    defaultValues: {
      title: '',
      items: [],
      itemInput: '',
    },
  });

  const items = watch('items');
  const itemInput = watch('itemInput');

  const createListMutation = useMutation({
    mutationFn: async (payload: { name: string; items: string[] }) => {
      const response = await authedFetch('/api/myGroceryLists', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error('Failed to save grocery list.');
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['myGroceryLists'] });
    },
  });

  const setItems = (nextItems: string[]) => {
    setValue('items', nextItems);
  };

  const syncCheckedItems = (nextItems: string[]) => {
    setCheckedItems((prev) => nextItems.map((_item, index) => prev[index] ?? false));
  };

  const mealPlanGenerator = useMealPlanGenerator({
    userId: user?.uid,
    items,
    setItems,
    syncCheckedItems,
    getFamilyUserIdsForCurrentUser,
    getMyRecipes,
  });

  const handleAddItem = () => {
    const nextItem = capitalizeItemName(itemInput.trim());
    if (!nextItem) return;
    setValue('items', [...items, nextItem]);
    setCheckedItems((prev) => [...prev, false]);
    setValue('itemInput', '');
  };

  const handleDeleteItem = (itemIndex: number) => {
    setValue('items', items.filter((_item, index) => index !== itemIndex));
    setCheckedItems((prev) => prev.filter((_checked, index) => index !== itemIndex));
  };

  const handleToggleItemChecked = (itemIndex: number) => {
    setCheckedItems((prev) => prev.map((isChecked, index) => (index === itemIndex ? !isChecked : isChecked)));
  };

  const handleEditItem = (itemIndex: number, nextValue: string) => {
    const nextItems = items.map((item, index) => (index === itemIndex ? capitalizeItemName(nextValue) : item));
    setValue('items', nextItems);
  };

  const onSubmit = async (data: GroceryListFormData) => {
    setIsSaving(true);
    try {
      if (!user?.uid) {
        alert('You must be logged in to save a grocery list.');
        setIsSaving(false);
        return;
      }

      await createListMutation.mutateAsync({
        name: data.title,
        items: data.items,
      });

      router.push('/myGroceryLists');
    } catch (error) {
      console.error('Failed to save grocery list:', error);
      alert('Could not save grocery list. Please try again.');
      setIsSaving(false);
    }
  };

  return (
    <div>
      <div className={styles.pageContainer}>
        <Link href="/myGroceryLists" className={styles.backButton}>Back</Link>
        <div className={styles.headerRow}>
          <h1>Add Grocery List</h1>
        </div>

        <form className={styles.formContainer} onSubmit={handleSubmit(onSubmit)}>
          <div className={styles.container}>
            <input type="text" placeholder="Grocery List Title" {...register('title')} />
            <div className={styles.itemsInputRow}>
              <div className={styles.itemQuickAddRow}>
                <input
                  type="text"
                  placeholder="Add an item"
                  {...register('itemInput')}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      handleAddItem();
                    }
                  }}
                />
                <button type="button" className={styles.addItemButton} onClick={handleAddItem}>Add</button>
              </div>
              <button
                type="button"
                className={styles.generateFromMealPlanButton}
                onClick={mealPlanGenerator.openGenerateModal}
              >
                Generate From Meal Plan
              </button>
            </div>
            <ul className={styles.itemsList}>
              {items.map((item, index) => (
                <li key={`${item}-${index}`} className={styles.itemRow}>
                  <label className={styles.checkItemLabel}>
                    <input
                      type="checkbox"
                      checked={Boolean(checkedItems[index])}
                      onChange={() => handleToggleItemChecked(index)}
                    />
                    <input
                      type="text"
                      value={item}
                      className={`${styles.itemTextInput} ${checkedItems[index] ? styles.itemTextInputChecked : ''}`}
                      onChange={(event) => handleEditItem(index, event.target.value)}
                      placeholder="Grocery item"
                      aria-label={`Edit ${item || 'grocery item'}`}
                    />
                  </label>
                  <IconButton
                    className={styles.deleteItemIconButton}
                    onClick={() => handleDeleteItem(index)}
                    aria-label={`Delete ${item}`}
                    size="small"
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </li>
              ))}
            </ul>
          </div>

          <button className={styles.saveButton} type="submit" disabled={isSaving}>
            {isSaving ? 'Saving Grocery List...' : 'Save Grocery List'}
          </button>
        </form>
      </div>
      <MealPlanGenerateModal generator={mealPlanGenerator} />
    </div>
  );
}
