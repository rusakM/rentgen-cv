import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LanguageSwitcher from '../../../components/language-switcher/language-switcher';
import { LOCALE_STORAGE_KEY } from '../../../translations/utils';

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
  localStorage.clear();
  document.documentElement.lang = 'pl';
  getLanguageMock.mockReturnValue('pl');
});

describe('LanguageSwitcher', () => {
  it('switches Tolgee language to EN and persists locale in localStorage', async () => {
    const user = userEvent.setup();
    render(<LanguageSwitcher />);

    await user.click(screen.getByRole('button', { name: 'EN' }));

    expect(changeLanguageMock).toHaveBeenCalledWith('en');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('switches Tolgee language back to PL when PL button is clicked', async () => {
    getLanguageMock.mockReturnValue('en');
    const user = userEvent.setup();
    render(<LanguageSwitcher />);

    await user.click(screen.getByRole('button', { name: 'PL' }));

    expect(changeLanguageMock).toHaveBeenCalledWith('pl');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('pl');
    expect(document.documentElement.lang).toBe('pl');
  });
});
