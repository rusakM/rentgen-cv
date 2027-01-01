import { useTranslate } from '@tolgee/react';
import { FileSearch, ShieldCheck, Tags, Target } from 'lucide-react';
import type { ReactElement } from 'react';
import styles from './home-info-sections.module.scss';

export default function HomeInfoSections(): ReactElement {
  const { t } = useTranslate();

  return (
    <div className={styles.wrapper}>
      <section id="how-it-works" className={styles.featuresGrid} aria-label={t('home.sections.howItWorksLabel', 'Jak działa RentgenCV')}>
        <article className={styles.featureCard}>
          <span className={styles.featureIcon} aria-hidden="true">
            <FileSearch size={20} />
          </span>
          <div className={styles.featureBody}>
            <h2 className={styles.featureTitle}>{t('home.sections.feature1Title', 'Test warstwy tekstowej PDF')}</h2>
            <p className={styles.featureDesc}>
              {t('home.sections.feature1Desc', 'Sprawdzamy, czy systemy ATS widzą tekst w Twoim pliku. Wykrywamy puste warstwy z Canvy i grafik.')}
            </p>
          </div>
        </article>

        <article className={styles.featureCard}>
          <span className={styles.featureIcon} aria-hidden="true">
            <Target size={20} />
          </span>
          <div className={styles.featureBody}>
            <h2 className={styles.featureTitle}>{t('home.sections.feature2Title', 'Konkrety zamiast obowiązków')}</h2>
            <p className={styles.featureDesc}>
              {t(
                'home.sections.feature2Desc',
                'Oceniamy obecność liczb, mierzalnych osiągnięć i metody XYZ. Koniec z bezwartościowym laniem wody.',
              )}
            </p>
          </div>
        </article>

        <article className={styles.featureCard}>
          <span className={styles.featureIcon} aria-hidden="true">
            <Tags size={20} />
          </span>
          <div className={styles.featureBody}>
            <h2 className={styles.featureTitle}>{t('home.sections.feature3Title', 'Dopasowanie do ogłoszenia')}</h2>
            <p className={styles.featureDesc}>
              {t(
                'home.sections.feature3Desc',
                'Porównujemy Twoje CV z wymaganiami pracodawcy i wskazujemy brakujące słowa kluczowe.',
              )}
            </p>
          </div>
        </article>
      </section>

      <section id="pricing" className={styles.pricingGrid} aria-label={t('home.sections.pricingLabel', 'Cennik')}>
        <article className={styles.tierCard}>
          <p className={styles.tierBadge}>{t('home.sections.pricingFreeBadge', 'DARMOWY PODGLĄD')}</p>
          <p className={styles.tierPrice}>{t('home.sections.pricingFreePrice', '0 zł')}</p>
          <ul className={styles.tierList}>
            <li>{t('home.sections.pricingFreeBullet1', '• Ogólny wynik ATS (0–100) i werdykt AI')}</li>
            <li>{t('home.sections.pricingFreeBullet2', '• Twardy test warstwy tekstowej PDF')}</li>
            <li>{t('home.sections.pricingFreeBullet3', '• 2 pierwsze krytyczne błędy w CV')}</li>
          </ul>
        </article>

        <article className={`${styles.tierCard} ${styles.tierCardPaid}`}>
          <p className={`${styles.tierBadge} ${styles.tierBadgePaid}`}>
            {t('home.sections.pricingFullBadge', 'PEŁNY RAPORT · JEDNORAZOWO')}
          </p>
          <p className={styles.tierPrice}>{t('home.sections.pricingFullPrice', '12 zł (BLIK / Karta)')}</p>
          <ul className={styles.tierList}>
            <li>{t('home.sections.pricingFullBullet1', '• 4 oceny cząstkowe + pełna lista błędów')}</li>
            <li>{t('home.sections.pricingFullBullet2', '• Brakujące słowa kluczowe + przepisania (Przed → Po)')}</li>
            <li>{t('home.sections.pricingFullBullet3', '• Plan działania + eksport PDF i wysyłka e-mail')}</li>
          </ul>
        </article>
      </section>

      <section id="security" className={styles.securityBanner}>
        <ShieldCheck size={28} className={styles.shieldIcon} aria-hidden="true" />
        <div className={styles.securityContent}>
          <h2 className={styles.securityTitle}>
            {t('home.sections.securityTitle', 'Architektura Zero-Storage: Twoje CV nigdy nie trafia na dysk ani do bazy danych')}
          </h2>
          <ul className={styles.securityList}>
            <li>{t('home.sections.securityItem1', '1. Wyłącznie w pamięci RAM (memoryStorage)')}</li>
            <li>{t('home.sections.securityItem2', '2. Szyfrowanie AES-256-GCM + AAD w przeglądarce')}</li>
            <li>{t('home.sections.securityItem3', '3. Zero zapisu CV i adresów e-mail')}</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
