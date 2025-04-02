'use client';

import Menu from '@/components/Menu';
import React, { useState, useEffect } from 'react';
import { useAuth } from "../AuthContext"
import { Tooltip, Rating } from '@mui/material';

const API_KEY = '712175d5f1cb4b39a347074704e6f782';

interface Recipe {
  id: string;
  title: string;
  image: string
}

const CreateAccountPage = () => {
  const [recipes, setRecipes] = useState([])
  const [visibleRecipes, setVisibleRecipes] = useState([])
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [hover, setHover] = useState<number>(-1);
  const { user, signUpWithEmail } = useAuth()

  const ratingLabels: { [index: number]: string } = {
    1: "Meh...",
    2: "Had Better",
    3: "Not Bad!",
    4: "Yum!",
    5: "Food Euphoria!",
  };

  const createAccount = async () => {
    try {
      await signUpWithEmail(email, password).then(() => {
      })
    } catch (error) {
      console.error("Error creating account:", error);
    }
  };

  async function fetchRecipes() {
    try {
      const res = await fetch(
        `https://api.spoonacular.com/recipes/random?number=20&apiKey=${API_KEY}`
      );
      const data = await res.json();
      setRecipes(data.recipes);
      console.log(recipes)
      setVisibleRecipes(data.recipes.slice(0, 5))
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
      {user ? (
        <div className="p-4 justify-center text-center">
          <div className="flex flex-col text-lg">
            <div className="font-bold text-xl">Welcome to Fork Yeah!🍴 Your personal recipe maker tailored just for you! 🧑‍🍳</div>
            <div>Here we keep track of every recipe you&rsquo;ve liked, and try to give tailored recipes that we hope you&apos;ll love 🫶</div>
            <div>The more recipes you rate, the better we&apos;ll be able to suggest recipes we think you&apos;ll love!</div>
            <div>Since we&apos;re just getting to know you, let&apos;s try rating a few recipes now! Rate as many as you&apos;d like and then go explore more of the feature waiting for you!</div>
          </div>
          <div className="flex flex-wrap justify-evenly items-end" style={{ margin: "12px" }}>
            {visibleRecipes.map((recipe: Recipe) => (
              <div className="flex flex-col justify-center items-center" style={{ width: "350px" }} key={recipe.id}>
                <h2 className="text-center font-bold text-wrap">{recipe.title}</h2>
                <img className="rounded" src={recipe.image} alt={recipe.title} width="350" />
                <Tooltip className="py-2" title={ratingLabels[hover !== -1 ? hover : rating || 0] || ""} arrow>
                  <Rating
                    value={rating}
                    onChange={(_, newValue) => setRating(newValue)}
                    onChangeActive={(_, newHover) => setHover(newHover)}
                  />
                </Tooltip>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex justify-center">
          <form onSubmit={createAccount}>
            <div style={{ marginBottom: '10px' }}>
              <label htmlFor="email">Email</label>
              <input
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                style={{ width: '100%', padding: '8px', marginTop: '5px' }}
              />
            </div>
            <div style={{ marginBottom: '20px' }}>
              <label htmlFor="password">Password</label>
              <input
                type="password"
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                style={{ width: '100%', padding: '8px', marginTop: '5px' }}
              />
            </div>
            <button
              type="submit"
              style={{
                padding: '10px 20px',
                backgroundColor: '#007bff',
                color: 'white',
                border: 'none',
                cursor: 'pointer',
                width: '100%',
              }}
            >
              Create Account
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default CreateAccountPage;
