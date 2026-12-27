import { useTranslate } from '@tolgee/react';
import type { ReactElement } from 'react';
import { useParams } from 'react-router-dom';
import PageContainer from '../../page-components/page-container/page-container';
import styles from './report-page.module.scss';

export default function ReportPage(): ReactElement {
  const { t } = useTranslate();
  const { reportId } = useParams<{ reportId: string }>();

  return (
    <PageContainer>
      <section className={styles.section}>
        <div className={styles.card}>
          <h1 className={styles.title}>{t('app.routes.report.title', 'Raport audytu CV')}</h1>
          <p className={styles.reportId}>{reportId ?? ''}</p>
        </div>
      </section>
    </PageContainer>
  );
}
