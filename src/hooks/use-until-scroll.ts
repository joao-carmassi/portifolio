import { useEffect, useState } from 'react';

/** from the hero's second beat to a second past the last entrance: the copy
 *  is in by ~1.9s, the cord has fallen and swung out by ~2.5s */
export const HINT_DELAY = 3500;

/** true until the page first moves; the hints only speak to a visitor who hasn't scrolled yet */
export const useUntilScroll = () => {
  const [still, setStill] = useState(true);
  useEffect(() => {
    // lenis scrolls the window itself, so the native event still fires
    const check = () => {
      if (scrollY <= 8) return;
      setStill(false);
      removeEventListener('scroll', check);
    };
    check();
    addEventListener('scroll', check, { passive: true });
    return () => removeEventListener('scroll', check);
  }, []);
  return still;
};
