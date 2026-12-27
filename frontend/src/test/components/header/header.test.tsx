import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Header from '../../../components/header/header';

const { changeLanguageMock, getLanguageMock } = vi.hoisted(() => ({
  changeLanguageMock: vi.fn().mockResolvedValue(undefined),
  getLanguageMock: vi.fn<() => string>(() => 'pl'),
}));

vi.mock('@tolgee/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tolgee/react')>();
  return {
    ...actual,
    useTolgee: () => ({
      getLanguage: getLanguageMock,
      changeLanguage: changeLanguageMock,
    }),
    useTranslate: () => ({
      t: (_key: string, defaultValue?: string): string => defaultValue ?? _key,
    }),
  };
});

vi.mock('../../../translations', () => ({
  default: {
    changeLanguage: changeLanguageMock,
    getLanguage: getLanguageMock,
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  getLanguageMock.mockReturnValue('pl');
});

function renderHeader(props: { reportsCount?: number; onOpenHistory?: () => void } = {}): void {
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Header reportsCount={props.reportsCount} onOpenHistory={props.onOpenHistory} />
    </MemoryRouter>,
  );
}

describe('Header', () => {
  it('renders brand home link, desktop anchor links, and reports count button', async () => {
    const onOpenHistory = vi.fn();
    const user = userEvent.setup();
    renderHeader({ reportsCount: 3, onOpenHistory });

    expect(screen.getByRole('link', { name: /RentgenCV/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Jak to działa' })).toHaveAttribute('href', '/#how-it-works');
    expect(screen.getByRole('link', { name: 'Cennik' })).toHaveAttribute('href', '/#pricing');
    expect(screen.getByRole('link', { name: 'Bezpieczeństwo (Zero-Storage)' })).toHaveAttribute('href', '/#security');

    const reportsButton = screen.getByRole('button', { name: /Moje raporty/i });
    expect(reportsButton).toHaveTextContent('3');

    await user.click(reportsButton);
    expect(onOpenHistory).toHaveBeenCalledTimes(1);
  });

  it('toggles mobile navigation menu, closes when a menu link is clicked, and closes on Escape', async () => {
    const user = userEvent.setup();
    renderHeader();

    const menuButton = screen.getByRole('button', { name: /Otwórz menu nawigacji/i });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('mobile-nav-menu')).not.toBeInTheDocument();

    await user.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    const mobileMenu = screen.getByTestId('mobile-nav-menu');
    expect(mobileMenu).toBeInTheDocument();

    const mobilePricingLink = screen.getByRole('link', { name: /Cennik \(0 zł \/ 12 zł\)/i });
    expect(mobilePricingLink).toHaveAttribute('href', '/#pricing');

    await user.click(mobilePricingLink);
    expect(screen.queryByTestId('mobile-nav-menu')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Otwórz menu nawigacji/i }));
    expect(screen.getByTestId('mobile-nav-menu')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByTestId('mobile-nav-menu')).not.toBeInTheDocument();
  });
});
