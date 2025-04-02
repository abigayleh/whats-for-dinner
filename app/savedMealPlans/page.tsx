"use client"

import React, { useState, useEffect } from "react";
import { List, Link, Accordion, AccordionDetails, AccordionSummary, Checkbox } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import Menu from "@/components/Menu";
import { useAuth } from '../AuthContext'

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

export default function SavedMealPlans() {
    const { getUserMealPlans } = useAuth()  
    const [mealPlans, setMealPlans] = useState([])
    const [loading, setLoading] = useState(true)
  
    useEffect(() => {
      const fetchData = async () => {
        try {
          const data = await getUserMealPlans();
          setMealPlans(data)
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
      <div className="flex justify-center items-center w-full text-xl font-bold pt-4">My Meal Plans 🧑‍🍳</div>
      <List>
      {loading ?          
          <div className="p-4 flex flex-col justify-center items-center">
            <img src="loading.gif" alt="Loading..." className="w-96 h-auto" />
            <span className="text-2xl font-bold absolute bottom-16" >Getting your order ready...</span>
          </div> : (
          <div className="flex flex-wrap justify-evenly items-end p-4">
            {mealPlans.map((mealPlan: MealPlan) => (
            <Accordion className="w-full" key={mealPlan.title} style={{ margin: "28px", borderRadius: "20px" }}>
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <div className="flex justify-center items-center w-full text-xl font-bold">{mealPlan.title}</div>
              </AccordionSummary>
              <AccordionDetails>
                <div className="w-full flex justify-evenly">
                  <div className="flex flex-col justify-center items-center">
                    {mealPlan.mealPlan.map((day: Day, index: number) => (
                      <div key={index} className="flex flex-col items-center">
                        <div className="font-bold underline text-2xl">{day.day}</div>
                        <div className="flex justify-center">
                          {day.meals.map((meal: Meal) => (
                            <div key={meal.id} className="flex flex-col m-3" style={{ width: "275px" }}>
                              <span className="font-bold text-center">{meal.type}:</span>
                              <Link href={`/recipe/${meal.id}`}>
                                <img src={meal.img} width="275" className="rounded" alt={meal.title} />
                                <div className="flex justify-center items-center">
                                  <div className="text-center font-bold text-black no-underline">{meal.title}</div>
                                </div>
                              </Link>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div>
                    <span className="text-center text-2xl font-bold underline">Grocery List</span>
                    <div className="text-base flex flex-col">
                      {mealPlan.groceryList
                        .split("\n")
                        .filter((line: string) => /^\d+\./.test(line))
                        .map((ingredient: string, index: number) => (
                          <div className="flex items-center" key={index}>
                            <Checkbox />
                            {ingredient.replace(/^\d+\.\s*/, "")}
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              </AccordionDetails>
            </Accordion>
            ))}
          </div>
        )}
      </List>
    </div>
  );
}
