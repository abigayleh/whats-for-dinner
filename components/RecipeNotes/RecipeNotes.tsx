'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../app/AuthContext';
import styles from './styles.module.scss';

interface RecipeNotesProps {
  recipeId: string;
  isMyRecipe?: boolean;
}

export default function RecipeNotes({ recipeId, isMyRecipe = false }: RecipeNotesProps) {
  const { user, getUserRecipeById, updateRecipeNotes } = useAuth();
  const [notes, setNotes] = useState('');
  const [savedNotes, setSavedNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!user) return;

    const fetchNotes = async () => {
      try {
        const data = await getUserRecipeById(recipeId, { isMyRecipe });
        const existingNotes = data?.notes || '';
        setNotes(existingNotes);
        setSavedNotes(existingNotes);
      } catch (error) {
        console.error('Error fetching recipe notes:', error);
      }
    };
    fetchNotes();
  }, [recipeId, user, getUserRecipeById, isMyRecipe]);

  const handleBlur = async () => {
    if (notes === savedNotes) return;

    setIsSaving(true);
    try {
      await updateRecipeNotes(recipeId, notes, { isMyRecipe });
      setSavedNotes(notes);
    } catch (error) {
      console.error('Error saving recipe notes:', error);
      alert('Could not save your notes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className={styles.notesCard}>
      <h2 className={styles.sectionTitle}>Notes</h2>
      <textarea
        className={styles.notesInput}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        onBlur={handleBlur}
        placeholder="Add your own notes about this recipe..."
        rows={4}
      />
      {isSaving && <span className={styles.savingText}>Saving...</span>}
    </div>
  );
}
