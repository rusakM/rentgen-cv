import { lazy, Suspense, useEffect, type ReactElement } from 'react';
import { Route, Routes } from 'react-router-dom';
import { constantsUrls } from './helpers/constants';
import { useCurrentLanguage } from './hooks/useCurrentLanguage';

const HomePage = lazy(() => import('./pages/home-page/home-page'));
const ReportPage = lazy(() => import('./pages/report-page/report-page'));
const TermsPage = lazy(() => import('./pages/terms-page/terms-page'));
const PrivacyPage = lazy(() => import('./pages/privacy-page/privacy-page'));
const NotFound = lazy(() => import('./pages/not-found/not-found'));

export default function App(): ReactElement {
  const language = useCurrentLanguage();

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <div lang={language}>
      <main>
        <Suspense fallback={<div />}>
          <Routes>
            <Route path={constantsUrls.Main.home} element={<HomePage />} />
            <Route path={constantsUrls.Main.report} element={<ReportPage />} />
            <Route path={constantsUrls.Main.terms} element={<TermsPage />} />
            <Route path={constantsUrls.Main.privacy} element={<PrivacyPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
}
