export interface RecipeRatingProps {
  recipeId: string;
  userRating?: number;
  cookTime?: number;
  isMyRecipe?: boolean;
}

export interface UserFolder {
  id?: string;
  name: string;
  recipes: { recipeId: string; isMyRecipe: boolean }[];
  userId: string;
}