"use client"

import React, { useState, useEffect } from "react";
import { Accordion, AccordionSummary, AccordionDetails, List, Link } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import RecipeRating from "../../components/RecipeRating";
import Menu from "@/components/Menu";
import { useAuth } from '../AuthContext'

interface Recipe {
  id: string;
  title: string;
  image: string;
}

interface UserRecipes {
  favorite: boolean;
  wantToTry: boolean;
  recipeId: string;
}

export default function RecipesPage() {
    const { getUserRecipes } = useAuth()  
    const [savedRecipes, setSavedRecipes] = useState([])
    const [wantToTry, setWantToTry] = useState([])
    const [loading, setLoading] = useState(true)
  
    useEffect(() => {
      const fetchData = async () => {
        try {
          const data = await getUserRecipes();
          console.log(data)
          const favoriteRecipeId = data.filter((d: UserRecipes) => d.favorite).map((d: UserRecipes) => d.recipeId)
          const wantToTryRecipeId = data.filter((d: UserRecipes) => d.wantToTry).map((d: UserRecipes) => d.recipeId)

          const API_KEY = '712175d5f1cb4b39a347074704e6f782';
          let url = `https://api.spoonacular.com/recipes/informationBulk?ids=${favoriteRecipeId.join(",")}&apiKey=${API_KEY}`;
          try {
            const response = await fetch(url);
            if (!response.ok) throw new Error("Failed to fetch recipes");
            
            const data = await response.json();
            setSavedRecipes(data)
          } catch (error) {
            console.error("Error fetching recipes:", error);
          }
          url = `https://api.spoonacular.com/recipes/informationBulk?ids=${wantToTryRecipeId.join(",")}&apiKey=${API_KEY}`;
          try {
            const response = await fetch(url);
            if (!response.ok) throw new Error("Failed to fetch recipes");
            
            const data = await response.json();
            setWantToTry(data)
          } catch (error) {
            console.error("Error fetching recipes:", error);
          }
          setLoading(false);
        } catch (error) {
          console.error('Error fetching recipe data:', error);
        }
      };
      fetchData();
    }, [])

  return (
    <div>
      <Menu />      
      <Accordion defaultExpanded style={{ margin: "28px", borderRadius: "20px" }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <div className="flex justify-center items-center w-full text-xl font-bold">My Recipes 🧑‍🍳</div>
        </AccordionSummary>
        <AccordionDetails>
          <List>
          {loading ?          
              <div className="p-4 flex flex-col justify-center items-center">
                <img src="loading.gif" alt="Loading..." className="w-96 h-auto" />
                <span className="text-2xl font-bold absolute bottom-16" >Getting your order ready...</span>
              </div> : (
              <div className="flex flex-wrap justify-evenly items-end p-4">
                {savedRecipes.map((recipe: Recipe) => (
                  <div key={recipe.id} className="p-4 flex flex-col justify-center items-center" style={{ width: "450px" }}>
                    <Link href={`/recipe/${recipe.id}`}>
                      <span style={{ textDecoration: "none !important "}} className="text-black text-center font-bold text-wrap">{recipe.title}</span>
                      <img className="rounded" src={recipe.image} alt={recipe.title} width="450" />
                    </Link>
                    <RecipeRating recipeId={recipe.id} />
                  </div>
                ))}
              </div>
            )}
          </List>
        </AccordionDetails>
      </Accordion>
      
      <Accordion style={{ margin: "28px", borderRadius: "20px" }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <div className="flex justify-center items-center w-full text-xl font-bold">Want to Try 🥘</div>
        </AccordionSummary>
        <AccordionDetails>
          <List>
            {loading ?          
              <div className="p-4 flex flex-col justify-center items-center">
                  <img src="loading.gif" alt="Loading..." className="w-96 h-auto" />
                  <span className="text-2xl font-bold absolute bottom-16" >Getting your order ready...</span>
                </div> : (
              <div className="flex flex-wrap justify-evenly items-end p-4">
                {wantToTry.map((recipe: Recipe) => (
                  <div key={recipe.id} className="p-4 flex flex-col justify-center items-center" style={{ width: "450px" }}>
                    <Link href={`/recipe/${recipe.id}`}>
                      <span style={{ textDecoration: "none !important "}} className="text-black text-center font-bold text-wrap">{recipe.title}</span>
                      <img className="rounded" src={recipe.image} alt={recipe.title} width="450" />
                    </Link>
                    <RecipeRating recipeId={recipe.id} />
                  </div>
                ))}
              </div>
            )}
          </List>
        </AccordionDetails>
      </Accordion>
    </div>
  );
}
