"use client";

import React, { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import RecipeRating from '../RecipeRating/RecipeRating';
import styles from './RecipeCard.module.scss';

export interface RecipeCardData {
  id: string | number;
  title: string;
  image?: string;
  imageAlt?: string;
}

export interface RecipeCardProps<T extends RecipeCardData> {
  recipe: T;
  href?: string;
  onClick?: (recipe: T) => void;
  showRating?: boolean;
  ratingRecipeId?: string;
  userRating?: number;
  ratingEditable?: boolean;
  cookTime?: number;
  isMyRecipe?: boolean;
  onFavoriteChange?: (recipeId: string, isFavorite: boolean) => void;
  onWantToTryChange?: (recipeId: string, isWantToTry: boolean) => void;
  onFolderChange?: (folderId: string, recipeId: string, isMyRecipe: boolean, added: boolean) => void;
  // Rendered in the footer beside the save actions. Needs `showRating` — there is no
  // other slot for it.
  actions?: ReactNode;
  className?: string;
  imageSize?: 'small' | 'medium' | 'large';
  unoptimizedImage?: boolean;
  compact?: boolean;
}

/**
 * Unified RecipeCard component used across Browse Recipes, Saved Recipes, 
 * Recipe/MyRecipe pages, and Meal Planner modal for consistent design.
 * 
 * Supports:
 * - Display modes: compact (grid), detailed (full page)
 * - Link navigation or click handler
 * - Footer content (ratings, additional info)
 * - Action buttons (edit, delete, favorite, etc.)
 */
export default function RecipeCard<T extends RecipeCardData>({
  recipe,
  href,
  onClick,
  showRating = false,
  ratingRecipeId,
  userRating,
  ratingEditable = false,
  cookTime = 0,
  isMyRecipe = false,
  onFavoriteChange,
  onWantToTryChange,
  onFolderChange,
  actions,
  className = '',
  imageSize = 'medium',
  unoptimizedImage = false,
  compact = false,
}: RecipeCardProps<T>) {
  const imageDimensions = {
    small: { width: 300, height: 200 },
    medium: { width: 450, height: 320 },
    large: { width: 550, height: 380 },
  };

  const { width, height } = imageDimensions[imageSize];

  const mediaAndTitle = (
    <>
      <div className={styles.imageContainer}>
        {recipe.image ? (
          <Image
            src={recipe.image}
            alt={recipe.imageAlt || recipe.title}
            width={width}
            height={height}
            className={styles.image}
            unoptimized={unoptimizedImage}
          />
        ) : (
          <div className={styles.imagePlaceholder}>No image</div>
        )}
      </div>
      <div className={styles.content}>
        <h3 className={styles.title}>{recipe.title}</h3>
      </div>
    </>
  );

  const ratingSection = showRating ? (
    <div className={styles.footer}>
      <RecipeRating
        recipeId={ratingRecipeId || String(recipe.id)}
        userRating={userRating}
        ratingEditable={ratingEditable}
        cookTime={cookTime}
        isMyRecipe={isMyRecipe}
        onFavoriteChange={onFavoriteChange}
        onWantToTryChange={onWantToTryChange}
        onFolderChange={onFolderChange}
        actions={actions}
      />
    </div>
  ) : null;

  const cardContent = (
    <div className={`${styles.card} ${compact ? styles.compact : ''} ${className}`}>
      {href ? (
        <Link href={href} className={styles.cardLink}>
          {mediaAndTitle}
        </Link>
      ) : (
        mediaAndTitle
      )}

      {ratingSection}
    </div>
  );

  // Render as link if href provided
  if (href) {
    return cardContent;
  }

  // Render as button if onClick handler provided
  if (onClick) {
    return (
      <button
        className={styles.cardButton}
        onClick={() => onClick(recipe)}
        type="button"
        aria-label={`Select ${recipe.title}`}
      >
        {cardContent}
      </button>
    );
  }

  // Render as static card
  return cardContent;
}
