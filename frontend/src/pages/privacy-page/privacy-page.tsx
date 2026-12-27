import { useTranslate } from '@tolgee/react';
import { ArrowLeft } from 'lucide-react';
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { constantsUrls } from '../../helpers/constants';
import PageContainer from '../../page-components/page-container/page-container';
import styles from './privacy-page.module.scss';

export default function PrivacyPage(): ReactElement {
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
          <h1 className={styles.title}>{t('legal.privacy.title', 'Polityka prywatności')}</h1>
          <p className={styles.intro}>
            {t(
              'legal.privacy.intro',
              'RentgenCV działa w architekturze Zero-Storage zaprojektowanej tak, aby maksymalnie ograniczyć przetwarzanie danych osobowych.',
            )}
          </p>

          <p className={styles.notice}>
            {t(
              'legal.templateNotice',
              'To jest wstępny szablon dokumentu prawnego. Docelowe dane operatora serwisu zostaną uzupełnione przed premierą.',
            )}
          </p>

          <div className={styles.list}>
            <section className={styles.block}>
              <h2 className={styles.blockTitle}>{t('legal.privacy.section1Title', '1. Przetwarzanie wyłącznie w pamięci RAM (Zero-Storage)')}</h2>
              <p className={styles.blockBody}>
                {t(
                  'legal.privacy.section1Body',
                  'Przesłane pliki PDF oraz wyekstrahowany tekst CV są przetwarzane wyłącznie w pamięci RAM serwera i natychmiast zwalniane po zakończeniu analizy. Ani plik CV, ani treść raportu nie są zapisywane na dysku ani w bazie danych.',
                )}
              </p>
            </section>

            <section className={styles.block}>
              <h2 className={styles.blockTitle}>{t('legal.privacy.section2Title', '2. Szyfrowana historia w przeglądarce')}</h2>
              <p className={styles.blockBody}>
                {t(
                  'legal.privacy.section2Body',
                  'Maksymalnie 5 ostatnich raportów jest zapisywanych wyłącznie w pamięci localStorage Twojej przeglądarki. Pełny raport jest zaszyfrowany algorytmem AES-256-GCM powiązanym z identyfikatorem raportu. Historię lokalną możesz w każdej chwili usunąć jednym kliknięciem.',
                )}
              </p>
            </section>

            <section className={styles.block}>
              <h2 className={styles.blockTitle}>{t('legal.privacy.section3Title', '3. Zewnętrzni dostawcy i jednorazowa wysyłka e-mail')}</h2>
              <p className={styles.blockBody}>
                {t(
                  'legal.privacy.section3Body',
                  'Treść CV jest analizowana przez Google Gemini API, ochronę anty-bot zapewnia Cloudflare Turnstile, a płatności realizuje Stripe. W przypadku jednorazowej wysyłki raportu PDF na e-mail adres odbiorcy służy wyłącznie do nadania wiadomości przez serwer SMTP i nigdy nie jest zapisywany ani logowany.',
                )}
              </p>
            </section>

            <section className={styles.block}>
              <h2 className={styles.blockTitle}>{t('legal.privacy.section4Title', '4. Prawa użytkownika i kontakt')}</h2>
              <p className={styles.blockBody}>
                {t('legal.privacy.section4Body', 'W sprawach dotyczących prywatności i RODO skontaktuj się z nami pod adresem kontakt@rentgencv.pl.')}
              </p>
            </section>
          </div>
        </article>
      </section>
    </PageContainer>
  );
}
