import type { MetadataRoute } from 'next';
import { siteUrl } from './lib/siteConfig';

// Signed-in surface and one-time token flows — nothing here is useful in an index, and
// /recipe/* is third-party Spoonacular content we don't want to duplicate.
const DISALLOW = [
  '/api/',
  '/acceptInvitation',
  '/addGroceryList',
  '/addRecipe',
  '/createAccount',
  '/demo',
  '/forgotPassword',
  '/mealPlanner',
  '/myFamily',
  '/myGroceryLists',
  '/myRecipe/',
  '/newPassword',
  '/recipe/',
  '/savedRecipes',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: DISALLOW }],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
