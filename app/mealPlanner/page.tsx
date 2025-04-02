"use client"
import { useState, useEffect } from 'react';
import Filter from '@/components/Filter';
import Menu from '@/components/Menu';
import { useAuth } from '../AuthContext'
import { redirect } from "next/navigation";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, TextField, Tooltip, CircularProgress } from '@mui/material';

const API_KEY = '712175d5f1cb4b39a347074704e6f782';

interface MealPlan {
  title: string;
  groceryList: string;
  mealPlan: Day[];
}

interface Day {
  day: string;
  meals: Meal[];
}

interface Meal {
  id: string;
  title: string;
  type: string;
  img: string;
}

interface Recipe {
  extendedIngredients: Ingredient[]
}

interface Ingredient {
  name: string;
  amount: string;
  unit: string;
}

export default function MealPlanner() {
  const { getUserRecipes, addMealPlanToUser } = useAuth()

  const [loading, setLoading] = useState(false)
  const [dataResult, setDataResult] = useState(null)
  
  const [days, setDays] = useState(7);
  const [mealType, setMealType] = useState<string[]>(['Breakfast', 'Lunch', 'Dinner']);
  const [servings, setServings] = useState(1);
  const [userRatings, setUserRatings] = useState([]);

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

  const [saveMealPlanLoading, setSaveMealPlanLoading] = useState(false)
  const [open, setOpen] = useState(false);
  const [mealPlanName, setMealPlanName] = useState("");

  const handleClose = () => {
    setMealPlanName("");
    setOpen(false);
  };
  
  const handleSave = async () => {
    setSaveMealPlanLoading(true)
    const recipeIds: string[] = []
    if (dataResult !== null) {
      dataResult.mealPlan.forEach((day: Day) => {
        day.meals.forEach((meal) => {
          recipeIds.push(meal.id)
        })
      })
    }
    const url = `https://api.spoonacular.com/recipes/informationBulk?ids=${recipeIds.join(",")}&apiKey=${API_KEY}`;
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Failed to fetch recipes");
      
      const recipes = await response.json();
      const allIngredients = recipes.flatMap((recipe: Recipe) =>
        recipe.extendedIngredients.map((ingredient: Ingredient) => ({
          name: ingredient.name,
          amount: ingredient.amount,
          unit: ingredient.unit
        }))
      );

      const data = {
        "user_data": {
          "ingredient_list": allIngredients,
          "servings": servings
        },
        "task": "Generate a grocery list from the provided ingredients array. Follow these strict rules:",
        "rules": [
          "1. Adjust the quantities of the ingredients based on the number of servings provided. Multiply the amount of each ingredient by the number of servings.",
          "2. Return ONLY a numbered list of ingredients in a single string, where each ingredient is numbered and formatted as: '1. {amount} {unit} of {name}' (e.g., '1. 2 avocados').",
          "3. Each ingredient should be listed on a new line.",
          "4. The ingredient's 'amount' should be formatted as a whole number or with two decimal places (rounded to the nearest 0.01).",
          "5. Ensure the 'unit' is included only if applicable. If the ingredient does not have a unit, leave it out of the description.",
          "6. If an ingredient appears multiple times in different quantities (e.g., '1 small onion' + '1 medium onion'), sum the quantities and use common sense to consolidate the ingredient. For example, instead of listing '1 medium onion + 0.5 onion', say '1.5 onions'.",
          "7. Ingredients with multiple distinct units (e.g., 'cups' and 'tbsp') should be listed separately with distinct lines, formatted correctly.",
          "8. Use common sense when describing quantities. For instance, if the amount results in fractional ingredients, round to the nearest common measurement (e.g., '4.5 onions' instead of '1 medium + 0.5 onion').",
          "9. Do not omit any ingredients, even if they appear to be duplicates or have no valid unit."
        ],
        "input_example": [
          { "name": "baking soda", "amount": 1, "unit": "tbsp" },
          { "name": "baking soda", "amount": 1, "unit": "tbsp" },
          { "name": "flour", "amount": 2.5, "unit": "cups" },
          { "name": "olive oil", "amount": 3, "unit": "tbsp" }
        ],
        "output_format": {
          "groceryList": "1. {amount} tablespoons of baking soda\n2. {amount} cups of flour\n3. {amount} tablespoons of olive oil"
        },
        "prompt": "Please generate the grocery list from the provided ingredients array, adjusting each ingredient's quantity based on the number of servings, rounding to two decimal places, and returning ONLY the valid, numbered list in the exact format described above. Use common sense to consolidate ingredient quantities and units."
      }      
      
      try {
        const response = await fetch('/api/generateMealPlan', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(data),
        });  
        if (!response.ok) {
          throw new Error('Failed to generate meal plan');
        }
        const result = await response.json();
        addMealPlanToUser(dataResult, mealPlanName, result.mealPlan)
        setDataResult(null)
        setSaveMealPlanLoading(false)
        redirect("/savedMealPlans")
      } catch (error) {
        console.error("Error sending API request:", error);
      }
    } catch (error) {
      console.error("Error fetching recipes:", error);
    }
  };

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

  const handleMealTypeClick = (type: string) => {
    setMealType((prevMealTypes) =>
      prevMealTypes.includes(type)
        ? prevMealTypes.filter((meal) => meal !== type)
        : [...prevMealTypes, type]
    );
  };

  async function fetchRecipes() {
    try {
      const res = await fetch(
        `https://api.spoonacular.com/recipes/complexSearch?number=100&apiKey=${API_KEY}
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
      return data.results.map(({ id, image, title }) => ({ id, image, title }));
    } catch (error) {
      console.error('Error fetching recipes:', error);
    }
  }

  const handleGetRecipes = async () => {
    setLoading(true)
    const recipeList = await fetchRecipes()
    console.log(recipeList)
    const data = {
      "user_data": {
        "recipe_list": recipeList,
        "days": days,
        "servings_per_meal": servings,
        "meal_types": mealType, 
        "ratings": userRatings
      },
      "task": "Generate a **structured JSON meal plan** with unique recipes for each day and each meal type. Follow these strict rules:\n" +
      "1. **Return ONLY valid JSON**—no explanations, summaries, or extra text.\n" +
      "2. Each day's meals **must be completely unique**—no repeated recipes across different days.\n" +
      "3. Use the provided recipe_list to select recipes from.\n" +
      "4. Prioritize recipes that share common ingredients to **minimize waste and maximize grocery efficiency**.\n" +
      "5. Select recipes based on user ratings when possible.\n" +
      "6. Only include meals for the specified **mealTypes array** (e.g., if mealTypes = [\"Breakfast\", \"Dinner\"], only return breakfast and dinner meals for each day).\n" +
      "7. Each meal type must have a different recipe every day.\n" +
      "8. Return the JSON structured like this:\n" +
      "```json\n" +
      "{\n" +
      "  \"mealPlan\": [\n" +
      "    {\n" +
      "      \"day\": \"Day X\",\n" +
      "      \"meals\": [\n" +
      "        { \"title\": \"Recipe Name\", \"img\": \"Image URL\", \"id\": RecipeID, \"type\": \"Breakfast || Lunch || Dinner\" },\n" +
      "        { \"title\": \"Recipe Name\", \"img\": \"Image URL\", \"id\": RecipeID, \"type\": \"Breakfast || Lunch || Dinner\" }\n" +
      "      ]\n" +
      "    }\n" +
      "  ]\n" +
      "}\n" +
      "```\n" +
      "9. Return **ALL recipes for ALL days** in **ONE response**—no summarizing, omitting, or excluding any data.\n" +
      "10. Each recipe should be **entirely new** unless there is an absolute lack of alternative choices.\n" +
      "11. DO NOT RETURN ANY TEXT OR EXPLANATION—only the JSON object."
    };    
    try {
      const response = await fetch('/api/generateMealPlan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });
      setLoading(false)
  
      if (!response.ok) {
        throw new Error('Failed to generate meal plan');
      }
      const result = await response.json();
      console.log(JSON.parse(result.mealPlan))
      setDataResult(JSON.parse(result.mealPlan))
  
    } catch (error) {
      console.error("Error sending API request:", error);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await getUserRecipes();
        const recipeIds = data.filter((d) => d.rating !== null).map((d) => d.recipeId)
        if (data) {
          const API_KEY = '712175d5f1cb4b39a347074704e6f782';
          const url = `https://api.spoonacular.com/recipes/informationBulk?ids=${recipeIds.join(",")}&apiKey=${API_KEY}`;
          try {
            const response = await fetch(url);
            if (!response.ok) throw new Error("Failed to fetch recipes");
            
            const recipes = await response.json();
            const dataMap = recipes.reduce((map, item) => {
                map[item.id] = item;
                return map;
            }, {});
          
            const recipeRatings = data
              .filter(d => dataMap[d.recipeId])
              .map(d => {
                const { rating } = d;
                const { title, instructions, summary } = dataMap[d.recipeId] || {};
                return { rating, title, instructions, summary }
              });
            setUserRatings(recipeRatings)
          } catch (error) {
            console.error("Error fetching recipes:", error);
          }
        }
      } catch (error) {
        console.error('Error fetching recipe data:', error);
      }
    };
    fetchData();
  }, [])

  return (
    <div className="h-full">
      <Menu />
      {loading ? (
        <div className="p-4 flex flex-col justify-center items-center" style={{ height: "calc(100vh - 200px)" }}>
          <img src="loading.gif" alt="Loading..." className="w-96 h-auto" />
          <span className="text-2xl font-bold">Getting your order ready...</span>
        </div>
      ) : (
        <div className="flex flex-col mt-12 w-max justify-center items-center mx-auto p-6 bg-gray-100 rounded-lg shadow-lg">
          {dataResult ? (
            <div className="flex flex-col justify-center items-center">
              {dataResult.mealPlan.map((day, index) => (
                <div key={index} className="flex flex-col items-center">
                  <div className="font-bold underline text-2xl">{day.day}</div>
                  <div className="flex justify-center">
                    {day.meals.map((meal) => (
                      <div key={meal.id} className="flex flex-col m-3" style={{ width: "275px" }}>
                        <span className="font-bold text-center">{meal.type}:</span>
                        <img src={meal.img} width="275" className="rounded" alt={meal.title} />
                        <div className="flex justify-center items-center">
                          <div className="text-center font-bold">{meal.title}</div>
                          <Tooltip title="Click to generate a new recipe!" arrow>
                            <IconButton color="inherit">
                              <svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="grey">
                                <path d="M204-318q-22-38-33-78t-11-82q0-134 93-228t227-94h7l-64-64 56-56 160 160-160 160-56-56 64-64h-7q-100 0-170 70.5T240-478q0 26 6 51t18 49l-60 60ZM481-40 321-200l160-160 56 56-64 64h7q100 0 170-70.5T720-482q0-26-6-51t-18-49l60-60q22 38 33 78t11 82q0 134-93 228t-227 94h-7l64 64-56 56Z" />
                              </svg>
                            </IconButton>
                          </Tooltip>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <Button onClick={() => setOpen(true)} variant="contained" color="success">Save meal plan</Button>
              <Dialog open={open} onClose={handleClose}>
                <DialogTitle>Give this meal plan a name:</DialogTitle>
                <DialogContent>
                  <TextField
                    autoFocus
                    margin="dense"
                    label="Meal plan name"
                    fullWidth
                    variant="outlined"
                    value={mealPlanName}
                    onChange={(e) => setMealPlanName(e.target.value)}
                  />
                </DialogContent>
                <DialogActions>
                  <Button onClick={handleClose} color="error">Cancel</Button>
                  <Button onClick={handleSave} color="success" disabled={!mealPlanName.trim()}>
                    { saveMealPlanLoading ? <CircularProgress size={24} color="inherit" /> : <span>Save Meal Plan</span>}
                  </Button>
                </DialogActions>
              </Dialog>
            </div>
          ) : (
            <div>
              <h1 className="text-2xl font-semibold mb-6 text-center">Meal Planner</h1>
              <div className="px-2">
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
              </div>
              <div className="flex flex-col items-center justify-center mb-6" style={{ marginTop: "26px" }}>
                <span className="font-bold">Number of days:</span>
                <div>
                  <button
                    onClick={() => setDays(1)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${days === 1 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    1
                  </button>
                  <button
                    onClick={() => setDays(2)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${days === 2 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    2
                  </button>
                  <button
                    onClick={() => setDays(3)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${days === 3 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    3
                  </button>
                  <button
                    onClick={() => setDays(4)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${days === 4 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    4
                  </button>
                  <button
                    onClick={() => setDays(5)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${days === 5 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    5
                  </button>
                  <button
                    onClick={() => setDays(6)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${days === 6 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    6
                  </button>
                  <button
                    onClick={() => setDays(7)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${days === 7 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    7
                  </button>
                </div>
              </div>
              <div className="flex flex-col items-center justify-center mb-6">
              <span className="font-bold">Meal types:</span>
              <div>
                <button
                    onClick={() => handleMealTypeClick('Breakfast')}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${mealType.includes('Breakfast') ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    Breakfast
                  </button>
                  <button
                    onClick={() => handleMealTypeClick('Lunch')}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${mealType.includes('Lunch') ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    Lunch
                  </button>
                  <button
                    onClick={() => handleMealTypeClick('Dinner')}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${mealType.includes('Dinner') ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    Dinner
                  </button>
                </div>
              </div>
              <div className="flex flex-col items-center justify-center mb-6" style={{ marginTop: "26px" }}>
                <span className="font-bold">Number of servings:</span>
                <div>
                  <button
                    onClick={() => setServings(1)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${servings === 1 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    1
                  </button>
                  <button
                    onClick={() => setServings(2)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${servings === 2 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    2
                  </button>
                  <button
                    onClick={() => setServings(3)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${servings === 3 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    3
                  </button>
                  <button
                    onClick={() => setServings(4)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${servings === 4 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    4
                  </button>
                  <button
                    onClick={() => setServings(5)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${servings === 5 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    5
                  </button>
                  <button
                    onClick={() => setServings(6)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${servings === 6 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    6
                  </button>
                  <button
                    onClick={() => setServings(7)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${servings === 7 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    7
                  </button>
                  <button
                    onClick={() => setServings(8)}
                    className={`m-2 px-4 py-2 text-lg rounded-lg ${servings === 8 ? 'bg-green-500 text-white' : 'bg-gray-300'}`}
                  >
                    8
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-center">
                <button
                  onClick={handleGetRecipes}
                  className="w-max px-6 py-3 text-xl font-semibold bg-green-500 text-white rounded-lg hover:bg-green-600"
                >
                  Get your custom recipes!
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );  
}
