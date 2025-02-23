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
      <AppBar position="static" style={{ overflow: "hidden", backgroundColor: "white" }}>
        <Toolbar style={{ color: "black", fontWeight: "bold", position: "relative" }}>
          <div style={{ 
            position: "absolute",
            width: "100%",
            height: "100px",
            top: "0",
            left: "0",
            backgroundImage: "url('/background.jpg')",
            backgroundRepeat: "repeat",
          }}></div>
          <div style={{ width: "100%", zIndex: "10" }}>
            <span style={{ width: "max-content", backgroundColor: "white", borderRadius: "8px", fontSize: "28px", fontWeight: "bold" }}>Fork Yeah!</span>
          </div>
          <Link href="/">
            <Button style={{ backgroundColor: "white", borderRadius: "8px", fontSize: "14px", fontWeight: "bold" }} color="inherit">Home</Button>
          </Link>
          {/* <Link href="/mealPlanner">
            <Button color="inherit">Meal Planner </Button>
          </Link> */}
          {user ? (
          <Link href="/savedRecipes">
            <Button style={{ width: "max-content", backgroundColor: "white", borderRadius: "8px", fontSize: "14px", fontWeight: "bold" }} color="inherit">Saved Recipes </Button>
          </Link>
          ) : (<></>)}
          {user ? (
            <Button style={{ backgroundColor: "white", borderRadius: "8px", fontSize: "14px", fontWeight: "bold" }} color="inherit" onClick={logOut}>Logout</Button>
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
