import { TargetMarket } from '@shared/enums';
import type { ApiErrorResponse } from '@shared/types';
import { useTranslate } from '@tolgee/react';
import { Lock } from 'lucide-react';
import { useCallback, useState, type FormEvent, type ReactElement } from 'react';
import { analyzeCv, parseApiError } from '../../api';
import JobDescriptionAccordion from '../../components/job-description-accordion/job-description-accordion';
import PdfDropzone from '../../components/pdf-dropzone/pdf-dropzone';
import TargetMarketSelector from '../../components/target-market-selector/target-market-selector';
import TurnstileWidget from '../../components/turnstile-widget/turnstile-widget';
import { getTranslatedErrorMessage } from '../../helpers/errorMessages';
import { mapUiLanguageToReportLanguage } from '../../helpers/formatters';
import { useAnalysisSocket } from '../../hooks/useAnalysisSocket';
import { useCurrentLanguage } from '../../hooks/useCurrentLanguage';
import HomeInfoSections from '../../page-components/home-info-sections/home-info-sections';
import PageContainer from '../../page-components/page-container/page-container';
import styles from './home-page.module.scss';

function incrementCounter(value: number): number {
  return value + 1;
}

export default function HomePage(): ReactElement {
  const { t } = useTranslate();
  const activeLocale = useCurrentLanguage();
  const { socketId, isConnected, prepareForSubmission, startTrackingReport, resetTracking } = useAnalysisSocket();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [targetMarket, setTargetMarket] = useState<TargetMarket>(TargetMarket.PL_EU);
  const [jobDescription, setJobDescription] = useState<string>('');
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<ApiErrorResponse | null>(null);

  const canSubmit = Boolean(selectedFile && turnstileToken && socketId && isConnected && !isSubmitting);

  const handleFileSelect = useCallback((file: File | null): void => {
    setSelectedFile(file);
    setSubmitError(null);
  }, []);

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>): Promise<void> => {
      event.preventDefault();
      if (!selectedFile || !turnstileToken || !socketId || !isConnected || isSubmitting) {
        return;
      }

      setSubmitError(null);
      setIsSubmitting(true);
      prepareForSubmission();

      try {
        const response = await analyzeCv({
          cvFile: selectedFile,
          targetMarket,
          language: mapUiLanguageToReportLanguage(activeLocale),
          socketId,
          turnstileToken,
          jobDescription: jobDescription.trim() || undefined,
        });
        startTrackingReport(response.reportId);
      } catch (error: unknown) {
        resetTracking();
        setSubmitError(parseApiError(error));
      } finally {
        setIsSubmitting(false);
        setTurnstileToken(null);
        setTurnstileResetKey(incrementCounter);
      }
    },
    [
      selectedFile,
      turnstileToken,
      socketId,
      isConnected,
      isSubmitting,
      targetMarket,
      activeLocale,
      jobDescription,
      prepareForSubmission,
      startTrackingReport,
      resetTracking,
    ],
  );

  return (
    <PageContainer>
      <section className={styles.heroSection}>
        <div className={styles.badge}>
          <span className={styles.badgeDot} aria-hidden="true" />
          <span>{t('home.hero.badge', 'Bez rejestracji • Zero zapisu na serwerze')}</span>
        </div>
        <h1 className={styles.title}>{t('home.hero.title', 'Prześwietl swoje CV, zanim odrzuci je automat ATS.')}</h1>
        <p className={styles.subtitle}>
          {t('home.hero.subtitle', 'Sprawdź czytelność PDF, brakujące słowa kluczowe i konkretne błędy w 10 sekund — bez lania wody.')}
        </p>
      </section>

      <section className={styles.formSection}>
        <form className={styles.scanCard} onSubmit={handleSubmit} noValidate>
          <p className={styles.eyebrow}>{t('home.form.eyebrow', 'KROK 1 · PRZEŚWIETLENIE PLIKU')}</p>

          <PdfDropzone selectedFile={selectedFile} onFileSelect={handleFileSelect} disabled={isSubmitting} />

          <TargetMarketSelector value={targetMarket} onChange={setTargetMarket} disabled={isSubmitting} />

          <JobDescriptionAccordion value={jobDescription} onChange={setJobDescription} disabled={isSubmitting} />

          <TurnstileWidget onTokenChange={setTurnstileToken} resetKey={turnstileResetKey} language={activeLocale} />

          <button type="submit" className={styles.submitButton} disabled={!canSubmit}>
            {isSubmitting
              ? t('home.form.submittingCta', 'Uruchamianie analizy...')
              : t('home.form.submitCta', 'Prześwietl moje CV za darmo →')}
          </button>

          {!isConnected && !isSubmitting && (
            <p className={styles.connectingNote}>{t('home.form.connectingNote', 'Łączenie z kanałem analizy na żywo...')}</p>
          )}

          {submitError && (
            <p className={styles.errorAlert} role="alert">
              {getTranslatedErrorMessage(t, submitError.code, submitError.meta)}
            </p>
          )}

          <p className={styles.microNote}>
            <Lock size={14} className={styles.lockIcon} aria-hidden="true" />
            <span>{t('home.form.microNote', 'Darmowy podgląd zawiera wynik ATS, test czytelności PDF i 2 kluczowe błędy.')}</span>
          </p>
        </form>
      </section>

      <HomeInfoSections />
    </PageContainer>
  );
}
