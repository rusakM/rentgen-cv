export const LocalesEnum = {
  pl: 'pl',
  en: 'en',
} as const;

export type LocalesEnum = (typeof LocalesEnum)[keyof typeof LocalesEnum];
export type TLocale = LocalesEnum;

export const SUPPORTED_LOCALES: readonly TLocale[] = [LocalesEnum.pl, LocalesEnum.en];
