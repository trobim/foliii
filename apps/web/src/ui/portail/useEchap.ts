import { useEffect, useRef } from 'react';

/** `Dialogue` laisse Échap à l'écran qui l'ouvre. */
export function useEchap(reculer: () => void) {
  const dernier = useRef(reculer);
  useEffect(() => {
    dernier.current = reculer;
  });
  useEffect(() => {
    const echap = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dernier.current();
    };
    document.addEventListener('keydown', echap);
    return () => document.removeEventListener('keydown', echap);
  }, []);
}
