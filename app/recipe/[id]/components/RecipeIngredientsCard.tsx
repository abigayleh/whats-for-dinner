import React from 'react';
import { Checkbox } from '@mui/material';
import type { Ingredient, Recipe } from '../types';
import styles from '../styles.module.scss';

type RecipeIngredientsCardProps = {
  recipe: Recipe;
  currentServings: number;
  onAdjustServings: (delta: number) => void;
  getAdjustedAmount: (ingredient: Ingredient) => string;
};

export default function RecipeIngredientsCard({
  recipe,
  currentServings,
  onAdjustServings,
  getAdjustedAmount,
}: RecipeIngredientsCardProps) {
  return (
    <div className={styles.ingredientsCard}>
      <div className={styles.servingsRow}>
        <h2 className={styles.sectionTitle}>Number of servings</h2>
        <div className={styles.servingsControl}>
          <button className={styles.servingsBtn} onClick={() => onAdjustServings(-1)} aria-label="Decrease servings">
            −
          </button>
          <span className={styles.servingsValue}>{currentServings}</span>
          <button className={styles.servingsBtn} onClick={() => onAdjustServings(1)} aria-label="Increase servings">
            +
          </button>
        </div>
      </div>

      <h2 className={styles.sectionTitle}>Ingredients</h2>
      <ul>
        {recipe.extendedIngredients.map((ingredient: Ingredient) => (
          <li key={ingredient.id}>
            <Checkbox color="primary" />
            {getAdjustedAmount(ingredient)}
          </li>
        ))}
      </ul>
    </div>
  );
}
