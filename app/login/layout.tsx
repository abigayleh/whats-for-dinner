import type { Metadata } from 'next';

const description = 'Get back to your saved recipes and meal plans.';

export const metadata: Metadata = {
  title: 'Log in',
  description,
  alternates: { canonical: '/login' },
  openGraph: { title: 'Log in', description, url: '/login' },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
