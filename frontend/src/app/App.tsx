import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { RouterProvider } from 'react-router';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { AuthProvider } from '@/features/auth/AuthContext';
import { createAppQueryClient } from './queryClient';
import { createAppRouter } from './router';

interface AppProps {
  queryClient?: QueryClient;
  router?: ReturnType<typeof createAppRouter>;
}

export function App({ queryClient: providedQueryClient, router: providedRouter }: AppProps) {
  const [queryClient] = useState(() => providedQueryClient ?? createAppQueryClient());
  const [router] = useState(() => providedRouter ?? createAppRouter());

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
