import { createContext, useCallback, useContext, useMemo, useState, type ReactElement, type ReactNode } from 'react';

export interface UiContextValue {
  isHistoryDrawerOpen: boolean;
  openHistoryDrawer: () => void;
  closeHistoryDrawer: () => void;
}

interface UiProviderProps {
  children: ReactNode;
}

const UiContext = createContext<UiContextValue | null>(null);

export function UiProvider({ children }: UiProviderProps): ReactElement {
  const [isHistoryDrawerOpen, setIsHistoryDrawerOpen] = useState<boolean>(false);

  const openHistoryDrawer = useCallback((): void => {
    setIsHistoryDrawerOpen(true);
  }, []);

  const closeHistoryDrawer = useCallback((): void => {
    setIsHistoryDrawerOpen(false);
  }, []);

  const value = useMemo<UiContextValue>(
    () => ({ isHistoryDrawerOpen, openHistoryDrawer, closeHistoryDrawer }),
    [isHistoryDrawerOpen, openHistoryDrawer, closeHistoryDrawer],
  );

  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUiContext(): UiContextValue {
  const context = useContext(UiContext);
  if (!context) {
    throw new Error('useUiContext must be used inside UiProvider');
  }
  return context;
}
