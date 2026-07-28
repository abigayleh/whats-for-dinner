'use client';

import React from 'react';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import BackButton from '../../../components/BackButton/BackButton';
import RecipeNotes from '../../../components/RecipeNotes/RecipeNotes';
import RecipeSaveActions from '../../../components/RecipeRating/RecipeSaveActions';
import RecipeMeta from '../../../components/RecipeMeta/RecipeMeta';
import RecipeIngredientsCard from './components/RecipeIngredientsCard';
import { useRecipeDetails } from './hooks/useRecipeDetails';
import { useIsRecipeSaved } from './hooks/useIsRecipeSaved';
import { useUserRating } from '../../hooks/useUserRating';
import { ratingToStars } from '../../utils/recipeRating';
import styles from './styles.module.scss';

export default function RecipePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const recipeId = String(params?.id || '');
  const { recipe, currentServings, loading, error, adjustServings, getAdjustedAmount } = useRecipeDetails(recipeId);
  const isSaved = useIsRecipeSaved(recipeId);
  const { stars, saveStars, canRate } = useUserRating(recipeId, false);

  if (loading) return <div className={styles.page}>Loading...</div>;
  if (error || !recipe) return <div className={styles.page}>Error: {error}</div>;

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div className={styles.headerBack}>
          <BackButton fallbackHref="/browse" />
        </div>
        <div className={styles.headerCenter}>
          <h1 className={styles.title}>{recipe.title}</h1>
          <RecipeMeta
            cookTime={recipe.readyInMinutes}
            stars={stars ?? ratingToStars(recipe.spoonacularScore)}
            onRate={saveStars}
            canRate={isSaved && canRate}
          />
        </div>
        {isSaved && (
          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.editButton}
              onClick={() => router.push(`/myRecipe/${recipeId}/edit?source=spoonacular`)}
            >
              Edit
            </button>
          </div>
        )}
      </div>
      <div>
        <div className={styles.hero}>
          <div className={styles.imageCard}>
            <div className={styles.saveActionsOverlay}>
              <RecipeSaveActions recipeId={recipeId} isMyRecipe={false} />
            </div>
            <Image src={recipe.image} alt={recipe.title} width={550} height={380} />
          </div>
          <RecipeIngredientsCard
            recipe={recipe}
            currentServings={currentServings}
            onAdjustServings={adjustServings}
            getAdjustedAmount={getAdjustedAmount}
          />
        </div>
        <div className={styles.stepsCard}>
          <h2 className={styles.sectionTitle}>Steps</h2>
          <div
            dangerouslySetInnerHTML={{ __html: recipe.instructions }}
          />
        </div>

        {isSaved && <RecipeNotes recipeId={recipeId} />}
      </div>
    </div>
  );
}
