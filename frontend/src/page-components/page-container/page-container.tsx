import type { ReactElement, ReactNode } from 'react';
import Footer from '../../components/footer/footer';
import Header from '../../components/header/header';
import { useLocalReportsContext } from '../../context/local-reports-context';
import { useUiContext } from '../../context/ui-context';
import { useScrollToHash } from '../../hooks/useScrollToHash';
import styles from './page-container.module.scss';

interface PageContainerProps {
  children: ReactNode;
  reportsCount?: number;
}

export default function PageContainer({ children, reportsCount }: PageContainerProps): ReactElement {
  const { reports } = useLocalReportsContext();
  const { openHistoryDrawer } = useUiContext();
  useScrollToHash();

  return (
    <div className={styles.shell}>
      <Header reportsCount={reportsCount ?? reports.length} onOpenHistory={openHistoryDrawer} />
      <div className={styles.content}>{children}</div>
      <Footer />
    </div>
  );
}
