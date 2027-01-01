import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { LocalReportsProvider } from '../../context/local-reports-context';
import { UiProvider } from '../../context/ui-context';

vi.mock('@tolgee/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tolgee/react')>();
  return {
    ...actual,
    useTolgee: () => ({
      getLanguage: () => 'pl',
      changeLanguage: vi.fn(),
    }),
    useTranslate: () => ({
      t: (key: string, defaultValue?: string): string => defaultValue ?? key,
    }),
  };
});

vi.mock('../../hooks/useAnalysisSocket', () => ({
  useAnalysisSocket: () => ({
    socketId: 'sock-test',
    isConnected: true,
    activeReportId: null,
    progressEvent: null,
    completedEvent: null,
    errorEvent: null,
    prepareForSubmission: vi.fn(),
    startTrackingReport: vi.fn(),
    resetTracking: vi.fn(),
  }),
}));

function renderAppAtRoute(initialEntry: string): void {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={[initialEntry]}>
        <LocalReportsProvider>
          <UiProvider>
            <App />
          </UiProvider>
        </LocalReportsProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('App routing', () => {
  it('renders HomePage on root route /', async () => {
    renderAppAtRoute('/');
    expect(await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })).toHaveTextContent('Prześwietl swoje CV');
  });

  it('renders ReportPage on /report/:reportId', async () => {
    renderAppAtRoute('/report/11111111-1111-4111-8111-111111111111');
    expect(await screen.findByText(/11111111-1111-4111-8111-111111111111/, {}, { timeout: 5000 })).toBeInTheDocument();
  });

  it('renders TermsPage on /terms', async () => {
    renderAppAtRoute('/terms');
    expect(await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })).toHaveTextContent('Regulamin');
  });

  it('renders PrivacyPage on /privacy', async () => {
    renderAppAtRoute('/privacy');
    expect(await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })).toHaveTextContent('Polityka prywatności');
  });

  it('renders NotFound page on unknown routes', async () => {
    renderAppAtRoute('/does-not-exist');
    expect(await screen.findByTestId('not-found-page', {}, { timeout: 5000 })).toBeInTheDocument();
  });
});
