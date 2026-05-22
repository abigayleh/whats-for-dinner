'use client';

import React from 'react';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import RecipeRating from '../../../components/RecipeRating/RecipeRating';
import BackButton from '../../../components/BackButton/BackButton';
import RecipeIngredientsCard from './components/RecipeIngredientsCard';
import { useRecipeDetails } from './hooks/useRecipeDetails';
import styles from './styles.module.scss';

export default function RecipePage() {
  const params = useParams<{ id: string }>();
  const recipeId = String(params?.id || '');
  const { recipe, currentServings, loading, error, adjustServings, getAdjustedAmount } = useRecipeDetails(recipeId);

  if (loading) return <div className={styles.page}>Loading...</div>;
  if (error || !recipe) return <div className={styles.page}>Error: {error}</div>;

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div className={styles.headerBack}>
          <BackButton fallbackHref="/" />
        </div>
        <h1 className={styles.title}>{recipe.title}</h1>
      </div>
      <div>
        <div className={styles.hero}>
          <div className={styles.imageCard}>
            <Image src={recipe.image} alt={recipe.title} width={550} height={380} />
            <RecipeRating recipeId={recipe.id} userRating={recipe.spoonacularScore} cookTime={recipe.readyInMinutes} />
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
      </div>
    </div>
  );
}
