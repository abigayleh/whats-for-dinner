"use client";

import Image from 'next/image';
import { Rating } from '@mui/material';
import StepsEditor from '../../../components/StepsEditor/StepsEditor';
import IngredientLinesEditor from '../../../components/IngredientLinesEditor/IngredientLinesEditor';
import type { RecipeFormState } from '../../hooks/useRecipeForm';
import RecipeImportPanel from './RecipeImportPanel';
import styles from './styles.module.scss';

interface RecipeFormProps {
  form: RecipeFormState;
  showImport?: boolean;
  onImportedSourceUrl?: (url: string | null) => void;
}

export default function RecipeForm({ form, showImport = false, onImportedSourceUrl }: RecipeFormProps) {
  // Section headers share the editors' line lists but aren't ingredients/steps themselves.
  const ingredientCount = form.ingredientsEditor.lines.filter((line) => !line.isHeader).length;
  const stepCount = form.stepsEditor.steps.filter((step) => !step.isHeader).length;

  return (
    <div className={styles.formBody}>
      {showImport && <RecipeImportPanel form={form} onImportedSourceUrl={onImportedSourceUrl} />}

      <section className={styles.card}>
        <h2>The basics</h2>
        <label className={styles.fieldLabel} htmlFor="recipe-title">Recipe title</label>
        <input
          id="recipe-title"
          type="text"
          placeholder="e.g. Grandma's Sunday roast"
          value={form.title}
          onChange={(event) => form.setTitle(event.target.value)}
        />
        <div className={styles.basicsRow}>
          <div className={styles.basicsField}>
            <span className={styles.fieldLabel}>Servings</span>
            <div className={styles.servingsControl}>
              <button
                type="button"
                className={styles.servingsBtn}
                onClick={() => form.adjustServings(-1)}
                aria-label="Decrease servings"
              >
                −
              </button>
              <span className={styles.servingsValue}>{form.servings}</span>
              <button
                type="button"
                className={styles.servingsBtn}
                onClick={() => form.adjustServings(1)}
                aria-label="Increase servings"
              >
                +
              </button>
            </div>
          </div>
          <div className={styles.basicsPhoto}>
            <span className={styles.fieldLabel}>Cover photo</span>
            <label className={styles.fileDrop}>
              Choose an image...
              <input type="file" accept="image/*" onChange={form.handleImageChange} />
            </label>
          </div>
        </div>
        {form.imageUrl && (
          <div className={styles.preview}>
            <Image src={form.imageUrl} alt="Recipe preview" width={300} height={300} unoptimized />
          </div>
        )}
        <div className={styles.basicsRow}>
          <div className={styles.basicsField}>
            <label className={styles.fieldLabel} htmlFor="recipe-cook-time">Cook time</label>
            <div className={styles.cookTimeControl}>
              <input
                id="recipe-cook-time"
                className={styles.cookTimeInput}
                type="number"
                min="1"
                placeholder="—"
                value={form.cookTime}
                onChange={(event) => form.setCookTime(event.target.value)}
              />
              <span className={styles.cookTimeUnit}>min</span>
            </div>
          </div>
          <div className={styles.basicsField}>
            <span className={styles.fieldLabel}>Rating</span>
            <Rating
              className={`recipeStars ${styles.ratingInput}`}
              value={form.rating}
              precision={0.5}
              onChange={(_event, value) => form.setRating(value)}
            />
          </div>
        </div>
      </section>

      <section className={styles.card}>
        <div className={styles.sectionHeaderRow}>
          <h2>Ingredients</h2>
          <div className={styles.sectionHeaderMeta}>
            <span className={styles.countLabel}>{ingredientCount} added</span>
            <button type="button" className={styles.addSectionButton} onClick={form.ingredientsEditor.addSectionHeader}>
              + Add Section
            </button>
          </div>
        </div>
        <IngredientLinesEditor editor={form.ingredientsEditor} />
      </section>

      <section className={styles.card}>
        <div className={styles.sectionHeaderRow}>
          <h2>Instructions</h2>
          <div className={styles.sectionHeaderMeta}>
            <span className={styles.countLabel}>{stepCount === 1 ? '1 step' : `${stepCount} steps`}</span>
            <button type="button" className={styles.addSectionButton} onClick={form.stepsEditor.addSectionHeader}>
              + Add Section
            </button>
          </div>
        </div>
        <StepsEditor editor={form.stepsEditor} />
      </section>
    </div>
  );
}
