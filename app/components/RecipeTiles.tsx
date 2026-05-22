"use client";

import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import appStyles from '../styles.module.scss';
import styles from './RecipeTiles.module.scss';

export type RecipeTileItem = {
  id: string | number;
  title: string;
  image?: string;
  href?: string;
  unoptimizedImage?: boolean;
};

type RecipeTilesProps<T extends RecipeTileItem> = {
  items: T[];
  emptyText?: string;
  onSelect?: (item: T) => void;
  renderFooter?: (item: T) => ReactNode;
};

export default function RecipeTiles<T extends RecipeTileItem>({
  items,
  emptyText,
  onSelect,
  renderFooter,
}: RecipeTilesProps<T>) {
  if (items.length === 0) {
    return emptyText ? <div className={appStyles.emptyState}>{emptyText}</div> : null;
  }

  return (
    <div className={appStyles.cardsGrid}>
      {items.map((item) => {
        const content = (
          <>
            <span>{item.title}</span>
            {item.image ? (
              <Image
                src={item.image}
                alt={item.title}
                width={450}
                height={320}
                unoptimized={item.unoptimizedImage}
              />
            ) : (
              <div className={appStyles.placeholderImage}>No image</div>
            )}
          </>
        );

        return (
          <div key={String(item.id)} className={appStyles.recipeCard}>
            {item.href ? (
              <Link href={item.href}>{content}</Link>
            ) : (
              <button
                type="button"
                className={styles.selectCardButton}
                onClick={() => onSelect?.(item)}
              >
                {content}
              </button>
            )}
            {renderFooter ? renderFooter(item) : null}
          </div>
        );
      })}
    </div>
  );
}
