import type { Metadata } from 'next';

const description = 'Create your account and start planning meals.';

export const metadata: Metadata = {
  title: 'Sign up',
  description,
  alternates: { canonical: '/signup' },
  openGraph: { title: 'Sign up', description, url: '/signup' },
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
