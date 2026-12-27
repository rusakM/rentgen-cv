import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TolgeeProvider } from '@tolgee/react';
import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { LocalReportsProvider } from './context/local-reports-context';
import { UiProvider } from './context/ui-context';
import './index.css';
import tolgeeConfig from './translations';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root mount element #root not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <TolgeeProvider tolgee={tolgeeConfig} fallback={<div />}>
          <LocalReportsProvider>
            <UiProvider>
              <Suspense fallback={<div />}>
                <App />
              </Suspense>
            </UiProvider>
          </LocalReportsProvider>
        </TolgeeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
