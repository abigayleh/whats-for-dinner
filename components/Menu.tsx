"use client"

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '../app/AuthContext'
import styles from './styles.module.scss';

const NAV_LINKS = [
  { href: '/', label: 'Browse Recipes' },
  { href: '/savedRecipes', label: 'Saved Recipes' },
  { href: '/mealPlanner', label: 'Meal Planner' },
  { href: '/myGroceryLists', label: 'My Grocery Lists' },
  { href: '/myFamily', label: 'My Family' },
];

export default function Menu() {
  const { user, logOut } = useAuth()
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  const handleLogout = () => {
    closeMobileMenu();
    logOut();
  };

  // Browse Recipes is "/", so it must match exactly or it would light up everywhere.
  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname?.startsWith(href) ?? false;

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
          {NAV_LINKS.map(({ href, label }) =>
            href === '/' || user ? (
              <Link
                key={href}
                href={href}
                className={`${styles.linkButton} ${isActive(href) ? styles.linkButtonActive : ''}`}
                aria-current={isActive(href) ? 'page' : undefined}
              >
                {label}
              </Link>
            ) : (
              <span key={href} className={styles.disabledLinkButton} aria-disabled="true">{label}</span>
            )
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
          {NAV_LINKS.map(({ href, label }) =>
            href === '/' || user ? (
              <Link
                key={href}
                href={href}
                className={`${styles.mobileDrawerLink} ${isActive(href) ? styles.mobileDrawerLinkActive : ''}`}
                aria-current={isActive(href) ? 'page' : undefined}
                onClick={closeMobileMenu}
              >
                {label}
              </Link>
            ) : (
              <span key={href} className={styles.mobileDrawerDisabled} aria-disabled="true">{label}</span>
            )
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
