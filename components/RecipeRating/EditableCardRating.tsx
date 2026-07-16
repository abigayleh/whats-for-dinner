'use client';

import { Rating } from '@mui/material';
import { useUserRating } from '../../app/hooks/useUserRating';

interface EditableCardRatingProps {
  recipeId: string;
  isMyRecipe: boolean;
}

// The signed-in user's own rating, editable straight from the card footer. Backed
// by the same userRecipes hook as the detail page (and sharing the query cache
// RecipeSaveActions already fills), so a change here shows up everywhere at once.
// Empty stars when unrated are the affordance to set one.
export default function EditableCardRating({ recipeId, isMyRecipe }: EditableCardRatingProps) {
  const { stars, saveStars, canRate } = useUserRating(recipeId, isMyRecipe);

  return (
    // Keep the click off an enclosing card link/button.
    <span onClick={(event) => event.stopPropagation()}>
      <Rating
        value={stars ?? null}
        precision={0.5}
        readOnly={!canRate}
        onChange={(_event, value) => void saveStars(value)}
      />
    </span>
  );
}
