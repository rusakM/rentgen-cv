import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import Footer from '../../../components/footer/footer';

vi.mock('@tolgee/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tolgee/react')>();
  return {
    ...actual,
    useTranslate: () => ({
      t: (_key: string, defaultValue?: string): string => defaultValue ?? _key,
    }),
  };
});

describe('Footer', () => {
  it('renders Zero-Storage notice and links to /terms, /privacy, and contact email', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Footer />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Zero-Storage/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Regulamin' })).toHaveAttribute('href', '/terms');
    expect(screen.getByRole('link', { name: 'Polityka prywatności' })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: 'Kontakt' })).toHaveAttribute('href', 'mailto:kontakt@rentgencv.pl');
  });
});
