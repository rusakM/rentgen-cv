import { useTranslate } from '@tolgee/react';
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { constantsUrls } from '../../helpers/constants';
import PageContainer from '../../page-components/page-container/page-container';
import styles from './not-found.module.scss';

export default function NotFound(): ReactElement {
  const { t } = useTranslate();

  return (
    <PageContainer>
      <section className={styles.section} data-testid="not-found-page">
        <p className={styles.code}>404</p>
        <h1 className={styles.title}>{t('app.routes.notFound.title', 'Nie znaleziono strony')}</h1>
        <Link to={constantsUrls.Main.home} className={styles.backLink}>
          {t('common.backHome', 'Wróć na stronę główną')}
        </Link>
      </section>
    </PageContainer>
  );
}
