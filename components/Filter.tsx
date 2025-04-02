"use client"

import React, { useState, useEffect } from 'react';
import { TextField, InputAdornment, Slider, Tooltip } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";

interface FilterProps {
  protein: number[];
  updateProtein: (_event: Event, newValue: number | number[]) => void
  carbs: number[];
  updateCarbs: (_event: Event, newValue: number | number[]) => void;
  fat: number[];
  updateFat: (_event: Event, newValue: number | number[]) => void;
  sugar: number[];
  updateSugar: (_event: Event, newValue: number | number[]) => void;
  cookingTime: number[];
  updateCookingTime: (_event: Event, newValue: number | number[]) => void;
  price: number[];
  updatePrice: (_event: Event, newValue: number | number[]) => void;
  ingredients: string[];
  updateIngredients: (newValue: string[]) => void;
  cuisines: string[];
  updateCuisines: (newValue: string[]) => void;
  diets: string[];
  updateDiets: (newValue: string[]) => void;
  blacklists: string[];
  updateBlacklists: (newValue: string[]) => void;
  mealTypes: string[];
  updateMealTypes: (newValue: string[]) => void;
}

interface SearchResult {
  name: string;
}

const API_KEY = '712175d5f1cb4b39a347074704e6f782';

export default function Filter(
  { protein, updateProtein, carbs, updateCarbs, fat, updateFat, sugar, updateSugar, cookingTime, updateCookingTime, price, updatePrice,
    ingredients, updateIngredients, cuisines, updateCuisines, 
    diets, updateDiets, blacklists, updateBlacklists, mealTypes, updateMealTypes }: FilterProps
) {

  const [ingredientSearch, setIngredientSearch] = useState("")
  const [ingredientResults, setIngredientResults] = useState([])
  const [displayIngredients, setDisplayIngredients] = useState(false)
  const updateIngredientList = (ingredient: string) => {
    updateIngredients([...ingredients, ingredient])
    updateIngredients(ingredients.includes(ingredient) ? ingredients.filter((item) => item !== ingredient) : [...ingredients, ingredient]);
    setIngredientSearch("")
  }
  
  const [displayCuisines, setDisplayCuisines] = useState(false);
  const updateCuisineList = (cuisine: string) => {
    updateCuisines(cuisines.includes(cuisine) ? cuisines.filter((item) => item !== cuisine) : [...cuisines, cuisine]);
  };
  
  const [displayDiets, setDisplayDiets] = useState(false);
  const updateDietList = (diet: string) => {
    updateDiets(diets.includes(diet) ? diets.filter((item) => item !== diet) : [...diets, diet]);
  };
  
  const [blacklistSearch, setBlacklistSearch] = useState("");
  const [blacklistResults, setBlacklistResults] = useState([]);
  const [displayBlacklist, setDisplayBlacklist] = useState(false);
  const updateBlacklistList = (blacklist: string) => {
    updateBlacklists(blacklists.includes(blacklist) ? blacklists.filter((item) => item !== blacklist) : [...blacklists, blacklist]);
    setBlacklistSearch("");
  };
  
  const [displayMealTypes, setDisplayMealTypes] = useState(false);
  const updateMealTypeList = (mealType: string) => {
    updateMealTypes(mealTypes.includes(mealType) ? mealTypes.filter((item) => item !== mealType) : [...mealTypes, mealType]);
  };

  const cuisineTypes = [
    "African", "American", "British", "Cajun", "Caribbean", "Chinese",
    "Eastern European", "European", "French", "German", "Greek",
    "Indian", "Irish", "Italian", "Japanese", "Jewish", "Korean",
    "Latin American", "Mediterranean", "Mexican", "Middle Eastern",
    "Nordic", "Southern", "Spanish", "Thai", "Vietnamese"
  ];
  const dietTypes = [
    "Gluten Free", "Ketogenic", "Vegetarian", "Lacto-Vegetarian", 
    "Ovo-Vegetarian", "Vegan", "Pescatarian", "Paleo", "Primal", 
    "Low FODMAP", "Whole30"
  ];
  const mealTypesList = [
    "Main Course", "Side Dish", "Dessert", "Appetizer", "Salad", "Bread",
    "Breakfast", "Soup", "Beverage", "Sauce", "Marinade", "Finger Food",
    "Snack", "Drink"
  ];  

  const [cuisineQuery, setCuisineQuery] = useState("");
  const [dietQuery, setDietQuery] = useState("");
  const [mealQuery, setMealQuery] = useState("");

  async function fetchIngredients() {
    try {
      const res = await fetch(
        `https://api.spoonacular.com/food/ingredients/autocomplete?query=${ingredientSearch}&number=4&apiKey=${API_KEY}`
      );
      const data = await res.json();
      setIngredientResults(data.map((d: SearchResult) => d.name))

    } catch (error) {
      console.error('Error fetching ingredients:', error);
    }
  }
  async function fetchBlacklist() {
    try {
      const res = await fetch(
        `https://api.spoonacular.com/food/ingredients/autocomplete?query=${blacklistSearch}&number=4&apiKey=${API_KEY}`
      );
      const data = await res.json();
      setBlacklistResults(data.map((d: SearchResult) => d.name))

    } catch (error) {
      console.error('Error fetching ingredients:', error);
    }
  }

  useEffect(() => {
    if (ingredientSearch.length < 2) {
      setIngredientResults([]);
      return;
    }
    const timeoutId = setTimeout(fetchIngredients, 500);
    return () => clearTimeout(timeoutId);
  }, [ingredientSearch]);

  useEffect(() => {
    if (blacklistSearch.length < 2) {
      setBlacklistResults([]);
      return;
    }
    const timeoutId = setTimeout(fetchBlacklist, 500);
    return () => clearTimeout(timeoutId);
  }, [blacklistSearch]);

  return (
    <div className="flex items-center justify-center px-4">
      <div className="flex flex-wrap justify-evenly" style={{ maxWidth: "750px" }}>
        <div className="relative flex flex-col border border-black rounded m-2" style={{ maxWidth: "240px" }}>
          <TextField
            variant="outlined"
            placeholder="Search by ingredient..."
            size="small"
            value={ingredientSearch}
            onChange={(e) => setIngredientSearch(e.target.value)}
            onFocus={() => setDisplayIngredients(true)}
            onBlur={() => setTimeout(() => setDisplayIngredients(false), 200)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }} />
          <div className="absolute flex flex-col bg-white w-full rounded" style={{ display: displayIngredients ? "" : "none", top: "40px", zIndex: "10" }}>
            {ingredientResults.map((ingredient) => (
              <div key={ingredient} onClick={() => updateIngredientList(ingredient)} className="p-2 hover:bg-black hover:text-white" style={{ cursor: "pointer" }}>
                <span>{ingredient}</span>
              </div>
            ))}
          </div>
          <div className="h-24 p-2 flex flex-wrap overflow-scroll" style={{ maxWidth: "240px" }}>
            {ingredients.map((i) => (
              <Tooltip key={i} title="Click to delete from list" arrow>
                <div onClick={() => updateIngredientList(i)} className="rounded-full border-2 border-transparent hover:border-red-500 w-max h-max p-1 px-2 text-white cursor-pointer m-1 bg-primary">{i}</div>
              </Tooltip>
            ))}
          </div>
        </div>
        <div className="relative flex flex-col border border-black rounded m-2" style={{ maxWidth: "240px" }}>
          <TextField
            variant="outlined"
            placeholder="Select by cuisine..."
            size="small"
            value={cuisineQuery}
            onChange={(e) => setCuisineQuery(e.target.value)}
            onFocus={() => setDisplayCuisines(true)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }} />
          <div className="absolute flex flex-col bg-white rounded overflow-scroll" style={{ display: displayCuisines ? "" : "none", maxHeight: "200px", top: "40px", zIndex: "10" }}>
            {cuisineTypes.filter((c) => c && c.toLowerCase().includes(cuisineQuery.toLowerCase())).map((cuisine) => (
              <div key={cuisine} onClick={() => { updateCuisineList(cuisine); setCuisineQuery(''); setDisplayCuisines(false) }} className="p-2 hover:bg-black hover:text-white" style={{ cursor: "pointer" }}>
                <span>{cuisine}</span>
              </div>
            ))}
          </div>
          <div className="h-24 p-2 flex flex-wrap overflow-scroll" style={{ maxWidth: "260px" }}>
            {cuisines.map((i) => (
              <Tooltip key={i} title="Click to delete from list" arrow>
                <div onClick={() => updateCuisineList(i)} className="rounded-full border-2 border-transparent hover:border-red-500 w-max h-max p-1 px-2 text-white cursor-pointer m-1 bg-primary">{i}</div>
              </Tooltip>
            ))}
          </div>
        </div>
        <div className="relative flex flex-col border border-black rounded m-2" style={{ maxWidth: "240px" }}>
          <TextField
            variant="outlined"
            placeholder="Select by dietary preference..."
            size="small"
            value={dietQuery}
            onChange={(e) => setDietQuery(e.target.value)}
            onFocus={() => setDisplayDiets(true)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }} />
          <div className="absolute flex flex-col bg-white w-full rounded overflow-scroll" style={{ display: displayDiets ? "" : "none",  maxHeight: "200px", top: "40px", zIndex: "10" }}>
            {dietTypes.filter((d) => d && d.toLowerCase().includes(dietQuery.toLowerCase())).map((diet) => (
              <div key={diet} onClick={() => { updateDietList(diet); setDisplayMealTypes(false); setMealQuery('') }} className="p-2 hover:bg-black hover:text-white" style={{ cursor: "pointer" }}>
                <span>{diet}</span>
              </div>
            ))}
          </div>
          <div className="h-24 p-2 flex flex-wrap overflow-scroll" style={{ maxWidth: "260px" }}>
            {diets.map((i) => (
              <Tooltip key={i} title="Click to delete from list" arrow>
                <div onClick={() => updateDietList(i)} className="rounded-full border-2 border-transparent hover:border-red-500 w-max h-max p-1 px-2 text-white cursor-pointer m-1 bg-primary">{i}</div>
              </Tooltip>
            ))}
          </div>
        </div>
        <div className="relative flex flex-col border border-black rounded m-2" style={{ maxWidth: "240px" }}>
          <TextField
            variant="outlined"
            placeholder="Blacklist ingredients..."
            size="small"
            onChange={(e) => setBlacklistSearch(e.target.value)}
            onFocus={() => setDisplayBlacklist(true)}
            onBlur={() => setTimeout(() => setDisplayBlacklist(false), 200)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }} />
          <div className="absolute flex flex-col bg-white w-full rounded" style={{ display: displayBlacklist ? "" : "none", top: "40px", zIndex: "10" }}>
            {blacklistResults.map((blacklist) => (
              <div key={blacklist} onClick={() => updateBlacklistList(blacklist)} className="p-2 hover:bg-black hover:text-white" style={{ cursor: "pointer" }}>
                <span>{blacklist}</span>
              </div>
            ))}
          </div>
          <div className="h-24 p-2 flex flex-wrap overflow-scroll" style={{ maxWidth: "260px" }}>
            {blacklists.map((i) => (
              <Tooltip key={i} title="Click to delete from list" arrow>
                <div onClick={() => updateBlacklistList(i)} className="rounded-full border-2 border-transparent hover:border-red-500 w-max h-max p-1 px-2 text-white cursor-pointer m-1 bg-primary">{i}</div>
              </Tooltip>
            ))}
          </div>
        </div>
        <div className="relative flex flex-col border border-black rounded m-2" style={{ maxWidth: "240px" }}>
          <TextField
            variant="outlined"
            placeholder="Select by meal type..."
            size="small"
            value={mealQuery}
            onChange={(e) => setMealQuery(e.target.value)}
            onFocus={() => setDisplayMealTypes(true)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }} />
          <div className="absolute flex flex-col bg-white w-full rounded overflow-scroll" style={{ display: displayMealTypes ? "" : "none", maxHeight: "200px", top: "40px", zIndex: "10" }}>
            {mealTypesList.filter((m) => m && m.toLowerCase().includes(mealQuery.toLowerCase())).map((mealType) => (
              <div key={mealType} onClick={() => { updateMealTypeList(mealType); setDisplayMealTypes(false); setMealQuery('') }} className="p-2 hover:bg-black hover:text-white" style={{ cursor: "pointer" }}>
                <span>{mealType}</span>
              </div>
            ))}
          </div>
          <div className="h-24 p-2 flex flex-wrap overflow-scroll" style={{ maxWidth: "260px" }}>
            {mealTypes.map((i) => (
              <Tooltip key={i} title="Click to delete from list" arrow>
                <div onClick={() => updateMealTypeList(i)} className="rounded-full border-2 border-transparent hover:border-red-500 w-max h-max p-1 px-2 text-white cursor-pointer m-1 bg-primary">{i}</div>
              </Tooltip>
            ))}
          </div>
        </div>
      </div>
      <div className="w-fit flex justify-evenly flex-wrap text-center" style={{ maxWidth: "600px" }}>
        <div style={{ width: 150, margin: "10px" }}>
        <span>Protein per serving: {protein[0]}g - {protein[1]}g</span>
          <Slider
            sx={{ color: "#303030" }}
            value={protein}
            onChange={updateProtein}
            min={0}
            max={150}
            step={1} />
        </div>
        <div style={{ width: 150, margin: "10px" }}>
          <span>Carbs per serving: {carbs[0]}g - {carbs[1]}g</span>
          <Slider
            sx={{ color: "#303030" }}
            value={carbs}
            onChange={updateCarbs}
            min={0}
            max={200}
            step={1} />
        </div>
        <div className="flex flex-col" style={{ width: 150, margin: "10px" }}>
          <span>Fat per serving: </span>
          <span>{fat[0]}g - {fat[1]}g</span>
          <Slider
            sx={{ color: "#303030" }}
            value={fat}
            onChange={updateFat}
            min={0}
            max={80}
            step={1} />
        </div>
        <div style={{ width: 150, margin: "10px" }}>
          <span>Sugar per serving: {sugar[0]}g - {sugar[1]}g</span>
          <Slider
            sx={{ color: "#303030" }}
            value={sugar}
            onChange={updateSugar}
            min={0}
            max={50}
            step={1} />
        </div>
        <div className="flex flex-col" style={{ width: 150, margin: "10px" }}>
          <span>Cooking time: </span>
          <span>{cookingTime[0]} - {cookingTime[1]} minutes</span>
          <Slider
            sx={{ color: "#303030" }}
            value={cookingTime}
            onChange={updateCookingTime}
            min={0}
            max={180}
            step={1} />
        </div>
        <div className="flex flex-col" style={{ width: 150, margin: "10px" }}>
          <span>Price per serving: </span>
          <span>{price[0]} - {price[1]}$</span>
          <Slider
            sx={{ color: "#303030" }}
            value={price}
            onChange={updatePrice}
            min={0}
            max={100}
            step={1} />
        </div>
      </div>
    </div>
  );
}
