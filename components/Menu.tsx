"use client"

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../app/AuthContext'
import styles from './styles.module.scss';
 
export default function Menu() {
  const { user, logOut } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  const handleLogout = () => {
    closeMobileMenu();
    logOut();
  };

  return (
    <div className={styles.menuRoot}>
      <header className={styles.menuBar}>
        <div className={styles.brandBlock}>
          <span className={styles.brandTitle}>What&apos;s for dinner?</span>
          <span className={styles.brandSubtitle}>The family meal planner</span>
        </div>
        <button
          type="button"
          className={styles.mobileMenuButton}
          aria-label="Open navigation menu"
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen(true)}
        >
          <span className={styles.mobileMenuIcon} aria-hidden="true">☰</span>
        </button>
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

      {mobileMenuOpen && <div className={styles.mobileMenuBackdrop} onClick={closeMobileMenu} />}

      <aside className={`${styles.mobileDrawer} ${mobileMenuOpen ? styles.mobileDrawerOpen : ''}`} aria-hidden={!mobileMenuOpen}>
        <div className={styles.mobileDrawerHeader}>
          <div className={styles.mobileDrawerBrand}>
            <span className={styles.mobileDrawerTitle}>What&apos;s for dinner?</span>
            <span className={styles.mobileDrawerSubtitle}>The family meal planner</span>
          </div>
          <button type="button" className={styles.mobileCloseButton} onClick={closeMobileMenu} aria-label="Close navigation menu">
            ×
          </button>
        </div>

        <nav className={styles.mobileDrawerNav}>
          <Link href="/" className={styles.mobileDrawerLink} onClick={closeMobileMenu}>Browse Recipes</Link>
          {user ? (
            <Link href="/savedRecipes" className={styles.mobileDrawerLink} onClick={closeMobileMenu}>Saved Recipes</Link>
          ) : (
            <span className={styles.mobileDrawerDisabled} aria-disabled="true">Saved Recipes</span>
          )}
          {user ? (
            <Link href="/mealPlanner" className={styles.mobileDrawerLink} onClick={closeMobileMenu}>Meal Planner</Link>
          ) : (
            <span className={styles.mobileDrawerDisabled} aria-disabled="true">Meal Planner</span>
          )}
          {user ? (
            <Link href="/myGroceryLists" className={styles.mobileDrawerLink} onClick={closeMobileMenu}>My Grocery Lists</Link>
          ) : (
            <span className={styles.mobileDrawerDisabled} aria-disabled="true">My Grocery Lists</span>
          )}
          {user ? (
            <Link href="/myFamily" className={styles.mobileDrawerLink} onClick={closeMobileMenu}>My Family</Link>
          ) : (
            <span className={styles.mobileDrawerDisabled} aria-disabled="true">My Family</span>
          )}
          {user ? (
            <button type="button" className={styles.mobileDrawerLinkButton} onClick={handleLogout}>Logout</button>
          ) : (
            <Link href="/login" className={styles.mobileDrawerLink} onClick={closeMobileMenu}>Login</Link>
          )}
        </nav>
      </aside>
    </div>
  );
}
