import type { ReactElement, ReactNode } from 'react';
import Footer from '../../components/footer/footer';
import Header from '../../components/header/header';
import { useUiContext } from '../../context/ui-context';
import { useScrollToHash } from '../../hooks/useScrollToHash';
import styles from './page-container.module.scss';

interface PageContainerProps {
  children: ReactNode;
  reportsCount?: number;
}

export default function PageContainer({ children, reportsCount = 0 }: PageContainerProps): ReactElement {
  const { openHistoryDrawer } = useUiContext();
  useScrollToHash();

  return (
    <div className={styles.shell}>
      <Header reportsCount={reportsCount} onOpenHistory={openHistoryDrawer} />
      <div className={styles.content}>{children}</div>
      <Footer />
    </div>
  );
}
