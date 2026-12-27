import { useTranslate } from '@tolgee/react';
import type { ReactElement } from 'react';
import PageContainer from '../../page-components/page-container/page-container';
import styles from './privacy-page.module.scss';

export default function PrivacyPage(): ReactElement {
  const { t } = useTranslate();

  return (
    <PageContainer>
      <section className={styles.section}>
        <article className={styles.card}>
          <h1 className={styles.title}>{t('legal.privacy.title', 'Polityka prywatności')}</h1>
          <p className={styles.body}>{t('legal.privacy.intro', 'RentgenCV działa w architekturze Zero-Storage i nie przechowuje przesłanych plików CV.')}</p>
        </article>
      </section>
    </PageContainer>
  );
}
