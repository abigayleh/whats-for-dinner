// userRecipes.rating and Spoonacular's score are both 0–100; the star UI is 0–5.
const RATING_SCALE = 20;

// Unrated is null, never 0: isUserRecipeDataEmpty treats a falsy rating as nothing
// worth storing, so a 0 would be indistinguishable from cleared.
export function starsToRating(stars: number | null | undefined): number | null {
  return typeof stars === 'number' && stars > 0 ? Math.round(stars * RATING_SCALE) : null;
}

export function ratingToStars(rating: number | null | undefined): number | null {
  return typeof rating === 'number' && rating > 0 ? rating / RATING_SCALE : null;
}
