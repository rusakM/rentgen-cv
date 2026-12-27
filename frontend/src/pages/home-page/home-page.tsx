import { useTranslate } from '@tolgee/react';
import type { ReactElement } from 'react';
import PageContainer from '../../page-components/page-container/page-container';
import styles from './home-page.module.scss';

export default function HomePage(): ReactElement {
  const { t } = useTranslate();

  return (
    <PageContainer>
      <section className={styles.section}>
        <h1 className={styles.title}>{t('app.brand_name', 'RentgenCV')}</h1>
        <p className={styles.subtitle}>{t('home.hero_subtitle', 'Prześwietl swoje CV w 30 sekund bez zakładania konta.')}</p>
      </section>
    </PageContainer>
  );
}
