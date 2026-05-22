"use client";

import Link from 'next/link';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { useAuth } from '../AuthContext';
import type { GroceryListFormData } from './types';
import styles from './styles.module.scss';

export default function AddGroceryListPage() {
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();
  const { user } = useAuth();

  const { register, handleSubmit, watch, setValue } = useForm<GroceryListFormData>({
    defaultValues: {
      title: '',
      items: [],
      itemInput: '',
    },
  });

  const items = watch('items');
  const itemInput = watch('itemInput');

  const handleAddItem = () => {
    const nextItem = itemInput.trim();
    if (!nextItem) return;
    setValue('items', [...items, nextItem]);
    setValue('itemInput', '');
  };

  const handleDeleteItem = (itemIndex: number) => {
    setValue('items', items.filter((_item, index) => index !== itemIndex));
  };

  const onSubmit = async (data: GroceryListFormData) => {
    setIsSaving(true);
    try {
      const userId = String(user?.uid || '').trim();
      if (!userId) {
        alert('You must be logged in to save a grocery list.');
        setIsSaving(false);
        return;
      }

      const response = await fetch('/api/myGroceryLists', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: data.title,
          userId,
          items: data.items,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to save grocery list.');
      }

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
        <div className={styles.headerRow}>
          <Link href="/myGroceryLists" className={styles.backButton}>Back</Link>
          <h1>Add Grocery List</h1>
          <div className={styles.headerSpacer} aria-hidden="true" />
        </div>

        <form className={styles.formContainer} onSubmit={handleSubmit(onSubmit)}>
          <div className={styles.container}>
            <input type="text" placeholder="Grocery List Title" {...register('title')} />
            <div className={styles.itemsInputRow}>
              <input type="text" placeholder="Add an item" {...register('itemInput')} />
              <button type="button" className={styles.addItemButton} onClick={handleAddItem}>Add</button>
            </div>
            <ul className={styles.itemsList}>
              {items.map((item, index) => (
                <li key={`${item}-${index}`} className={styles.itemRow}>
                  <span>{item}</span>
                  <button
                    type="button"
                    className={styles.deleteItemButton}
                    onClick={() => handleDeleteItem(index)}
                    aria-label={`Delete ${item}`}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <button className={styles.saveButton} type="submit" disabled={isSaving}>
            {isSaving ? 'Saving Grocery List...' : 'Save Grocery List'}
          </button>
        </form>
      </div>
    </div>
  );
}
