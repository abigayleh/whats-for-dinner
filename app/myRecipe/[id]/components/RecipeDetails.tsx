"use client";

import Image from 'next/image';
import { Checkbox } from '@mui/material';
import { useState } from 'react';
import BackButton from '../../../../components/BackButton/BackButton';
import RecipeNotes from '../../../../components/RecipeNotes/RecipeNotes';
import type { RecipeDetailsProps } from './types';
import styles from '../styles.module.scss';

export default function RecipeDetails({ recipe, onEdit, onDelete }: RecipeDetailsProps) {
  const [currentServings, setCurrentServings] = useState(recipe.servings || 2);

  const adjustServings = (delta: number) => {
    setCurrentServings((prev) => Math.max(1, prev + delta));
  };

  const getAdjustedIngredient = (quantity: number, measurement: string, name: string): string => {
    const originalServings = recipe.servings || 2;
    const ratio = currentServings / originalServings;
    const adjustedQuantity = quantity * ratio;
    const rounded = Math.round(adjustedQuantity * 100) / 100;
    return `${rounded} ${measurement} ${name}`;
  };

  return (
    <>
      <div className={styles.headerRow}>
        <div className={styles.headerBack}>
          <BackButton fallbackHref="/savedRecipes" />
        </div>
        <h1 className={styles.title}>{recipe.name}</h1>
        <div className={styles.headerActions}>
          <button type="button" className={styles.editButton} onClick={onEdit}>Edit</button>
          <button type="button" className={styles.deleteButton} onClick={onDelete}>Delete</button>
        </div>
      </div>

      <div className={styles.recipeContent}>
        <div className={styles.recipeImageAndIngredients}>
          <div className={styles.imageCard}>
            {recipe.imageUrl ? (
              <Image src={recipe.imageUrl} alt={recipe.name} width={550} height={380} unoptimized />
            ) : (
              <div className={styles.placeholderImage}>No image</div>
            )}
          </div>
          <div className={styles.ingredientsCard}>
            <div className={styles.servingsRow}>
              <h2 className={styles.sectionTitle}>Number of servings</h2>
              <div className={styles.servingsControl}>
                <button 
                  className={styles.servingsBtn} 
                  onClick={() => adjustServings(-1)}
                  aria-label="Decrease servings"
                >
                  −
                </button>
                <span className={styles.servingsValue}>{currentServings}</span>
                <button 
                  className={styles.servingsBtn}
                  onClick={() => adjustServings(1)}
                  aria-label="Increase servings"
                >
                  +
                </button>
              </div>
            </div>
            <h2 className={styles.sectionTitle}>Ingredients</h2>
            <ul>
              {(recipe.ingredients || []).map((ingredient, index) => (
                <li key={`${ingredient.name}-${index}`}>
                  <Checkbox color="primary" />
                  {getAdjustedIngredient(ingredient.quantity, ingredient.measurement, ingredient.name)}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className={styles.stepsCard}>
          <h2 className={styles.sectionTitle}>Steps</h2>
          <ol className={styles.stepsList}>
            {(recipe.steps || []).map((step, index) => (
              <li key={`${step}-${index}`}>{step}</li>
            ))}
          </ol>

          <RecipeNotes recipeId={String(recipe.recipeId || recipe.id)} isMyRecipe />
        </div>
      </div>
    </>
  );
}