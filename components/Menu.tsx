"use client"

import Link from 'next/link';
import { useAuth } from '../app/AuthContext'
import styles from './styles.module.scss';
 
export default function Menu() {
  const { user, logOut } = useAuth()
  return (
    <div className={styles.menuRoot}>
      <header className={styles.menuBar}>
        <div className={styles.brandBlock}>
          <span className={styles.brandTitle}>What&apos;s for dinner?</span>
          <span className={styles.brandSubtitle}>The family meal planner</span>
        </div>
        <nav className={styles.navLinks}>
          <Link href="/" className={styles.linkButton}>Browse Recipes</Link>
          {user ? (
            <Link href="/savedRecipes" className={styles.linkButton}>Saved Recipes</Link>
          ) : (
            <span className={styles.disabledLinkButton} aria-disabled="true">Saved Recipes</span>
          )}
          {user ? (
            <Link href="/mealPlanner" className={styles.linkButton}>Meal Planner</Link>
          ) : (
            <span className={styles.disabledLinkButton} aria-disabled="true">Meal Planner</span>
          )}
          {user ? (
            <Link href="/myGroceryLists" className={styles.linkButton}>My Grocery Lists</Link>
          ) : (
            <span className={styles.disabledLinkButton} aria-disabled="true">My Grocery Lists</span>
          )}
          {user ? (
            <Link href="/myFamily" className={styles.linkButton}>My Family</Link>
          ) : (
            <span className={styles.disabledLinkButton} aria-disabled="true">My Family</span>
          )}
          {user ? (
            <button className={styles.linkButton} onClick={logOut}>Logout</button>
          ) : (
            <Link href="/login" className={styles.linkButton}>Login</Link>
          )}
        </nav>
      </header>
    </div>
  );
}
