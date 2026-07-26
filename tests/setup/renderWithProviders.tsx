import React from 'react';
import { render, renderHook, type RenderOptions } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '@/app/ToastContext';

// A QueryClient tuned for tests: no retries (a rejected mutation surfaces at once)
// and infinite staleTime (seeded cache data is never refetched, so hooks read the
// state the test primed rather than firing a real query).
export function makeTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
}

type Seed = Array<[readonly unknown[], unknown]>;

function seedClient(client: QueryClient, seed?: Seed) {
  for (const [key, data] of seed ?? []) client.setQueryData(key, data);
}

function Providers({ client, children }: { client: QueryClient; children: React.ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}

type Options = { client?: QueryClient; seed?: Seed } & Omit<RenderOptions, 'wrapper'>;

export function renderWithProviders(ui: React.ReactElement, options: Options = {}) {
  const client = options.client ?? makeTestQueryClient();
  seedClient(client, options.seed);
  const result = render(ui, {
    ...options,
    wrapper: ({ children }) => <Providers client={client}>{children}</Providers>,
  });
  return { ...result, queryClient: client };
}

export function renderHookWithProviders<Result, Props>(
  hook: (props: Props) => Result,
  options: { client?: QueryClient; seed?: Seed; initialProps?: Props } = {}
) {
  const client = options.client ?? makeTestQueryClient();
  seedClient(client, options.seed);
  const result = renderHook(hook, {
    initialProps: options.initialProps,
    wrapper: ({ children }) => <Providers client={client}>{children}</Providers>,
  });
  return { ...result, queryClient: client };
}
