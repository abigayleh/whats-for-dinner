import React from 'react';
import AddToGroceryListButton from '../../../components/AddToGroceryList/AddToGroceryListButton';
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
  // Amounts are per the recipe's own servings — the modal rescales from there.
  const groceryIngredients = recipe.extendedIngredients.map((ingredient) => ({
    name: ingredient.nameClean || ingredient.name || ingredient.originalName || ingredient.original,
    quantity: Number.isFinite(ingredient.amount) ? ingredient.amount : null,
    unit: ingredient.unit || '',
  }));

  return (
    <div className={styles.ingredientsCard}>
      <div className={styles.servingsRow}>
        <h2 className={styles.servingsLabel}>Number of servings</h2>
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

      <div className={styles.cardDivider} />
      <div className={styles.ingredientsHeaderRow}>
        <h2 className={styles.sectionTitle}>Ingredients</h2>
        <AddToGroceryListButton
          ingredients={groceryIngredients}
          baseServings={recipe.servings}
          currentServings={currentServings}
        />
      </div>
      <ul className={styles.ingredientsList}>
        {recipe.extendedIngredients.map((ingredient: Ingredient) => (
          <li key={ingredient.id} className={styles.ingredientRow}>
            <span className={styles.ingredientCheck} aria-hidden="true" />
            <span className={styles.ingredientName}>{getAdjustedAmount(ingredient)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
