import { useTranslate } from '@tolgee/react';
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { constantsUrls } from '../../helpers/constants';
import styles from './footer.module.scss';

export default function Footer(): ReactElement {
  const { t } = useTranslate();

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p className={styles.notice}>
          {t(
            'footer.zeroStorageNotice',
            'Zero-Storage: Pliki CV są przetwarzane wyłącznie w pamięci RAM i nigdy nie są zapisywane na serwerze.',
          )}
        </p>

        <div className={styles.links}>
          <Link to={constantsUrls.Footer.terms} className={styles.link}>
            {t('footer.terms', 'Regulamin')}
          </Link>
          <Link to={constantsUrls.Footer.privacy} className={styles.link}>
            {t('footer.privacy', 'Polityka prywatności')}
          </Link>
          <a href={constantsUrls.Footer.contact} className={styles.link}>
            {t('footer.contact', 'Kontakt')}
          </a>
        </div>
      </div>
    </footer>
  );
}
