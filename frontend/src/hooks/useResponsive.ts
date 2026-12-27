import { useMediaQuery } from 'react-responsive';

// Unified Mobile-First breakpoints (1:1 with src/styles/breakpoints.scss)
export const BREAKPOINT = {
  MOBILE_SMALL_MAX: 480,
  SM: 640,
  MOBILE_MAX: 767,
  TABLET: 768,
  TABLET_MAX: 1023,
  DESKTOP: 1024,
  WIDE: 1280,
} as const;

export interface DeviceType {
  isMobileSmall: boolean;
  isSm: boolean;
  isMobile: boolean;
  isTablet: boolean;
  isNotMobile: boolean;
  isDesktop: boolean;
  isWide: boolean;
}

export function useMobileSmall(): boolean {
  return useMediaQuery({ maxWidth: BREAKPOINT.MOBILE_SMALL_MAX });
}

export function useSm(): boolean {
  return useMediaQuery({ minWidth: BREAKPOINT.SM });
}

export function useMobile(): boolean {
  return useMediaQuery({ maxWidth: BREAKPOINT.MOBILE_MAX });
}

export function useTablet(): boolean {
  return useMediaQuery({
    minWidth: BREAKPOINT.TABLET,
    maxWidth: BREAKPOINT.TABLET_MAX,
  });
}

export function useNotMobile(): boolean {
  return useMediaQuery({ minWidth: BREAKPOINT.TABLET });
}

export function useDesktop(): boolean {
  return useMediaQuery({ minWidth: BREAKPOINT.DESKTOP });
}

export function useWide(): boolean {
  return useMediaQuery({ minWidth: BREAKPOINT.WIDE });
}

export function useDeviceType(): DeviceType {
  const isMobileSmall = useMobileSmall();
  const isSm = useSm();
  const isMobile = useMobile();
  const isTablet = useTablet();
  const isNotMobile = useNotMobile();
  const isDesktop = useDesktop();
  const isWide = useWide();

  return {
    isMobileSmall,
    isSm,
    isMobile,
    isTablet,
    isNotMobile,
    isDesktop,
    isWide,
  };
}
