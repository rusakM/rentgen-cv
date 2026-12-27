import { createContext, useContext, type ReactElement, type ReactNode } from 'react';
import { useLocalReports, type LocalReportsState } from '../hooks/useLocalReports';

interface LocalReportsProviderProps {
  children: ReactNode;
}

const LocalReportsContext = createContext<LocalReportsState | null>(null);

export function LocalReportsProvider({ children }: LocalReportsProviderProps): ReactElement {
  const state = useLocalReports();
  return <LocalReportsContext.Provider value={state}>{children}</LocalReportsContext.Provider>;
}

export function useLocalReportsContext(): LocalReportsState {
  const context = useContext(LocalReportsContext);
  if (!context) {
    throw new Error('useLocalReportsContext must be used inside LocalReportsProvider');
  }
  return context;
}
