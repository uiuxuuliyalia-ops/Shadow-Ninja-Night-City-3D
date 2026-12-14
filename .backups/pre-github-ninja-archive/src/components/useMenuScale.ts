import { useEffect, useState } from 'react';

interface MenuScaleResult {
  scale: number;
  isCompactMobile: boolean;
}

/**
 * Computes a smooth proportional viewport scale factor for fixed-proportion luxury game menus
 * so panels shrink harmoniously on smaller laptops and portal iframes without clipping or OS scrollbars.
 * Below 600px viewport width (portrait phones), switches to fluid mobile layout instead of tiny scaling.
 */
export function useMenuScale(designWidth: number, designHeight: number, padding = 24): MenuScaleResult {
  const compute = (): MenuScaleResult => {
    if (typeof window === 'undefined') {
      return { scale: 1, isCompactMobile: false };
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw < 600) {
      return { scale: 1, isCompactMobile: true };
    }
    const scaleX = (vw - padding) / designWidth;
    const scaleY = (vh - padding) / designHeight;
    const scale = Math.max(0.54, Math.min(1, scaleX, scaleY));
    return { scale, isCompactMobile: false };
  };

  const [state, setState] = useState<MenuScaleResult>(compute);

  useEffect(() => {
    const onResize = () => setState(compute());
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [designWidth, designHeight, padding]);

  return state;
}
