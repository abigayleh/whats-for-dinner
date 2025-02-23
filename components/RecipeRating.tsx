'use client';

import { useState, useEffect } from 'react';
import { IconButton, Rating, Tooltip } from '@mui/material';
import Favorite from '@mui/icons-material/Favorite'
import { useAuth } from '../app/AuthContext'

export default function RecipeRating({ recipeId }: { recipeId: string }) {
  const [rating, setRating] = useState<number | null>(null);
  const [hover, setHover] = useState<number>(-1);

  const [liked, setLiked] = useState(false)
  const [wantToTry, setWantToTry] = useState(false)

  const { user, addRecipeToUser, getUserRecipeById } = useAuth()
  const handleRating = (ratingValue: number) => {
    addRecipeToUser(recipeId, "rating", ratingValue)
    setRating(ratingValue)
  }
  const handleLike = () => {
    addRecipeToUser(recipeId, "favorite")
    setLiked(!liked)
  }
  const handleWantToTry = () => {
    addRecipeToUser(recipeId, "wantToTry")
    setWantToTry(!wantToTry)
  }

  const ratingLabels: { [index: number]: string } = {
    1: "Meh...",
    2: "Had Better",
    3: "Not Bad!",
    4: "Yum!",
    5: "Food Euphoria!",
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await getUserRecipeById(recipeId);
        if (data) {
          setLiked(data.favorite);
          setWantToTry(data.wantToTry);
          setRating(data.rating);
        }
      } catch (error) {
        console.error('Error fetching recipe data:', error);
      }
    };
    fetchData();
  }, [recipeId]);

  return (
    <div>
      {user ? (
        <div className="flex justify-center items-center">
          <Tooltip title={ratingLabels[hover !== -1 ? hover : rating || 0] || ""} arrow>
            <Rating
              value={rating}
              onChange={(_, newValue) => handleRating(newValue!)}
              onChangeActive={(_, newHover) => setHover(newHover)}
            />
          </Tooltip>
          <Tooltip title="Save to my recipes" arrow>
            <IconButton onClick={handleLike} style={{ color: liked ? "red" : "grey" }}>
              <Favorite />
            </IconButton>
          </Tooltip>
          <Tooltip title="Want to try" arrow>
            <IconButton onClick={handleWantToTry}>
              <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill={wantToTry ? "gold" : "grey"}><path d="M177-560q14-36 4.5-64T149-680q-33-40-43.5-75.5T102-840h78q-8 38-2.5 62t28.5 52q38 46 48.5 81.5t.5 84.5h-78Zm160 0q14-36 5-64t-32-56q-33-40-44-75.5t-4-84.5h78q-8 38-2.5 62t28.5 52q38 46 48.5 81.5t.5 84.5h-78Zm160 0q14-36 5-64t-32-56q-33-40-44-75.5t-4-84.5h78q-8 38-2.5 62t28.5 52q38 46 48.5 81.5t.5 84.5h-78ZM200-160q-50 0-85-35t-35-85v-200h561q5-34 27-59.5t54-36.5l185-62 25 76-185 62q-12 4-19.5 14.5T720-462v182q0 50-35 85t-85 35H200Zm0-80h400q17 0 28.5-11.5T640-280v-120H160v120q0 17 11.5 28.5T200-240Zm200-80Z"/></svg>
            </IconButton>
          </Tooltip>
        </div>
      ) : (
        <div>
          <Tooltip title="Login to rate and save recipes!">
            <div className="flex justify-center items-center">
              <Rating
                value={rating}
                disabled={true}
                onChange={(_, newValue) => handleRating(newValue!)}
                onChangeActive={(_, newHover) => setHover(newHover)}
              />
              <IconButton disabled={true} onClick={handleLike} style={{ color: liked ? "red" : "grey" }}>
                <Favorite />
              </IconButton>
              <IconButton disabled={true} onClick={handleWantToTry}>
                <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill={wantToTry ? "gold" : "grey"}><path d="M177-560q14-36 4.5-64T149-680q-33-40-43.5-75.5T102-840h78q-8 38-2.5 62t28.5 52q38 46 48.5 81.5t.5 84.5h-78Zm160 0q14-36 5-64t-32-56q-33-40-44-75.5t-4-84.5h78q-8 38-2.5 62t28.5 52q38 46 48.5 81.5t.5 84.5h-78Zm160 0q14-36 5-64t-32-56q-33-40-44-75.5t-4-84.5h78q-8 38-2.5 62t28.5 52q38 46 48.5 81.5t.5 84.5h-78ZM200-160q-50 0-85-35t-35-85v-200h561q5-34 27-59.5t54-36.5l185-62 25 76-185 62q-12 4-19.5 14.5T720-462v182q0 50-35 85t-85 35H200Zm0-80h400q17 0 28.5-11.5T640-280v-120H160v120q0 17 11.5 28.5T200-240Zm200-80Z"/></svg>
              </IconButton>
            </div>
          </Tooltip>
        </div>
      )}
      </div>
  );
}
