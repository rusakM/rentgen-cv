import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import App from '../../App';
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

function renderAppAtRoute(initialEntry: string): void {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={[initialEntry]}>
        <UiProvider>
          <App />
        </UiProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('App routing', () => {
  it('renders HomePage on root route /', async () => {
    renderAppAtRoute('/');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('RentgenCV');
  });

  it('renders ReportPage on /report/:reportId', async () => {
    renderAppAtRoute('/report/11111111-1111-4111-8111-111111111111');
    expect(await screen.findByText(/11111111-1111-4111-8111-111111111111/)).toBeInTheDocument();
  });

  it('renders TermsPage on /terms', async () => {
    renderAppAtRoute('/terms');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Regulamin');
  });

  it('renders PrivacyPage on /privacy', async () => {
    renderAppAtRoute('/privacy');
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Polityka prywatności');
  });

  it('renders NotFound page on unknown routes', async () => {
    renderAppAtRoute('/does-not-exist');
    expect(await screen.findByTestId('not-found-page')).toBeInTheDocument();
  });
});
