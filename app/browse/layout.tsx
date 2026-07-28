import type { Metadata } from 'next';

// Sibling layout, not the page: `export const metadata` is illegal in a "use client" file.
export const metadata: Metadata = {
  title: 'Browse Recipes',
  description: 'Search recipes by name or ingredient, and save the ones you want to cook.',
  alternates: { canonical: '/browse' },
  openGraph: {
    title: 'Browse Recipes',
    description: 'Search recipes by name or ingredient, and save the ones you want to cook.',
    url: '/browse',
  },
};

export default function BrowseLayout({ children }: { children: React.ReactNode }) {
  return children;
}
