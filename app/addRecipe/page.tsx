"use client";

import Image from 'next/image';
import Link from 'next/link';
import React, { useRef, useState, useEffect } from 'react';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useRouter, useSearchParams } from 'next/navigation';
import {useFieldArray, useForm} from 'react-hook-form'
import { useAuth } from '../AuthContext';
import type { RecipeFormData } from './types';
import { parseQuantityInput } from '../utils/parseQuantity';
import StepSymbolsFooter from '../components/recipeForm/StepSymbolsFooter';
import { insertSymbolAtCursor } from '../components/recipeForm/insertSymbolAtCursor';
import styles from './styles.module.scss';

export default function RecipePage() {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const [importError, setImportError] = useState('');
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, addMyRecipe, addRecipeToFolder } = useAuth();
  const folderIdFromQuery = (searchParams.get('folderId') || '').trim();
  
  const {register, handleSubmit, control, watch, setValue} = useForm<RecipeFormData>({
    defaultValues: {
      title: "",
      servings: 2,
      image: null,
      ingredients: [],
      steps: [],
      ingredientName: "",
      ingredientQuantity: "",
      ingredientUnit: "cups",
      stepInput: ""
    }
  })

  const { fields: ingredientFields, append: appendIngredient, remove: removeIngredient, replace: replaceIngredients } = useFieldArray({
    control,
    name: "ingredients",
  });
  const { fields: stepFields, append: appendStep, remove: removeStep, replace: replaceSteps } = useFieldArray({
    control,
    name: "steps",
  });
  const ingredientName = watch("ingredientName");
  const ingredientQuantity = watch("ingredientQuantity");
  const ingredientUnit = watch("ingredientUnit");
  const stepInput = watch("stepInput");
  const imageFiles = watch("image");
  const stepTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const { ref: registerStepRef, ...stepInputRegister } = register("stepInput");

  const insertStepSymbol = (symbol: string) => {
    const { nextValue, nextCursor } = insertSymbolAtCursor(stepTextareaRef.current, stepInput || '', symbol);
    setValue("stepInput", nextValue);

    const textarea = stepTextareaRef.current;
    if (!textarea) return;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(nextCursor, nextCursor);
    });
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
    steps?: string[];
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
      replaceIngredients(
        payload.ingredients
          .map((ingredient) => ({
            name: ingredient.name?.trim() || '',
            quantity: Number(ingredient.quantity) > 0 ? Number(ingredient.quantity) : 1,
            unit: ingredient.unit?.trim() || 'whole',
          }))
          .filter((ingredient) => Boolean(ingredient.name))
      );
    }

    if (Array.isArray(payload.steps) && payload.steps.length > 0) {
      replaceSteps(
        payload.steps
          .map((step) => ({ value: step.trim() }))
          .filter((step) => Boolean(step.value))
      );
    }

    setValue('ingredientName', '');
    setValue('ingredientQuantity', '');
    setValue('ingredientUnit', 'cups');
    setValue('stepInput', '');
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
      const response = await fetch('/api/recipeImport', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmedUrl }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Could not import recipe from link.');
      }

      applyImportedRecipe(payload);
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
        response = await fetch('/api/recipeImport', {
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
    setIsSaving(true);
    try {
      const createdRecipe = await addMyRecipe({
        name: data.title,
        servings: Number.isFinite(data.servings) ? Math.max(1, Math.floor(data.servings)) : 2,
        imageUrl: imagePreview || "",
        ingredients: data.ingredients.map((ingredient) => ({
          name: ingredient.name,
          quantity: ingredient.quantity,
          measurement: ingredient.unit,
        })),
        steps: data.steps.map((step) => step.value),
      });

      if (folderIdFromQuery && createdRecipe?.recipeId) {
        await addRecipeToFolder(folderIdFromQuery, {
          recipeId: String(createdRecipe.recipeId),
          isMyRecipe: true,
        });
      }

      if (typeof window !== 'undefined' && user?.uid) {
        sessionStorage.removeItem(`savedRecipesCache:${user.uid}`);
        if (folderIdFromQuery) {
          sessionStorage.setItem(`savedRecipesAccordion:${user.uid}`, `folder:${folderIdFromQuery}`);
        }
      }

      router.push('/savedRecipes');
    } catch (error) {
      console.error('Failed to save recipe:', error);
      alert('Could not save recipe. Please try again.');
      setIsSaving(false);
    }
  }
 
  return (
    <div>
      <div className={styles.pageContainer}>
        <div className={styles.headerRow}>
          <Link href="/savedRecipes" className={styles.backButton}>Back</Link>
          <h1>Add Recipe</h1>
          <div className={styles.headerSpacer} aria-hidden="true" />
        </div>
        <form className={styles.formContainer} onSubmit={handleSubmit(onSubmit)}>
          <div className={styles.container}>
            <div className={styles.importPanel}>
              <h2>Quick Import</h2>
              <div className={styles.inputBox}>
                <input
                  type="url"
                  placeholder="Paste recipe URL"
                  value={importUrl}
                  onChange={(event) => setImportUrl(event.target.value)}
                />
                <button type="button" onClick={handleImportFromLink} disabled={isImporting}>
                  {isImporting ? 'Importing...' : 'Import from Link'}
                </button>
              </div>
              <div className={styles.importRow}>
                <label htmlFor="recipe-photo-import">Or upload a recipe photo to scan:</label>
                <input
                  id="recipe-photo-import"
                  type="file"
                  accept="image/*"
                  onChange={handleImportFromPhoto}
                  disabled={isImporting}
                />
            </div>
              <p className={styles.importHelper}>Imported data will replace current ingredients and instructions.</p>
              {importStatus ? <p className={styles.importStatus}>{importStatus}</p> : null}
              {importError ? <p className={styles.importError}>{importError}</p> : null}
            </div>
            <input type="text" placeholder="Recipe Title" {...register("title")} />
            <label htmlFor="recipe-servings">Number of servings</label>
            <input
              id="recipe-servings"
              type="number"
              min={1}
              step={1}
              placeholder="Servings"
              {...register('servings', { valueAsNumber: true, min: 1 })}
            />
            <input type="file" accept="image/*" {...register("image")} />
            {imagePreview && (
              <div className={styles.preview}>
                <Image src={imagePreview} alt="Recipe preview" width={300} height={300} unoptimized />
              </div>
            )}
          </div>
          <div className={styles.container}>
            <h2>Ingredients:</h2>
            <div className={styles.inputBox}>
              <input type='text' placeholder="Ingredient name" {...register("ingredientName")} style={{ flex: 1, minWidth: '160px' }} />
              <input type='text' inputMode="decimal" placeholder="Quantity (e.g. 1/4)" {...register("ingredientQuantity")} style={{ flex: 1, minWidth: '110px' }} />
              <select {...register("ingredientUnit")} style={{ flex: 1, minWidth: '120px' }}>
                <option value="cups">cups</option>
                <option value="tablespoons">tablespoons</option>
                <option value="teaspoons">teaspoons</option>
                <option value="grams">grams</option>
                <option value="ml">ml</option>
                <option value="liters">liters</option>
                <option value="oz">oz</option>
                <option value="lbs">lbs</option>
                <option value="whole">whole</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const quantity = parseQuantityInput(ingredientQuantity);
                  if (ingredientName?.trim() && quantity !== null) {
                    appendIngredient({ name: ingredientName, quantity, unit: ingredientUnit });
                    setValue("ingredientName", "");
                    setValue("ingredientQuantity", "");
                    setValue("ingredientUnit", "cups");
                  } else {
                    alert("Please fill in ingredient name and a valid quantity (e.g. 0.25 or 1/4)");
                  }
                }}
              >
                Add
              </button>
            </div>
            <ul className={styles.editableList}>
              {ingredientFields.map((item, index) => (
                <li key={item.id} className={styles.ingredientRow}>
                  <input
                    type="text"
                    placeholder="Ingredient name"
                    defaultValue={item.name}
                    {...register(`ingredients.${index}.name` as const)}
                  />
                  <input
                    type="number"
                    placeholder="Qty"
                    step="0.01"
                    defaultValue={item.quantity}
                    {...register(`ingredients.${index}.quantity` as const, { valueAsNumber: true })}
                  />
                  <select
                    defaultValue={item.unit}
                    {...register(`ingredients.${index}.unit` as const)}
                  >
                    <option value="cups">cups</option>
                    <option value="tablespoons">tablespoons</option>
                    <option value="teaspoons">teaspoons</option>
                    <option value="grams">grams</option>
                    <option value="ml">ml</option>
                    <option value="liters">liters</option>
                    <option value="oz">oz</option>
                    <option value="lbs">lbs</option>
                    <option value="whole">whole</option>
                  </select>
                  <button
                    type="button"
                    className={styles.removeIconButton}
                    onClick={() => removeIngredient(index)}
                    aria-label="Remove ingredient"
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </button>
                </li>
              ))}
            </ul>
            <h2>Instructions:</h2>
            <div className={styles.inputBox}>
              <textarea
                placeholder="Add step"
                {...stepInputRegister}
                ref={(el) => {
                  registerStepRef(el);
                  stepTextareaRef.current = el;
                }}
              />
              <button
                type="button"
                onClick={() => {
                  if (stepInput?.trim()) {
                    appendStep({ value: stepInput });
                    setValue("stepInput", "");
                  }
                }}
              >
                Add
              </button>
            </div>
            <StepSymbolsFooter
              onInsert={insertStepSymbol}
              className={styles.symbolsFooter}
              buttonClassName={styles.symbolButton}
            />
            <ul className={styles.editableList}>
              {stepFields.map((item, index) => (
                <li key={item.id} className={styles.stepRow}>
                  <textarea
                    placeholder="Step"
                    defaultValue={item.value}
                    {...register(`steps.${index}.value` as const)}
                  />
                  <button
                    type="button"
                    className={styles.removeIconButton}
                    onClick={() => removeStep(index)}
                    aria-label="Remove step"
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <button className={styles.saveButton} type="submit" disabled={isSaving}>
            {isSaving ? 'Saving Recipe...' : 'Save Recipe'}
          </button>
        </form>
      </div>
    </div>
  );
}
