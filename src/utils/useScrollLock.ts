import { useEffect } from 'react';

let activeLockCount = 0;
let savedScrollY = 0;

function lockBodyScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  activeLockCount += 1;
  if (activeLockCount > 1) return;

  savedScrollY = window.scrollY || window.pageYOffset || 0;
  const html = document.documentElement;
  const body = document.body;

  html.style.overflow = 'hidden';
  html.style.overscrollBehavior = 'none';

  body.style.position = 'fixed';
  body.style.top = `-${savedScrollY}px`;
  body.style.left = '0';
  body.style.right = '0';
  body.style.width = '100%';
  body.style.overflow = 'hidden';
  body.style.overscrollBehavior = 'none';
}

function unlockBodyScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (activeLockCount <= 0) return;
  activeLockCount -= 1;
  if (activeLockCount > 0) return;

  const html = document.documentElement;
  const body = document.body;

  html.style.overflow = '';
  html.style.overscrollBehavior = '';

  body.style.position = '';
  body.style.top = '';
  body.style.left = '';
  body.style.right = '';
  body.style.width = '';
  body.style.overflow = '';
  body.style.overscrollBehavior = '';

  window.scrollTo(0, savedScrollY);
}

/**
 * Reference-counted scroll lock for modals and bottom sheets.
 * Prevents background page scrolling when dragging on backdrops or
 * overscrolling inside a modal on Android WebView, iOS, and desktop.
 */
export function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    lockBodyScroll();
    return () => {
      unlockBodyScroll();
    };
  }, [locked]);
}
