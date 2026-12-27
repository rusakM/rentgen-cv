import type { ReactNode } from 'react';
import {
  BREAKPOINT,
  useDesktop,
  useDeviceType,
  useMobile,
  useMobileSmall,
  useNotMobile,
  useSm,
  useTablet,
  useWide,
} from '../hooks/useResponsive';

export {
  BREAKPOINT,
  useDesktop,
  useDeviceType,
  useMobile,
  useMobileSmall,
  useNotMobile,
  useSm,
  useTablet,
  useWide,
};

interface ResponsiveContainerProps {
  children: ReactNode;
}

export function MobileView({ children }: ResponsiveContainerProps): ReactNode {
  const isMobile = useMobile();
  return isMobile ? children : null;
}

export function TabletView({ children }: ResponsiveContainerProps): ReactNode {
  const isTablet = useTablet();
  return isTablet ? children : null;
}

export function DesktopView({ children }: ResponsiveContainerProps): ReactNode {
  const isDesktop = useDesktop();
  return isDesktop ? children : null;
}

export function NotMobileView({ children }: ResponsiveContainerProps): ReactNode {
  const isNotMobile = useNotMobile();
  return isNotMobile ? children : null;
}
