"use client"

import Link from 'next/link';
import React, { useState, useEffect } from 'react';
import Button from '@mui/material/Button';
import RecipeRating from '../components/RecipeRating';
import Menu from '@/components/Menu';
import Filter from '@/components/Filter';
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { Accordion, AccordionSummary, AccordionDetails } from '@mui/material';

const API_KEY = '712175d5f1cb4b39a347074704e6f782';

interface Recipe {
  id: string;
  title: string;
  image: string;
}

export default function Home() {
  const [recipeList, setRecipeList] = useState([])
  const [loading, setLoading] = useState(true)

  // Filters
  const [protein, setProtein] = useState([0, 150])
  const [carbs, setCarbs] = useState([0, 200])
  const [fat, setFat] = useState([0, 80])
  const [sugar, setSugar] = useState([0, 50])
  const [cookingTime, setCookingTime] = useState([0, 180])
  const [price, setPrice] = useState([0, 100])

  const [ingredients, setIngredients] = useState<string[]>([])
  const [cuisines, setCuisines] = useState<string[]>([])
  const [diets, setDiets] = useState<string[]>([])
  const [blacklists, setBlacklists] = useState<string[]>([])
  const [mealTypes, setMealTypes] = useState<string[]>([])

  const updateProtein = (_event: Event, newValue: number | number[]) => {
    if (Array.isArray(newValue)) {
      setProtein(newValue);
    }
  };  
  const updateCarbs = (_event: Event, newValue: number | number[]) => {
    if (Array.isArray(newValue)) {
      setCarbs(newValue);
    }
  };
  const updateFat = (_event: Event, newValue: number | number[]) => {
    if (Array.isArray(newValue)) {
      setFat(newValue);
    }
  };
  const updateSugar = (_event: Event, newValue: number | number[]) => {
    if (Array.isArray(newValue)) {
      setSugar(newValue);
    }
  };
  const updateCookingTime = (_event: Event, newValue: number | number[]) => {
    if (Array.isArray(newValue)) {
      setCookingTime(newValue);
    }
  };
  const updatePrice = (_event: Event, newValue: number | number[]) => {
    if (Array.isArray(newValue)) {
      setPrice(newValue);
    }
  };

  const updateIngredients = (newValue: string[]) => {
    setIngredients(newValue);
  };
  const updateCuisines = (newValue: string[]) => {
    setCuisines(newValue);
  };
  const updateDiets = (newValue: string[]) => {
    setDiets(newValue);
  };
  const updateBlacklist = (newValue: string[]) => {
    setBlacklists(newValue);
  };
  const updateMealTypes = (newValue: string[]) => {
    setMealTypes(newValue);
  };

  const isFilterEmpty = () => {
    if (protein[0] === 0 && protein[1] === 150 &&
      carbs[0] === 0 && carbs[1] === 200 &&
      fat[0] === 0 && fat[1] === 80 &&
      sugar[0] === 0 && sugar[1] === 50 &&
      cookingTime[0] === 0 && cookingTime[1] === 180 &&
      price[0] === 0 && price[1] === 100 &&
      ingredients.length === 0 &&
      cuisines.length === 0 &&
      diets.length === 0 &&
      blacklists.length === 0 &&
      mealTypes.length === 0
    ) { return true }
    return false;
  };

  async function fetchRecipes() {
    try {
      if (isFilterEmpty()) {
        const res = await fetch(`https://api.spoonacular.com/recipes/random?number=20&apiKey=${API_KEY}`);
        const data = await res.json();
        setRecipeList(data.recipes);
        setLoading(false);
      } else {
        const res = await fetch(
          `https://api.spoonacular.com/recipes/complexSearch?number=20&apiKey=${API_KEY}
          &minProtein=${protein[0]}&maxProtein=${protein[1]}
          &minCarbs=${carbs[0]}&maxCarbs=${carbs[1]}
          &minFat=${fat[0]}&maxFat=${fat[1]}
          &minSugar=${sugar[0]}&maxSugar=${sugar[1]}
          &maxCookingTime=${cookingTime[1]}
          &maxPrice=${price[1]}
          ${ingredients.length ? `&includeIngredients=${ingredients.join(",")}` : ""}
          ${cuisines.length ? `&cuisine=${cuisines.join(",")}` : ""}
          ${diets.length ? `&diet=${diets.join(",")}` : ""}
          ${blacklists.length ? `&excludeIngredients=${blacklists.join(",")}` : ""}
          ${mealTypes.length ? `&type=${mealTypes.join(",")}` : ""}`.replace(/\s+/g, "")
        );
        const data = await res.json();
        setRecipeList(data.results);
        setLoading(false);
      }
    } catch (error) {
      console.error('Error fetching recipes:', error);
    }
  }

  useEffect(() => {
    fetchRecipes();
  }, [])

  return (
    <div>
      <Menu />
      <div className="text-primary flex flex-col justify-center items-center">
        <div className="text-primary text-3xl py-4 text-center" style={{ fontWeight: "bold", marginTop: "20px" }}>Find the flavour that defines you! Feast away! 😋</div>
        <Accordion className="w-full" style={{ margin: "28px", backgroundColor: "transparent" }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <div className="flex justify-center items-center w-full text-xl font-bold">Filters</div>
          </AccordionSummary>
          <AccordionDetails className="flex flex-col items-center justify-center">
            <Filter
              protein={protein} updateProtein={updateProtein}
              carbs={carbs} updateCarbs={updateCarbs}
              fat={fat} updateFat={updateFat}
              sugar={sugar} updateSugar={updateSugar}
              cookingTime={cookingTime} updateCookingTime={updateCookingTime}
              price={price} updatePrice={updatePrice}
              ingredients={ingredients} updateIngredients={updateIngredients}
              cuisines={cuisines} updateCuisines={updateCuisines}
              diets={diets} updateDiets={updateDiets}
              blacklists={blacklists} updateBlacklists={updateBlacklist}
              mealTypes={mealTypes} updateMealTypes={updateMealTypes}
            />
            <Button style={{ marginTop: "18px" }} onClick={fetchRecipes} variant="contained" color="success">Apply filters</Button>
          </AccordionDetails>
        </Accordion>
        {loading ? 
          <div className="p-4 flex flex-col justify-center items-center" style={{ height: "calc(100vh - 500px)" }}>
             <img src="loading.gif" alt="Loading..." className="w-96 h-auto" />
             <span className="text-2xl font-bold" >Getting your order ready...</span>
          </div> : (
          <div className="flex flex-wrap justify-evenly items-end p-4">
            {recipeList.map((recipe: Recipe) => (
              <div key={recipe.id} className="p-4 flex flex-col justify-center items-center" style={{ width: "450px" }}>
                <Link href={`/recipe/${recipe.id}`} >
                  <h2 className="text-center font-bold text-wrap">{recipe.title}</h2>
                  <img className="rounded" src={recipe.image} alt={recipe.title} width="450" />
                </Link>
                <RecipeRating recipeId={recipe.id} />
              </div>
            ))}
            <div className="w-full flex justify-center">
              <Button style={{ margin: "18px 0" }} onClick={fetchRecipes} variant="contained" color="success">Get more recipes</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
