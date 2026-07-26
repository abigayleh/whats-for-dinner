"use client";

import Image from 'next/image';
import { Tooltip } from '@mui/material';
import { useEffect, useState } from 'react';
import BackButton from '../../../../components/BackButton/BackButton';
import RecipeNotes from '../../../../components/RecipeNotes/RecipeNotes';
import RecipeMeta from '../../../../components/RecipeMeta/RecipeMeta';
import AddToGroceryListButton from '../../../components/AddToGroceryList/AddToGroceryListButton';
import { useUserRating } from '../../../hooks/useUserRating';
import { useCheckedIngredients } from '../../../hooks/useCheckedIngredients';
import ConvertUnitModal from './ConvertUnitModal';
import { getUnitType, detectDominantSystem, convertQuantity } from '../../../utils/unitConversion';
import { formatQuantityAsFraction } from '../../../utils/parseQuantity';
import { normalizeSteps } from '../../../savedRecipes/types';
import { groupIngredientsBySections, groupSteps } from '../../../utils/recipeSections';
import type { RecipeDetailsProps } from './types';
import styles from '../styles.module.scss';

export default function RecipeDetails({ recipe, onEdit, onDelete, onConvertIngredient, onConvertAll }: RecipeDetailsProps) {
  const [currentServings, setCurrentServings] = useState(recipe.servings || 2);
  const [convertingIndex, setConvertingIndex] = useState<number | null>(null);
  const { isChecked, toggle } = useCheckedIngredients<number>();
  const { stars, saveStars, canRate } = useUserRating(String(recipe.recipeId || recipe.id), true);

  // The edit modal can change the base servings — resync, or every quantity below
  // would scale off the old base.
  useEffect(() => {
    setCurrentServings(recipe.servings || 2);
  }, [recipe.servings]);

  const adjustServings = (delta: number) => {
    setCurrentServings((prev) => Math.max(1, prev + delta));
  };

  const WHOLE_NUMBER_UNITS = new Set(['grams', 'ml']);

  const getAdjustedQuantity = (quantity: number, measurement: string): number => {
    const originalServings = recipe.servings || 2;
    const ratio = currentServings / originalServings;
    const adjustedQuantity = quantity * ratio;
    return WHOLE_NUMBER_UNITS.has(measurement.toLowerCase())
      ? Math.round(adjustedQuantity)
      : Math.round(adjustedQuantity * 100) / 100;
  };

  // Base quantities, not the servings-adjusted ones — the modal rescales from recipe.servings.
  const groceryIngredients = (recipe.ingredients || []).map((ingredient) => ({
    name: ingredient.name,
    quantity: ingredient.quantity,
    unit: ingredient.measurement,
  }));

  const dominantSystem = detectDominantSystem((recipe.ingredients || []).map((ingredient) => ingredient.measurement));
  const convertToggleLabel = dominantSystem === 'us' ? 'Convert to Metric' : dominantSystem === 'metric' ? 'Convert to US' : null;
  const convertingIngredient = convertingIndex !== null ? recipe.ingredients[convertingIndex] : null;

  const handleConvertSelect = (targetUnit: string) => {
    if (convertingIndex === null || !convertingIngredient) return;
    const converted = convertQuantity(
      convertingIngredient.quantity,
      convertingIngredient.measurement,
      targetUnit,
      convertingIngredient.name
    );
    if (converted === null) return;
    onConvertIngredient(convertingIndex, converted, targetUnit);
    setConvertingIndex(null);
  };

  return (
    <>
      <div className={styles.headerRow}>
        <div className={styles.headerBack}>
          <BackButton fallbackHref="/savedRecipes" />
        </div>
        <div className={styles.headerCenter}>
          <h1 className={styles.title}>{recipe.name}</h1>
          <RecipeMeta cookTime={recipe.cookTime} stars={stars} onRate={saveStars} canRate={canRate} />
        </div>
        <div className={styles.headerActions}>
          <button type="button" className={styles.editButton} onClick={onEdit}>Edit</button>
          <button type="button" className={styles.deleteButton} onClick={onDelete}>Delete</button>
        </div>
      </div>

      <div className={styles.recipeContent}>
        <div className={styles.recipeImageAndIngredients}>
          <div className={styles.imageCard}>
            {recipe.imageUrl ? (
              <Image src={recipe.imageUrl} alt={recipe.name} width={550} height={380} unoptimized />
            ) : (
              <div className={styles.placeholderImage}>No image</div>
            )}
          </div>
          <div className={styles.ingredientsCard}>
            <div className={styles.servingsRow}>
              <h2 className={styles.servingsLabel}>Number of servings</h2>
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
            <div className={styles.cardDivider} />
            <div className={styles.ingredientsHeaderRow}>
              <h2 className={styles.sectionTitle}>Ingredients</h2>
              <div className={styles.ingredientsHeaderActions}>
                {convertToggleLabel && (
                  <button type="button" className={styles.convertToggleButton} onClick={onConvertAll}>
                    {convertToggleLabel}
                  </button>
                )}
                <AddToGroceryListButton
                  ingredients={groceryIngredients}
                  baseServings={recipe.servings || 2}
                  currentServings={currentServings}
                />
              </div>
            </div>
            {groupIngredientsBySections(recipe.ingredients || [], recipe.ingredientSections).map((section, sectionIndex) => (
              <div key={`${section.title}-${sectionIndex}`} className={section.title ? styles.sectionedGroup : undefined}>
                {section.title && <h3 className={styles.sectionHeaderLabel}>{section.title}</h3>}
                <ul className={`${styles.ingredientsList} ${section.title ? styles.indentedList : ''}`}>
                  {section.items.map(({ ingredient, index }) => {
                    const adjustedQuantity = getAdjustedQuantity(ingredient.quantity, ingredient.measurement);
                    const isConvertible = getUnitType(ingredient.measurement) !== 'count';
                    const checked = isChecked(index);

                    return (
                      <li key={`${ingredient.name}-${index}`} className={styles.ingredientRow}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          aria-label={`Mark ${ingredient.name} as done`}
                          className={`${styles.ingredientCheck} ${checked ? styles.checked : ''}`}
                          onClick={() => toggle(index)}
                        />
                        <span className={styles.ingredientAmount}>
                          {isConvertible ? (
                            <Tooltip title="Click to convert" arrow>
                              <button
                                type="button"
                                className={styles.ingredientQuantity}
                                onClick={() => setConvertingIndex(index)}
                              >
                                {formatQuantityAsFraction(adjustedQuantity, ingredient.measurement)}
                              </button>
                            </Tooltip>
                          ) : (
                            formatQuantityAsFraction(adjustedQuantity, ingredient.measurement)
                          )}{' '}
                          {ingredient.measurement}
                        </span>
                        <span className={`${styles.ingredientName} ${checked ? styles.checked : ''}`}>
                          {ingredient.name}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.stepsCard}>
          <h2 className={styles.sectionTitle}>Steps</h2>
          {groupSteps(normalizeSteps(recipe.steps)).map((section, sectionIndex) => (
            <div key={`${section.title}-${sectionIndex}`} className={section.title ? styles.sectionedGroup : undefined}>
              {section.title && <h3 className={styles.sectionHeaderLabel}>{section.title}</h3>}
              <ol className={`${styles.stepsList} ${section.title ? styles.indentedList : ''}`}>
                {section.steps.map((step, index) => (
                  <li key={`${step.text}-${index}`} className={styles.stepRow}>
                    <span className={styles.stepBadge}>{index + 1}</span>
                    <div className={styles.stepBody}>
                      {step.text}
                      {step.imageUrl && (
                        <div className={styles.stepImage}>
                          <Image src={step.imageUrl} alt="" width={220} height={160} unoptimized />
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>

        <RecipeNotes recipeId={String(recipe.recipeId || recipe.id)} isMyRecipe />
      </div>

      {convertingIngredient && (
        <ConvertUnitModal
          open={convertingIndex !== null}
          ingredientName={convertingIngredient.name}
          quantity={convertingIngredient.quantity}
          unit={convertingIngredient.measurement}
          onClose={() => setConvertingIndex(null)}
          onConvert={handleConvertSelect}
        />
      )}
    </>
  );
}