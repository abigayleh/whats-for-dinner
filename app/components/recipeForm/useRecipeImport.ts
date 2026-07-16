"use client";

import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { hydrateIngredientLines } from '../../hooks/useIngredientLinesEditor';
import type { RecipeFormState } from '../../hooks/useRecipeForm';
import { authedFetch } from '../../utils/authedFetch';

interface ImportedRecipe {
  title?: string;
  servings?: number;
  cookTime?: number;
  imageUrl?: string;
  ingredients?: Array<{ name?: string; quantity?: number; unit?: string }>;
  ingredientSections?: Array<{ title: string; startIndex: number }>;
  steps?: Array<{ text: string; imageUrl?: string; isHeader?: boolean }>;
}

export function useRecipeImport(form: RecipeFormState, onImportedSourceUrl?: (url: string | null) => void) {
  const [importUrl, setImportUrl] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const [importError, setImportError] = useState('');

  const applyImportedRecipe = (payload: ImportedRecipe) => {
    if (payload.title?.trim()) {
      form.setTitle(payload.title.trim());
    }

    if (payload.imageUrl?.trim()) {
      form.setImageUrl(payload.imageUrl.trim());
    }

    if (Number.isFinite(payload.servings)) {
      form.setServings(Math.max(1, Math.floor(Number(payload.servings))));
    }

    if (Number.isFinite(payload.cookTime)) {
      form.setCookTime(String(Math.max(1, Math.round(Number(payload.cookTime)))));
    }

    if (Array.isArray(payload.ingredients) && payload.ingredients.length > 0) {
      const mappedIngredients = payload.ingredients.map((ingredient) => ({
        name: (ingredient.name || '').trim(),
        quantity: Number(ingredient.quantity) > 0 ? Number(ingredient.quantity) : 1,
        measurement: ingredient.unit?.trim() || 'whole',
      }));
      form.ingredientsEditor.resetLines(hydrateIngredientLines(mappedIngredients, payload.ingredientSections));
    }

    if (Array.isArray(payload.steps) && payload.steps.length > 0) {
      form.stepsEditor.resetSteps(payload.steps);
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
      onImportedSourceUrl?.(trimmedUrl);
      setImportStatus('Recipe imported. Review and adjust before saving.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not import recipe from link.';
      setImportError(message);
      setImportStatus('');
    } finally {
      setIsImporting(false);
    }
  };

  const handleImportFromPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    onImportedSourceUrl?.(null);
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

      form.setImageUrl(resizedDataUrl);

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

  return {
    importUrl,
    setImportUrl,
    isImporting,
    importStatus,
    importError,
    handleImportFromLink,
    handleImportFromPhoto,
  };
}
