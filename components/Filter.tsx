"use client"

import React, { useState, useEffect } from 'react';
import { TextField, InputAdornment, Slider } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { useQuery } from '@tanstack/react-query';
import type { FilterProps, SearchResult } from './types';
import styles from './styles.module.scss';

export default function Filter(
  { protein, updateProtein, carbs, updateCarbs, fat, updateFat, sugar, updateSugar, cookingTime, updateCookingTime, price, updatePrice,
    ingredients, updateIngredients, cuisines, updateCuisines, 
    diets, updateDiets, blacklists, updateBlacklists, mealTypes, updateMealTypes }: FilterProps
) {

  const [ingredientSearch, setIngredientSearch] = useState("")
  const [ingredientResults, setIngredientResults] = useState<string[]>([])
  const updateIngredientList = (ingredient: string) => {
    updateIngredients(ingredients.includes(ingredient) ? ingredients.filter((item) => item !== ingredient) : [...ingredients, ingredient]);
    setIngredientSearch("")
  }

  const updateCuisineList = (cuisine: string) => {
    updateCuisines(cuisines.includes(cuisine) ? cuisines.filter((item) => item !== cuisine) : [...cuisines, cuisine]);
  };

  const updateDietList = (diet: string) => {
    updateDiets(diets.includes(diet) ? diets.filter((item) => item !== diet) : [...diets, diet]);
  };

  const [blacklistSearch, setBlacklistSearch] = useState("");
  const [blacklistResults, setBlacklistResults] = useState<string[]>([]);
  const updateBlacklistList = (blacklist: string) => {
    updateBlacklists(blacklists.includes(blacklist) ? blacklists.filter((item) => item !== blacklist) : [...blacklists, blacklist]);
    setBlacklistSearch("");
  };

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
    "Gluten Free", "Ketogenic", "Vegetarian", "Vegan", "Pescatarian", "Paleo"
  ];
  const mealTypesList = [
    "Main Course", "Side Dish", "Dessert", "Appetizer", "Salad", "Bread",
    "Breakfast", "Soup", "Beverage", "Sauce", "Marinade", "Finger Food",
    "Snack", "Drink"
  ];  

  const ingredientQueryText = ingredientSearch.trim();
  const blacklistQueryText = blacklistSearch.trim();

  const ingredientAutocompleteQuery = useQuery({
    queryKey: ['ingredientAutocomplete', { query: ingredientQueryText }],
    enabled: ingredientQueryText.length > 1,
    queryFn: async () => {
      const res = await fetch(
        `https://api.spoonacular.com/food/ingredients/autocomplete?query=${ingredientQueryText}&number=4&apiKey=${process.env.NEXT_PUBLIC_SPOONACULAR_API_KEY}`
      );
      const data = await res.json();
      return Array.isArray(data) ? data.map((d: SearchResult) => d.name) : [];
    },
    staleTime: 5 * 60 * 1000,
  });

  const blacklistAutocompleteQuery = useQuery({
    queryKey: ['ingredientAutocomplete', { query: blacklistQueryText }],
    enabled: blacklistQueryText.length > 1,
    queryFn: async () => {
      const res = await fetch(
        `https://api.spoonacular.com/food/ingredients/autocomplete?query=${blacklistQueryText}&number=4&apiKey=${process.env.NEXT_PUBLIC_SPOONACULAR_API_KEY}`
      );
      const data = await res.json();
      return Array.isArray(data) ? data.map((d: SearchResult) => d.name) : [];
    },
    staleTime: 5 * 60 * 1000,
  });

  const resetAllFilters = () => {
    updateProtein(new Event("reset"), [0, 150]);
    updateCarbs(new Event("reset"), [0, 200]);
    updateFat(new Event("reset"), [0, 80]);
    updateSugar(new Event("reset"), [0, 50]);
    updateCookingTime(new Event("reset"), [0, 180]);
    updatePrice(new Event("reset"), [0, 100]);
    updateIngredients([]);
    updateCuisines([]);
    updateDiets([]);
    updateBlacklists([]);
    updateMealTypes([]);
    setIngredientSearch("");
    setIngredientResults([]);
    setBlacklistSearch("");
    setBlacklistResults([]);
  };

  useEffect(() => {
    if (ingredientQueryText.length < 2) {
      setIngredientResults([]);
      return;
    }
    if (ingredientAutocompleteQuery.data) {
      setIngredientResults(ingredientAutocompleteQuery.data);
    }
  }, [ingredientQueryText, ingredientAutocompleteQuery.data]);

  useEffect(() => {
    if (blacklistQueryText.length < 2) {
      setBlacklistResults([]);
      return;
    }
    if (blacklistAutocompleteQuery.data) {
      setBlacklistResults(blacklistAutocompleteQuery.data);
    }
  }, [blacklistQueryText, blacklistAutocompleteQuery.data]);

  return (
    <div className={styles.filterShell}>
      <div className={styles.filterHeaderRow}>
        <div>
          <h3 className={styles.filterTitle}>Tune Your Filters</h3>
          <p className={styles.filterSubtitle}>Pick categories, include/exclude ingredients, and set nutrition ranges.</p>
        </div>
        <button type="button" className={styles.resetButton} onClick={resetAllFilters}>Reset All</button>
      </div>

      <div className={styles.filterContainer}>
        <div className={styles.borderContainer}>
          <span className={styles.groupTitle}>Cuisine</span>
          <div className={styles.buttonContainer}>
            {cuisineTypes.map((cuisine) => (
              <button
                key={cuisine}
                type="button"
                onClick={() => updateCuisineList(cuisine)}
                className={`${styles.optionChip} ${cuisines.includes(cuisine) ? styles.optionChipActive : ""}`}
              >
                {cuisine}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.borderContainer}>
          <span className={styles.groupTitle}>Diet</span>
          <div className={styles.buttonContainer}>
            {dietTypes.map((diet) => (
              <button
                key={diet}
                type="button"
                onClick={() => updateDietList(diet)}
                className={`${styles.optionChip} ${diets.includes(diet) ? styles.optionChipActive : ""}`}
              >
                {diet}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.borderContainer}>
          <span className={styles.groupTitle}>Meal Type</span>
          <div className={styles.buttonContainer}>
            {mealTypesList.map((meal) => (
              <button
                key={meal}
                type="button"
                onClick={() => updateMealTypeList(meal)}
                className={`${styles.optionChip} ${mealTypes.includes(meal) ? styles.optionChipActive : ""}`}
              >
                {meal}
              </button>
            ))}
          </div>
        </div>
      </div>

        <div className={styles.searchFilterContainer}>
        <div className={styles.borderContainer} data-testid="filter-group" data-group="include-ingredients">
          <span className={styles.groupTitle}>Ingredients To Include</span>
          <TextField
            variant="outlined"
            placeholder="Search ingredients..."
            size="small"
            fullWidth
            value={ingredientSearch}
            onChange={(e) => setIngredientSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }}
          />
          {ingredientResults.length > 0 && ingredientSearch.length > 1 && (
            <div className={styles.searchResultList}>
              {ingredientResults.map((ingredient) => (
                <div
                  key={ingredient}
                  onClick={() => {
                    updateIngredientList(ingredient);
                    setIngredientSearch("");
                  }}
                  data-testid="ingredient-suggestion"
                  className={styles.searchResultItem}
                >
                  {ingredient}
                </div>
              ))}
            </div>
          )}
          <div className={styles.buttonContainer}>
            {ingredients.map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => updateIngredientList(i)}
                className={`${styles.optionChip} ${styles.optionChipActive}`}
              >
                {i} ✕
              </button>
            ))}
          </div>
        </div>
        <div className={styles.borderContainer} data-testid="filter-group" data-group="exclude-ingredients">
          <span className={styles.groupTitle}>Exclude Ingredients</span>
          <TextField
            variant="outlined"
            placeholder="Search ingredients..."
            size="small"
            fullWidth
            value={blacklistSearch}
            onChange={(e) => setBlacklistSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }}
          />
          {blacklistResults.length > 0 && blacklistSearch.length > 1 && (
            <div className={styles.searchResultList}>
              {blacklistResults.map((item) => (
                <div
                  key={item}
                  onClick={() => {
                    updateBlacklistList(item);
                    setBlacklistSearch("");
                  }}
                  data-testid="ingredient-suggestion"
                  className={styles.searchResultItem}
                >
                  {item}
                </div>
              ))}
            </div>
          )}
          <div className={styles.buttonContainer}>
            {blacklists.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => updateBlacklistList(item)}
                className={`${styles.optionChip} ${styles.optionChipDanger}`}
              >
                {item} ✕
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={styles.sliderContainer}>
        <div className={styles.sliderCard}>
          <span className={styles.sliderLabel}>Protein per serving</span>
          <span className={styles.sliderValue}>{protein[0]}g - {protein[1]}g</span>
          <Slider
            sx={{ color: "#303030" }}
            value={protein}
            onChange={updateProtein}
            min={0}
            max={150}
            step={1} />
        </div>
        <div className={styles.sliderCard}>
          <span className={styles.sliderLabel}>Carbs per serving</span>
          <span className={styles.sliderValue}>{carbs[0]}g - {carbs[1]}g</span>
          <Slider
            sx={{ color: "#303030" }}
            value={carbs}
            onChange={updateCarbs}
            min={0}
            max={200}
            step={1} />
        </div>
        <div className={styles.sliderCard}>
          <span className={styles.sliderLabel}>Fat per serving</span>
          <span className={styles.sliderValue}>{fat[0]}g - {fat[1]}g</span>
          <Slider
            sx={{ color: "#303030" }}
            value={fat}
            onChange={updateFat}
            min={0}
            max={80}
            step={1} />
        </div>
        <div className={styles.sliderCard}>
          <span className={styles.sliderLabel}>Sugar per serving</span>
          <span className={styles.sliderValue}>{sugar[0]}g - {sugar[1]}g</span>
          <Slider
            sx={{ color: "#303030" }}
            value={sugar}
            onChange={updateSugar}
            min={0}
            max={50}
            step={1} />
        </div>
        <div className={styles.sliderCard}>
          <span className={styles.sliderLabel}>Cooking time</span>
          <span className={styles.sliderValue}>{cookingTime[0]} - {cookingTime[1]} minutes</span>
          <Slider
            sx={{ color: "#303030" }}
            value={cookingTime}
            onChange={updateCookingTime}
            min={0}
            max={180}
            step={1} />
        </div>
        <div className={styles.sliderCard}>
          <span className={styles.sliderLabel}>Price per serving</span>
          <span className={styles.sliderValue}>${price[0]} - ${price[1]}</span>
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
