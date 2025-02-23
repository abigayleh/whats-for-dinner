"use client"
import { useState } from 'react';
import Filter from '@/components/Filter';
import Menu from '@/components/Menu';

export default function MealPlanner() {
  const [days, setDays] = useState(7);
  const [mealType, setMealType] = useState('');
  const [servings, setServings] = useState(1);

    // Filters
    const [protein, setProtein] = useState([0, 150])
    const [carbs, setCarbs] = useState([0, 200])
    const [fat, setFat] = useState([0, 80])
    const [sugar, setSugar] = useState([0, 50])
    const [cookingTime, setCookingTime] = useState([0, 180])
    const [price, setPrice] = useState([0, 100])
  
    const updateProtein = (_event: never, newValue: React.SetStateAction<number[]>) => {
      setProtein(newValue);
    };
    const updateCarbs = (_event: never, newValue: React.SetStateAction<number[]>) => {
      setCarbs(newValue);
    };
    const updateFat = (_event: never, newValue: React.SetStateAction<number[]>) => {
      setFat(newValue);
    };
    const updateSugar = (_event: never, newValue: React.SetStateAction<number[]>) => {
      setSugar(newValue);
    };
    const updateCookingTime = (_event: never, newValue: React.SetStateAction<number[]>) => {
      setCookingTime(newValue);
    };
    const updatePrice = (_event: never, newValue: React.SetStateAction<number[]>) => {
      setPrice(newValue);
    };

  const handleMealTypeClick = (type) => {
    setMealType(type);
  };

  const handleGetRecipes = async () => {
    const data = {
      "user_data": {
        "days": 7,
        "servings_per_meal": 2,
        "meal_types": ["breakfast", "lunch", "dinner"], 
        "nutrition": {
          "min_protein": 30,
          "max_protein": 60,
          "min_carbs": 30,
          "max_carbs": 100,
          "min_fat": 10,
          "max_fat": 40,
          "min_sugar": 5,
          "max_sugar": 20,
          "max_price_per_serving": 15,
          "max_cooking_time": 40
        },
        "dietary_preferences": "vegetarian",
        "ingredients_to_avoid": ["peanuts", "shellfish"],
        "ingredients_to_use": ["avocado", "tomato"],
        "preferred_cuisines": ["Italian", "Mexican"],
        "ratings": [
          {
            "recipe_name": "Avocado Toast",
            "ingredients": ["avocado", "bread", "olive oil", "lemon"],
            "rating": 5
          },
          {
            "recipe_name": "Taco Salad",
            "ingredients": ["lettuce", "tomato", "avocado", "cheese", "taco seasoning"],
            "rating": 4
          }
        ]
      },
      task: "Make a meal plan based on the following data. Generate recipes for the number of days and the listed meal types, with the number of servings for each meal. Recipes should adhere to the stated nutrition minimum and maximum values, any stated dietary preferences and should not include any recipes that use the blacklisted ingredients, but should include some recipes that include the ingredients stated, if any. Also given are a list of recipes rated by this user. Ratings are given 1-5, 1 being bad and 5 being great. Try to find recipes that match the users preferences based on these ratings. Generate these recipes as well as a grocery list that will contain everything needed to make all of these recipes. Recipes should be selected so that everything on the grocery list is used and waste is minimized. Return the data in the following JSON format: 'recipes': [ { 'day': <number>, 'recipes': [ {'mealType': <string>, 'recipeName': <string>, 'ingredients': [<string>] } ] } ], 'groceryList': [<string>]"
    }    

    try {
      const response = await fetch('/api/generateMealPlan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });
      console.log(response)
  
      if (!response.ok) {
        throw new Error('Failed to generate meal plan');
      }
  
      const result = await response.json();
      console.log(result);
      console.log(result.choices[0].message);
  
    } catch (error) {
      console.error("Error sending API request:", error);
    }
  };

  return (
    <div>
      <Menu />
      <div className="max-w-md mx-auto p-6 bg-gray-100 rounded-lg shadow-lg">
        <h1 className="text-2xl font-semibold mb-6">Meal Planner</h1>
        <Filter
          protein={protein} updateProtein={updateProtein}
          carbs={carbs} updateCarbs={updateCarbs}
          fat={fat} updateFat={updateFat}
          sugar={sugar} updateSugar={updateSugar}
          cookingTime={cookingTime} updateCookingTime={updateCookingTime}
          price={price} updatePrice={updatePrice}
        />
        {/* Slider for number of days */}
        <div className="mb-6">
          <label htmlFor="days" className="block text-lg mb-2">
            Number of Days: {days}
          </label>
          <input
            type="range"
            id="days"
            min="1"
            max="7"
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="w-full"
          />
        </div>

        {/* Buttons for meal type selection */}
        <div className="flex justify-around mb-6">
          <button
            onClick={() => handleMealTypeClick('Breakfast')}
            className={`px-4 py-2 text-lg rounded-lg ${mealType === 'Breakfast' ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
          >
            Breakfast
          </button>
          <button
            onClick={() => handleMealTypeClick('Lunch')}
            className={`px-4 py-2 text-lg rounded-lg ${mealType === 'Lunch' ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
          >
            Lunch
          </button>
          <button
            onClick={() => handleMealTypeClick('Dinner')}
            className={`px-4 py-2 text-lg rounded-lg ${mealType === 'Dinner' ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
          >
            Dinner
          </button>
        </div>

        {/* Slider for number of servings */}
        <div className="mb-6">
          <label htmlFor="servings" className="block text-lg mb-2">
            Number of Servings: {servings}
          </label>
          <input
            type="range"
            id="servings"
            min="1"
            max="14"
            value={servings}
            onChange={(e) => setServings(e.target.value)}
            className="w-full"
          />
        </div>

        {/* Button to generate custom recipes */}
        <div>
          <button
            onClick={handleGetRecipes}
            className="w-full px-6 py-3 text-xl font-semibold bg-green-500 text-white rounded-lg hover:bg-green-600"
          >
            Get your custom recipes!
          </button>
        </div>
      </div>
    </div>
  );
}
