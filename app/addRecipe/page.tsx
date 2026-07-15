"use client";

import Image from 'next/image';
import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form'
import { useAuth } from '../AuthContext';
import type { RecipeFormData } from './types';
import { useStepsEditor } from '../hooks/useStepsEditor';
import { useIngredientLinesEditor, hydrateIngredientLines } from '../hooks/useIngredientLinesEditor';
import StepsEditor from '../../components/StepsEditor/StepsEditor';
import IngredientLinesEditor from '../../components/IngredientLinesEditor/IngredientLinesEditor';
import BackButton from '../../components/BackButton/BackButton';
import styles from './styles.module.scss';
import { authedFetch } from '../utils/authedFetch';

export default function RecipePage() {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const [importError, setImportError] = useState('');
  const router = useRouter();
  const searchParams = useSearchParams();
  const [importedSourceUrl, setImportedSourceUrl] = useState<string | null>(null);
  const { user, addMyRecipe, addRecipeToFolder, updateRecipeNotes } = useAuth();
  const folderIdFromQuery = (searchParams.get('folderId') || '').trim();
  
  const {register, handleSubmit, watch, setValue} = useForm<RecipeFormData>({
    defaultValues: {
      title: "",
      servings: 2,
      image: null,
    }
  })

  const stepsEditor = useStepsEditor();
  const ingredientsEditor = useIngredientLinesEditor();
  const imageFiles = watch("image");
  const servings = watch('servings');

  // Section headers share the editors' line lists but aren't ingredients/steps themselves.
  const ingredientCount = ingredientsEditor.lines.filter((line) => !line.isHeader).length;
  const stepCount = stepsEditor.steps.filter((step) => !step.isHeader).length;

  const adjustServings = (delta: number) => {
    const current = Number.isFinite(servings) ? Number(servings) : 2;
    setValue('servings', Math.max(1, current + delta));
  };

  useEffect(() => {
    if (imageFiles && imageFiles.length > 0) {
      const file = imageFiles[0];
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setImagePreview(null);
    }
  }, [imageFiles]);

  const applyImportedRecipe = (payload: {
    title?: string;
    servings?: number;
    imageUrl?: string;
    ingredients?: Array<{ name?: string; quantity?: number; unit?: string }>;
    ingredientSections?: Array<{ title: string; startIndex: number }>;
    steps?: Array<{ text: string; imageUrl?: string; isHeader?: boolean }>;
  }) => {
    if (payload.title?.trim()) {
      setValue('title', payload.title.trim());
    }

    if (payload.imageUrl?.trim()) {
      setImagePreview(payload.imageUrl.trim());
    }

    if (Number.isFinite(payload.servings)) {
      setValue('servings', Math.max(1, Math.floor(Number(payload.servings))));
    }

    if (Array.isArray(payload.ingredients) && payload.ingredients.length > 0) {
      const mappedIngredients = payload.ingredients.map((ingredient) => ({
        name: (ingredient.name || '').trim(),
        quantity: Number(ingredient.quantity) > 0 ? Number(ingredient.quantity) : 1,
        measurement: ingredient.unit?.trim() || 'whole',
      }));
      ingredientsEditor.resetLines(hydrateIngredientLines(mappedIngredients, payload.ingredientSections));
    }

    if (Array.isArray(payload.steps) && payload.steps.length > 0) {
      stepsEditor.resetSteps(payload.steps);
    }
  };

  const handleImportFromLink = async () => {
    const trimmedUrl = importUrl.trim();
    if (!trimmedUrl) {
      setImportError('Paste a recipe URL first.');
      return;
    }

    setIsImporting(true);
    setImportError('');
    setImportStatus('Importing recipe from link...');

    try {
      const response = await authedFetch('/api/recipeImport', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmedUrl }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Could not import recipe from link.');
      }

      applyImportedRecipe(payload);
      setImportedSourceUrl(trimmedUrl);
      setImportStatus('Recipe imported. Review and adjust before saving.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not import recipe from link.';
      setImportError(message);
      setImportStatus('');
    } finally {
      setIsImporting(false);
    }
  };

  const handleImportFromPhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setImportedSourceUrl(null);
    setIsImporting(true);
    setImportError('');
    setImportStatus('Scanning photo for ingredients and instructions...');

    try {
      const dataUrl = await Promise.race([
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve((reader.result as string) || '');
          reader.onerror = () => reject(new Error('Could not read image file.'));
          reader.readAsDataURL(file);
        }),
        new Promise<string>((_resolve, reject) => {
          window.setTimeout(() => reject(new Error('Reading image timed out. Try a smaller file.')), 12000);
        }),
      ]);

      const resizedDataUrl = await Promise.race([
        new Promise<string>((resolve, reject) => {
          const image = new window.Image();
          image.onload = () => {
            const maxDimension = 1100;
            const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(image.width * scale));
            canvas.height = Math.max(1, Math.round(image.height * scale));

            const ctx = canvas.getContext('2d');
            if (!ctx) {
              reject(new Error('Could not process image.'));
              return;
            }

            ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.82));
          };
          image.onerror = () => reject(new Error('Could not process image. Try a PNG or JPG file.'));
          image.src = dataUrl;
        }),
        new Promise<string>((_resolve, reject) => {
          window.setTimeout(() => reject(new Error('Image processing timed out. Try cropping the photo.')), 12000);
        }),
      ]);

      setImagePreview(resizedDataUrl);

      const { createWorker, PSM } = await import('tesseract.js');
      const worker = await createWorker('eng');

      let ocrText = '';
      try {
        await worker.setParameters({
          tessedit_pageseg_mode: PSM.SPARSE_TEXT,
        });

        const ocrResult = await Promise.race([
          worker.recognize(resizedDataUrl),
          new Promise<never>((_resolve, reject) => {
            window.setTimeout(() => reject(new Error('Photo OCR timed out. Try a sharper crop.')), 90000);
          }),
        ]);

        ocrText = String(ocrResult?.data?.text || '').trim();
      } finally {
        void Promise.race([
          worker.terminate(),
          new Promise<void>((resolve) => {
            window.setTimeout(() => resolve(), 2000);
          }),
        ]).catch(() => {
          // Ignore cleanup errors.
        });
      }

      if (!ocrText) {
        throw new Error('Could not read text from this photo. Try a clearer, closer image.');
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 30000);

      let response: Response;
      try {
        response = await authedFetch('/api/recipeImport', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageDataUrl: resizedDataUrl, ocrText }),
          signal: controller.signal,
        });
      } finally {
        window.clearTimeout(timeoutId);
      }

      const responseText = await response.text();
      let payload: Record<string, unknown> = {};
      try {
        payload = responseText ? JSON.parse(responseText) as Record<string, unknown> : {};
      } catch {
        payload = { error: responseText || 'Could not scan recipe photo.' };
      }

      if (!response.ok) {
        throw new Error(String(payload?.error || 'Could not scan recipe photo.'));
      }

      applyImportedRecipe(payload);

      const hasTitle = typeof payload?.title === 'string' && payload.title.trim().length > 0;
      const hasIngredients = Array.isArray(payload?.ingredients) && payload.ingredients.length > 0;
      const hasSteps = Array.isArray(payload?.steps) && payload.steps.length > 0;

      if (!hasTitle && !hasIngredients && !hasSteps) {
        throw new Error('Photo scanned but no recipe text was detected. Try a clearer, closer image.');
      }

      setImportStatus('Photo scanned. Review and adjust before saving.');
      setImportError('');
    } catch (error) {
      const message =
        error instanceof Error && error.name === 'AbortError'
          ? 'Photo scan timed out. Try a clearer/cropped photo or import by link.'
          : error instanceof Error
            ? error.message
            : 'Could not scan recipe photo.';
      setImportError(message);
      setImportStatus('');
    } finally {
      setIsImporting(false);
      event.target.value = '';
    }
  };

  const onSubmit = async (data: RecipeFormData) => {
    const ingredientsResult = ingredientsEditor.validateAndParse();
    if ('errors' in ingredientsResult) return;

    const stepsResult = stepsEditor.validateSteps();
    if ('errors' in stepsResult) return;

    setIsSaving(true);
    try {
      const createdRecipe = await addMyRecipe({
        name: data.title,
        servings: Number.isFinite(data.servings) ? Math.max(1, Math.floor(data.servings)) : 2,
        imageUrl: imagePreview || "",
        ingredients: ingredientsResult.ingredients,
        ingredientSections: ingredientsResult.sections,
        steps: stepsResult.steps,
      });

      console.log('[onSubmit] A addMyRecipe resolved', createdRecipe);

      if (folderIdFromQuery && createdRecipe?.recipeId) {
        console.log('[onSubmit] B calling addRecipeToFolder', folderIdFromQuery);
        await addRecipeToFolder(folderIdFromQuery, {
          recipeId: String(createdRecipe.recipeId),
          isMyRecipe: true,
        });
        console.log('[onSubmit] C addRecipeToFolder resolved');
      }

      if (importedSourceUrl && createdRecipe?.recipeId) {
        try {
          await updateRecipeNotes(
            String(createdRecipe.recipeId),
            `View original recipe here: ${importedSourceUrl}`,
            { isMyRecipe: true }
          );
        } catch (error) {
          console.error('Failed to save source link to notes:', error);
        }
      }

      if (typeof window !== 'undefined' && user?.uid) {
        sessionStorage.removeItem(`savedRecipesCache:${user.uid}`);
        if (folderIdFromQuery) {
          sessionStorage.setItem(`savedRecipesAccordion:${user.uid}`, `folder:${folderIdFromQuery}`);
        }
      }

      console.log('[onSubmit] D about to router.push');
      router.push('/savedRecipes');
    } catch (error) {
      console.error('Failed to save recipe:', error);
      alert('Could not save recipe. Please try again.');
      setIsSaving(false);
    }
  }
 
  return (
    <div className={styles.pageContainer}>
      <div className={styles.headerBack}>
        <BackButton fallbackHref="/savedRecipes" />
      </div>

      <header className={styles.pageHeader}>
        <p className={styles.eyebrow}>New recipe</p>
        <h1>Add a Recipe</h1>
        <p className={styles.subtitle}>Start from a link, or fill it in yourself. One step at a time.</p>
      </header>

      <form className={styles.formContainer} onSubmit={handleSubmit(onSubmit)}>
        <section className={styles.importPanel}>
          <div className={styles.importTitleRow}>
            <h2>Quick import</h2>
            <span className={styles.optionalBadge}>optional</span>
          </div>
          <p className={styles.importHelper}>
            Paste a recipe URL and we&apos;ll fill in the ingredients and steps for you. This replaces anything
            you&apos;ve already entered.
          </p>
          <div className={styles.importRow}>
            <input
              type="url"
              className={styles.importInput}
              placeholder="https://..."
              value={importUrl}
              onChange={(event) => setImportUrl(event.target.value)}
            />
            <button type="button" className={styles.importButton} onClick={handleImportFromLink} disabled={isImporting}>
              {isImporting ? 'Importing...' : 'Import'}
            </button>
          </div>
          <p className={styles.scanLine}>
            or{' '}
            <label className={styles.scanLink}>
              scan a recipe photo
              <input type="file" accept="image/*" onChange={handleImportFromPhoto} disabled={isImporting} />
            </label>
          </p>
          {importStatus ? <p className={styles.importStatus}>{importStatus}</p> : null}
          {importError ? <p className={styles.importError}>{importError}</p> : null}
        </section>

        <section className={styles.card}>
          <h2>The basics</h2>
          <label className={styles.fieldLabel} htmlFor="recipe-title">Recipe title</label>
          <input id="recipe-title" type="text" placeholder="e.g. Grandma's Sunday roast" {...register('title')} />
          <div className={styles.basicsRow}>
            <div className={styles.basicsField}>
              <span className={styles.fieldLabel}>Servings</span>
              <div className={styles.servingsControl}>
                <button
                  type="button"
                  className={styles.servingsBtn}
                  onClick={() => adjustServings(-1)}
                  aria-label="Decrease servings"
                >
                  −
                </button>
                <span className={styles.servingsValue}>{servings}</span>
                <button
                  type="button"
                  className={styles.servingsBtn}
                  onClick={() => adjustServings(1)}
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
                <input type="file" accept="image/*" {...register('image')} />
              </label>
            </div>
          </div>
          {imagePreview && (
            <div className={styles.preview}>
              <Image src={imagePreview} alt="Recipe preview" width={300} height={300} unoptimized />
            </div>
          )}
        </section>

        <section className={styles.card}>
          <div className={styles.sectionHeaderRow}>
            <h2>Ingredients</h2>
            <div className={styles.sectionHeaderMeta}>
              <span className={styles.countLabel}>{ingredientCount} added</span>
              <button type="button" className={styles.addSectionButton} onClick={ingredientsEditor.addSectionHeader}>
                + Add Section
              </button>
            </div>
          </div>
          <IngredientLinesEditor editor={ingredientsEditor} />
        </section>

        <section className={styles.card}>
          <div className={styles.sectionHeaderRow}>
            <h2>Instructions</h2>
            <div className={styles.sectionHeaderMeta}>
              <span className={styles.countLabel}>{stepCount === 1 ? '1 step' : `${stepCount} steps`}</span>
              <button type="button" className={styles.addSectionButton} onClick={stepsEditor.addSectionHeader}>
                + Add Section
              </button>
            </div>
          </div>
          <StepsEditor editor={stepsEditor} />
        </section>

        <div className={styles.saveRow}>
          <button className={styles.saveButton} type="submit" disabled={isSaving}>
            {isSaving ? 'Saving Recipe...' : 'Save Recipe'}
          </button>
        </div>
      </form>
    </div>
  );
}
