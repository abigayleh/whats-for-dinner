"use client";

import Image from 'next/image';
import Link from 'next/link';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {useFieldArray, useForm} from 'react-hook-form'
import { useAuth } from '../AuthContext';
import type { RecipeFormData } from './types';
import styles from './styles.module.scss';

export default function RecipePage() {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();
  const { user, addMyRecipe } = useAuth();
  
  const {register, handleSubmit, control, watch, setValue} = useForm<RecipeFormData>({
    defaultValues: {
      title: "",
      image: null,
      ingredients: [],
      steps: [],
      ingredientName: "",
      ingredientQuantity: "",
      ingredientUnit: "cups",
      stepInput: ""
    }
  })

  const { fields: ingredientFields, append: appendIngredient, remove: removeIngredient } = useFieldArray({
    control,
    name: "ingredients",
  });
  const { fields: stepFields, append: appendStep, remove: removeStep } = useFieldArray({
    control,
    name: "steps",
  });
  const ingredientName = watch("ingredientName");
  const ingredientQuantity = watch("ingredientQuantity");
  const ingredientUnit = watch("ingredientUnit");
  const stepInput = watch("stepInput");
  const imageFiles = watch("image");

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

  const onSubmit = async (data: RecipeFormData) => {
    setIsSaving(true);
    try {
      await addMyRecipe({
        name: data.title,
        imageUrl: imagePreview || "",
        ingredients: data.ingredients.map((ingredient) => ({
          name: ingredient.name,
          quantity: ingredient.quantity,
          measurement: ingredient.unit,
        })),
        steps: data.steps.map((step) => step.value),
      });

      if (typeof window !== 'undefined' && user?.uid) {
        sessionStorage.removeItem(`savedRecipesCache:${user.uid}`);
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
            <input type="text" placeholder="Recipe Title" {...register("title")} />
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
               <input type='number' placeholder="Quantity" step="0.01" {...register("ingredientQuantity")} style={{ flex: 1, minWidth: '110px' }} />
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
                   const quantity = parseFloat(ingredientQuantity);
                   if (ingredientName?.trim() && ingredientQuantity && !isNaN(quantity)) {
                     appendIngredient({ name: ingredientName, quantity, unit: ingredientUnit });
                     setValue("ingredientName", "");
                     setValue("ingredientQuantity", "");
                     setValue("ingredientUnit", "cups");
                   } else {
                     alert("Please fill in ingredient name, quantity, and select a unit");
                   }
                 }}
              >
                Add
              </button>
            </div>
            <ul>
              {ingredientFields.map((item, index) => (
                <li key={item.id}>
                   {item.name} - {item.quantity} {item.unit}
                  <button type="button" onClick={() => removeIngredient(index)}>
                    ❌
                  </button>
                </li>
              ))}
            </ul>
            <h2>Instructions:</h2>
            <div className={styles.inputBox}>
              <textarea placeholder="Add step" {...register("stepInput")} />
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
            <ul>
              {stepFields.map((item, index) => (
                <li key={item.id}>
                  {item.value}
                  <button type="button" onClick={() => removeStep(index)}>
                    ❌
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
