'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import RecipeRating from '../../../components/RecipeRating/RecipeRating';
import { Checkbox } from '@mui/material';
import BackButton from '../../../components/BackButton/BackButton';
import type { Ingredient, Recipe } from './types';
import styles from './styles.module.scss';

const API_KEY = '712175d5f1cb4b39a347074704e6f782';

export default function RecipePage({ params }: { params: { id: string } }) {
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [currentServings, setCurrentServings] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchRecipe = async () => {
      try {
        const res = await fetch(
          `https://api.spoonacular.com/recipes/${params.id}/information?apiKey=${API_KEY}`
        );
        if (!res.ok) throw new Error('Failed to fetch recipe');
        const data = await res.json();
        setRecipe(data);
        setCurrentServings(data.servings || 1);
        setLoading(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        setLoading(false);
      }
    };

    fetchRecipe();
  }, [params.id]);

  const adjustServings = (delta: number) => {
    setCurrentServings((prev) => Math.max(1, prev + delta));
  };

  const getAdjustedAmount = (ingredient: Ingredient): string => {
    if (!recipe || !ingredient.amount) return ingredient.original;
    
    const ratio = currentServings / (recipe.servings || 1);
    const adjustedAmount = ingredient.amount * ratio;
    
    // Round to a reasonable decimal place
    const rounded = Math.round(adjustedAmount * 100) / 100;
    return `${rounded} ${ingredient.unit || ''} ${ingredient.original.split(' ').slice(2).join(' ')}`.trim();
  };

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
              {recipe.extendedIngredients.map((ingredient: Ingredient) => (
                <li key={ingredient.id}>
                  <Checkbox color="primary" />
                  {getAdjustedAmount(ingredient)}
                </li>
              ))}
            </ul>
          </div>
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
