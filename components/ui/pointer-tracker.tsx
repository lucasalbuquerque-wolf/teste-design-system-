'use client';

import { useEffect } from 'react';

export function PointerTracker() {
  useEffect(() => {
    const sync = (e: PointerEvent) => {
      const s = document.documentElement.style;
      s.setProperty('--ptr-x', e.clientX.toFixed(2));
      s.setProperty('--ptr-y', e.clientY.toFixed(2));
      s.setProperty('--ptr-xp', (e.clientX / window.innerWidth).toFixed(2));
      s.setProperty('--ptr-yp', (e.clientY / window.innerHeight).toFixed(2));
    };
    document.addEventListener('pointermove', sync);
    return () => document.removeEventListener('pointermove', sync);
  }, []);
  return null;
}
