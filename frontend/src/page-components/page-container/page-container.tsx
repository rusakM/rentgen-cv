import { useTranslate } from '@tolgee/react';
import type { ReactElement, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import logoIcon from '../../assets/icons/logo.svg';
import LanguageSwitcher from '../../components/language-switcher/language-switcher';
import { constantsUrls } from '../../helpers/constants';
import styles from './page-container.module.scss';

interface PageContainerProps {
  children: ReactNode;
}

export default function PageContainer({ children }: PageContainerProps): ReactElement {
  const { t } = useTranslate();

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to={constantsUrls.Main.home} className={styles.brand}>
            <img src={logoIcon} alt="" className={styles.brandLogo} />
            <span>{t('app.brand_name', 'RentgenCV')}</span>
          </Link>
          <LanguageSwitcher />
        </div>
      </header>
      <div className={styles.content}>{children}</div>
    </div>
  );
}
