import { useTranslate } from '@tolgee/react';
import type { ReactElement } from 'react';
import PageContainer from '../../page-components/page-container/page-container';
import styles from './home-page.module.scss';

export default function HomePage(): ReactElement {
  const { t } = useTranslate();

  return (
    <PageContainer>
      <section className={styles.section}>
        <h1 className={styles.title}>{t('app.brand', 'RentgenCV')}</h1>
        <p className={styles.subtitle}>{t('app.routes.home.subtitle', 'Audyt CV pod systemy ATS i rekruterów w architekturze Zero-Storage.')}</p>
      </section>
    </PageContainer>
  );
}
