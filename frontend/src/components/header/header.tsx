import { useTranslate } from '@tolgee/react';
import { Folder, Menu, X } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { Link, useLocation } from 'react-router-dom';
import logoIcon from '../../assets/icons/logo.svg';
import { constantsUrls } from '../../helpers/constants';
import LanguageSwitcher from '../language-switcher/language-switcher';
import styles from './header.module.scss';

export interface HeaderProps {
  reportsCount?: number;
  onOpenHistory?: () => void;
}

function invertBoolean(value: boolean): boolean {
  return !value;
}

function createEscapeListener(onEscape: () => void): (event: KeyboardEvent) => void {
  return (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      onEscape();
    }
  };
}

function buildHamburgerClassName(isOpen: boolean): string {
  return [styles.hamburgerButton, isOpen ? styles.hamburgerButtonOpen : ''].filter(Boolean).join(' ');
}

export default function Header({ reportsCount = 0, onOpenHistory }: HeaderProps): ReactElement {
  const { t } = useTranslate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  const toggleMobileMenu = useCallback((): void => {
    setIsMobileMenuOpen(invertBoolean);
  }, []);

  const closeMobileMenu = useCallback((): void => {
    setIsMobileMenuOpen(false);
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!isMobileMenuOpen) {
      return undefined;
    }
    const handleKeyDown = createEscapeListener(closeMobileMenu);
    window.addEventListener('keydown', handleKeyDown);
    return (): void => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileMenuOpen, closeMobileMenu]);

  const myReportsLabel = t('nav.myReports', 'Moje raporty');
  const hamburgerAriaLabel = isMobileMenuOpen
    ? t('nav.closeMenu', 'Zamknij menu nawigacji')
    : t('nav.openMenu', 'Otwórz menu nawigacji');

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to={constantsUrls.Main.home} className={styles.brand}>
          <img src={logoIcon} alt="" className={styles.brandLogo} />
          <span>{t('app.brand', 'RentgenCV')}</span>
        </Link>

        <nav className={styles.desktopNav} aria-label={t('nav.mainNavigationLabel', 'Nawigacja główna')}>
          <Link to={constantsUrls.Anchors.howItWorks} className={styles.desktopNavLink}>
            {t('nav.howItWorks', 'Jak to działa')}
          </Link>
          <Link to={constantsUrls.Anchors.pricing} className={styles.desktopNavLink}>
            {t('nav.pricing', 'Cennik')}
          </Link>
          <Link to={constantsUrls.Anchors.security} className={styles.desktopNavLink}>
            {t('nav.security', 'Bezpieczeństwo (Zero-Storage)')}
          </Link>
        </nav>

        <div className={styles.actions}>
          <button type="button" className={styles.reportsButton} aria-label={`${myReportsLabel} (${reportsCount})`} onClick={onOpenHistory}>
            <Folder className={styles.reportsIcon} aria-hidden="true" />
            <span className={styles.reportsLabel}>{myReportsLabel}</span>
            <span className={styles.reportsCount}>{reportsCount}</span>
          </button>

          <LanguageSwitcher />

          <button
            type="button"
            className={buildHamburgerClassName(isMobileMenuOpen)}
            aria-label={hamburgerAriaLabel}
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-navigation-menu"
            onClick={toggleMobileMenu}
          >
            {isMobileMenuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {isMobileMenuOpen && (
        <nav
          id="mobile-navigation-menu"
          data-testid="mobile-nav-menu"
          className={styles.mobileMenu}
          aria-label={t('nav.mobileNavigationLabel', 'Nawigacja mobilna')}
        >
          <Link to={constantsUrls.Anchors.howItWorks} className={styles.mobileMenuItem} onClick={closeMobileMenu}>
            <span>{t('nav.howItWorks', 'Jak to działa')}</span>
            <span className={styles.mobileMenuArrow} aria-hidden="true">
              →
            </span>
          </Link>
          <Link to={constantsUrls.Anchors.pricing} className={styles.mobileMenuItem} onClick={closeMobileMenu}>
            <span>{t('nav.pricingMobile', 'Cennik (0 zł / 12 zł)')}</span>
            <span className={styles.mobileMenuArrow} aria-hidden="true">
              →
            </span>
          </Link>
          <Link to={constantsUrls.Anchors.security} className={styles.mobileMenuItem} onClick={closeMobileMenu}>
            <span>{t('nav.security', 'Bezpieczeństwo (Zero-Storage)')}</span>
            <span className={styles.mobileMenuArrow} aria-hidden="true">
              →
            </span>
          </Link>
        </nav>
      )}
    </header>
  );
}
