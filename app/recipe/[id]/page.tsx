import React from 'react';
import RecipeRating from '../../../components/RecipeRating';
import { Checkbox } from '@mui/material';
import Menu from '@/components/Menu';

const API_KEY = '712175d5f1cb4b39a347074704e6f782';

async function getRecipe(id: string) {
  const res = await fetch(
    `https://api.spoonacular.com/recipes/${id}/information?apiKey=${API_KEY}`
  );

  if (!res.ok) {
    throw new Error('Failed to fetch recipe');
  }
  return res.json();
}

interface Ingredient {
  id: string;
  original: string;
}

export default async function RecipePage({ params }: { params: { id: string } }) {
  const recipe = await getRecipe(params.id);
 
  return (
    <div>
      <Menu />
      <h1 className="text-xl font-bold text-center py-4">{recipe.title}</h1>
      <div className="flex flex-col justify-center items-center" style={{ marginBottom: "50px" }}>
        <div className="flex items-center">
          <div className="flex flex-col" style={{ marginLeft: "32px", marginTop: "32px" }}>
            <img className="rounded" src={recipe.image} alt={recipe.title} width="550" />
            <RecipeRating recipeId={recipe.id} />
          </div>
          <div className="flex flex-col" style={{ margin: "32px" }}>
            <h2 className="font-bold text-lg">Ingredients:</h2>
            <ul>
              {recipe.extendedIngredients.map((ingredient: Ingredient) => (
                <li key={ingredient.id}>
                  <Checkbox color="primary" />
                  {ingredient.original}
                  {/* <IconButton color="inherit">
                    <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="grey"><path d="M204-318q-22-38-33-78t-11-82q0-134 93-228t227-94h7l-64-64 56-56 160 160-160 160-56-56 64-64h-7q-100 0-170 70.5T240-478q0 26 6 51t18 49l-60 60ZM481-40 321-200l160-160 56 56-64 64h7q100 0 170-70.5T720-482q0-26-6-51t-18-49l60-60q22 38 33 78t11 82q0 134-93 228t-227 94h-7l64 64-56 56Z"/></svg>
                  </IconButton> */}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div style={{ maxWidth: "800px" }}>
          <h2 className="font-bold text-lg">Steps:</h2>
          <ul className="list-disc pl-5">
            {recipe.instructions
              .split(".")
              .filter((sentence: string) => sentence.trim() !== "")
              .map((sentence: string, index: number) => (
                <li key={index}>{sentence.trim()}.</li>
              ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
