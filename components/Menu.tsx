"use client"

import Link from 'next/link';
import AppBar from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import Button from '@mui/material/Button';
import { useAuth } from '../app/AuthContext'

export default function Menu() {
  const { user, logOut } = useAuth()
  return (
    <div>
      <AppBar position="static" style={{ overflow: "hidden" }}>
        <Toolbar style={{ backgroundColor: "#303030", color: "white", fontWeight: "bold", position: "relative" }}>
          <div style={{ width: "100%", zIndex: "10" }}>
            <span style={{ width: "max-content", borderRadius: "8px", fontSize: "28px", fontWeight: "bold" }}>Fork Yeah!</span>
          </div>
          <Link href="/">
            <Button style={{ borderRadius: "8px", fontSize: "14px", fontWeight: "bold" }} color="inherit">Home</Button>
          </Link>
          {user ? (
          <Link href="/mealPlanner">
            <Button style={{ width: "max-content", borderRadius: "8px", fontSize: "14px", fontWeight: "bold" }} color="inherit">Meal Planner </Button>
          </Link>
          ) : (<></>)}
          {user ? (
          <Link href="/savedMealPlans">
            <Button style={{ width: "max-content", borderRadius: "8px", fontSize: "14px", fontWeight: "bold" }} color="inherit">My Meal Plans </Button>
          </Link>
          ) : (<></>)}
          {user ? (
          <Link href="/savedRecipes">
            <Button style={{ width: "max-content", borderRadius: "8px", fontSize: "14px", fontWeight: "bold" }} color="inherit">My Recipes </Button>
          </Link>
          ) : (<></>)}
          {user ? (
            <Button style={{ borderRadius: "8px", fontSize: "14px", fontWeight: "bold" }} color="inherit" onClick={logOut}>Logout</Button>
          ) : (
            <Link href="/login">
              <Button color="inherit">Login</Button>
            </Link>
          )}
        </Toolbar>
      </AppBar>
    </div>
  );
}
