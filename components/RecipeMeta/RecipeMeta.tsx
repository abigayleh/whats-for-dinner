'use client';

import React from 'react';
import { Rating } from '@mui/material';
import styles from './styles.module.scss';

interface RecipeMetaProps {
  cookTime?: number | null;
  stars?: number | null;
  onRate?: (stars: number | null) => void;
  canRate?: boolean;
}

// The strip under a recipe title: "15 MIN COOK ◆ ★★★★☆ 4.5". Each half renders only
// when it has something to say, so one missing value leaves no stray separator.
export default function RecipeMeta({ cookTime, stars, onRate, canRate = false }: RecipeMetaProps) {
  const hasCookTime = typeof cookTime === 'number' && cookTime > 0;
  const hasRating = typeof stars === 'number' && stars > 0;
  const interactive = canRate && Boolean(onRate);

  const items: React.ReactNode[] = [];

  if (hasCookTime) {
    items.push(<span key="cookTime">{cookTime} min cook</span>);
  }

  // Unrated stays blank unless you can rate — then empty stars are the only affordance.
  if (hasRating || interactive) {
    items.push(
      <span key="rating" className={styles.rating}>
        <Rating
          className="recipeStars"
          value={stars ?? null}
          precision={0.5}
          size="small"
          readOnly={!interactive}
          onChange={(_event, value) => onRate?.(value)}
        />
        {hasRating && <span className={styles.ratingValue}>{stars.toFixed(1)}</span>}
      </span>
    );
  }

  if (items.length === 0) return null;

  return (
    <div className={styles.meta}>
      {items.map((item, index) => (
        <React.Fragment key={index}>
          {index > 0 && <span className={styles.separator} aria-hidden="true">◆</span>}
          {item}
        </React.Fragment>
      ))}
    </div>
  );
}
