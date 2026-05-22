"use client";

import Image from 'next/image';
import Link from 'next/link';
import RecipeRating from './RecipeRating/RecipeRating';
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
        <div className={styles.loadingBlock}>
          <Image src="/loading.gif" alt="Loading..." width={384} height={260} unoptimized />
          <span>Getting your order ready...</span>
        </div>
      ) : (
        <div className={styles.cardsGrid}>
          {recipeList.map((recipe) => (
            <div key={recipe.id} className={styles.recipeCard}>
              <Link href={`/recipe/${recipe.id}`}>
                <h2>{recipe.title}</h2>
                <Image src={recipe.image} alt={recipe.title} width={450} height={320} />
              </Link>
              <RecipeRating recipeId={recipe.id} userRating={recipe.spoonacularScore} cookTime={recipe.readyInMinutes} />
            </div>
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