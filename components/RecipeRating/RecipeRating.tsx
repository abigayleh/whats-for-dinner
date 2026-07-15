'use client';

import { Rating } from '@mui/material';
import { Timer } from '@mui/icons-material';
import RecipeSaveActions from './RecipeSaveActions';
import type { RecipeRatingProps } from './types';
import styles from './styles.module.scss';

export default function RecipeRating({
  recipeId,
  userRating,
  cookTime = 0,
  isMyRecipe = false,
  onFavoriteChange,
  onWantToTryChange,
  actions,
}: RecipeRatingProps) {
  const rating = typeof userRating === 'number' ? (userRating / 100) * 5 : null;

  return (
    <div className={styles.container}>
      <div className={styles.group}>
        {rating !== null && <Rating value={rating} readOnly />}
        {cookTime > 0 && (
          <div className={styles.cookTime}>
            <Timer style={{ color: 'var(--muted-soft)' }} />
            <span>{cookTime} min</span>
          </div>
        )}
      </div>
      <div className={styles.group}>
        <RecipeSaveActions
          recipeId={recipeId}
          isMyRecipe={isMyRecipe}
          onFavoriteChange={onFavoriteChange}
          onWantToTryChange={onWantToTryChange}
        />
        {actions}
      </div>
    </div>
  );
}
