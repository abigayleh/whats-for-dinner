"use client";

import RecipeCard from './RecipeCard/RecipeCard';
import RecipeCardSkeletonGrid from './RecipeCardSkeleton/RecipeCardSkeletonGrid';
import type { BrowseRecipesContentProps } from '../app/components/types';
import styles from '../app/styles.module.scss';

export default function BrowseRecipesContent({
  loading,
  isFetchingMore,
  recipeList,
  loadMoreRef,
}: BrowseRecipesContentProps) {
  return (
    <>
      {loading ? (
        <RecipeCardSkeletonGrid />
      ) : (
        <div className={styles.cardsGrid}>
          {recipeList.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={{
                id: recipe.id,
                title: recipe.title,
                image: recipe.image,
              }}
              href={`/recipe/${recipe.id}`}
              showRating
              userRating={recipe.spoonacularScore}
              cookTime={recipe.readyInMinutes}
            />
          ))}
        </div>
      )}

      {!loading && <div ref={loadMoreRef} className={styles.infiniteLoadAnchor} />}

      {isFetchingMore && (
        <div className={styles.loadingBlock}>
          <span>Loading more recipes...</span>
        </div>
      )}
    </>
  );
}