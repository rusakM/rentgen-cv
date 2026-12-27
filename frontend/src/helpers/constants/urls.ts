import { Support } from '../../core/env';

export const Main = {
  home: '/',
  report: '/report/:reportId',
  terms: '/terms',
  privacy: '/privacy',
} as const;

export const Anchors = {
  howItWorks: '/#how-it-works',
  pricing: '/#pricing',
  security: '/#security',
} as const;

export const Footer = {
  terms: Main.terms,
  privacy: Main.privacy,
  contact: `mailto:${Support.CONTACT_EMAIL}`,
} as const;

export const constantsUrls = {
  Main,
  Anchors,
  Footer,
} as const;

export function buildReportPath(reportId: string): string {
  return `/report/${reportId}`;
}
