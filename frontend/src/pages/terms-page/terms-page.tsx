import { useTranslate } from '@tolgee/react';
import type { ReactElement } from 'react';
import PageContainer from '../../page-components/page-container/page-container';
import styles from './terms-page.module.scss';

export default function TermsPage(): ReactElement {
  const { t } = useTranslate();

  return (
    <PageContainer>
      <section className={styles.section}>
        <article className={styles.card}>
          <h1 className={styles.title}>{t('legal.terms.title', 'Regulamin')}</h1>
          <p className={styles.body}>{t('legal.terms.intro', 'Zasady korzystania z usługi jednorazowego audytu CV RentgenCV.')}</p>
        </article>
      </section>
    </PageContainer>
  );
}
