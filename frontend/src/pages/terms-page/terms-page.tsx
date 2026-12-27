import { useTranslate } from '@tolgee/react';
import { ArrowLeft } from 'lucide-react';
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { constantsUrls } from '../../helpers/constants';
import PageContainer from '../../page-components/page-container/page-container';
import styles from './terms-page.module.scss';

export default function TermsPage(): ReactElement {
  const { t } = useTranslate();

  return (
    <PageContainer>
      <section className={styles.section}>
        <Link to={constantsUrls.Main.home} className={styles.backLink}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>{t('common.backHome', 'Wróć na stronę główną')}</span>
        </Link>

        <article className={styles.card}>
          <p className={styles.eyebrow}>{t('legal.templateBadge', 'SZABLON PRAWNY · WERSJA ROBOCZA')}</p>
          <h1 className={styles.title}>{t('legal.terms.title', 'Regulamin')}</h1>
          <p className={styles.intro}>
            {t('legal.terms.intro', 'Zasady korzystania z jednorazowej usługi audytu CV pod systemy ATS w serwisie RentgenCV.')}
          </p>

          <p className={styles.notice}>
            {t(
              'legal.templateNotice',
              'To jest wstępny szablon dokumentu prawnego. Docelowe dane operatora serwisu zostaną uzupełnione przed premierą.',
            )}
          </p>

          <div className={styles.list}>
            <section className={styles.block}>
              <h2 className={styles.blockTitle}>{t('legal.terms.section1Title', '1. Zakres usługi')}</h2>
              <p className={styles.blockBody}>
                {t(
                  'legal.terms.section1Body',
                  'RentgenCV świadczy zautomatyzowaną usługę technicznego i merytorycznego audytu plików CV w formacie PDF pod kątem systemów ATS bez konieczności zakładania konta. Darmowy podgląd dostępny jest po każdym poprawnym skanie, a odblokowanie pełnego raportu jest opcjonalne.',
                )}
              </p>
            </section>

            <section className={styles.block}>
              <h2 className={styles.blockTitle}>{t('legal.terms.section2Title', '2. Płatność jednorazowa (12 zł)')}</h2>
              <p className={styles.blockBody}>
                {t(
                  'legal.terms.section2Body',
                  'Odblokowanie pełnego raportu wymaga jednorazowej opłaty 12 zł realizowanej przez Stripe Checkout (BLIK lub karta płatnicza). Usługa nie zawiera subskrypcji ani automatycznych odnowień.',
                )}
              </p>
            </section>

            <section className={styles.block}>
              <h2 className={styles.blockTitle}>{t('legal.terms.section3Title', '3. Limity techniczne i zasady korzystania')}</h2>
              <p className={styles.blockBody}>
                {t(
                  'legal.terms.section3Body',
                  'W celu ochrony przed nadużyciami darmowe skany podlegają limitowi 3 udanych analiz PDF na adres IP w ciągu 24 godzin. Odblokowany raport pozwala na maks. 10 pobrań pliku PDF oraz jednorazową wysyłkę na adres e-mail.',
                )}
              </p>
            </section>

            <section className={styles.block}>
              <h2 className={styles.blockTitle}>{t('legal.terms.section4Title', '4. Reklamacje i kontakt')}</h2>
              <p className={styles.blockBody}>
                {t(
                  'legal.terms.section4Body',
                  'Pytania, zgłoszenia techniczne oraz reklamacje dotyczące płatności można kierować bezpośrednio na adres kontakt@rentgencv.pl.',
                )}
              </p>
            </section>
          </div>
        </article>
      </section>
    </PageContainer>
  );
}
