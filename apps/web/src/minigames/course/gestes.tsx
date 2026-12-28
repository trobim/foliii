import { useCallback, useLayoutEffect, useRef, type JSX, type PointerEvent } from 'react';
import type { Commandes } from '@foliii/game-core/piste';

/**
 * Les gestes de la course, au doigt et au clavier, tant que `actif`. `prendre` : ce qui a été
 * demandé depuis la dernière image.
 */
export function useGestesCourse(
  actif: boolean,
  glisseMin: number,
): {
  prendre: () => Commandes;
  gestes: Record<
    'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel',
    (ev: PointerEvent) => void
  >;
} {
  const commandes = useRef<Commandes>({});
  const appui = useRef<{ id: number; x: number; glisse: boolean } | null>(null);

  // Clavier (ordinateur) : flèches pour changer de couloir, espace ou flèche du haut pour sauter.
  // Dès le départ affiché : aucune touche perdue sur un appareil lent.
  useLayoutEffect(() => {
    if (!actif) return;
    const touche = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowLeft') commandes.current = { ...commandes.current, couloir: -1 };
      else if (ev.key === 'ArrowRight') commandes.current = { ...commandes.current, couloir: 1 };
      else if (ev.key === ' ' || ev.key === 'ArrowUp') {
        commandes.current = { ...commandes.current, sauter: true };
      } else return;
      ev.preventDefault();
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [actif]);

  // Toucher = sauter tout de suite (le timing compte) ; glisser ensuite change de couloir et
  // annule le petit saut à peine parti (un geste = une action).
  const bas = (ev: PointerEvent) => {
    if (!actif) return;
    appui.current = { id: ev.pointerId, x: ev.clientX, glisse: false };
    commandes.current = { ...commandes.current, sauter: true, annulerSaut: false };
  };
  const bouge = (ev: PointerEvent) => {
    const a = appui.current;
    if (!a || a.glisse || a.id !== ev.pointerId) return;
    const dx = ev.clientX - a.x;
    if (Math.abs(dx) >= glisseMin * window.innerWidth) {
      a.glisse = true;
      commandes.current = { ...commandes.current, couloir: dx < 0 ? -1 : 1, annulerSaut: true };
    }
  };
  const haut = (ev: PointerEvent) => {
    if (appui.current?.id === ev.pointerId) appui.current = null;
  };
  const prendre = useCallback(() => {
    const c = commandes.current;
    commandes.current = {};
    return c;
  }, []);
  return {
    prendre,
    gestes: { onPointerDown: bas, onPointerMove: bouge, onPointerUp: haut, onPointerCancel: haut },
  };
}

/** La démonstration d'avant le départ : deux mains qui montrent les gestes. */
export function DemoGestes({ glisse, saute }: { glisse: string; saute: string }): JSX.Element {
  return (
    <div className="course-demo" aria-live="polite">
      <div className="course-geste glisse">
        <DessinDoigt />
        <span>{glisse}</span>
      </div>
      <div className="course-geste saute">
        <DessinDoigt />
        <span>{saute}</span>
      </div>
    </div>
  );
}

/** Un doigt qui montre le geste (dessin maison, pas d'émoji système). */
function DessinDoigt(): JSX.Element {
  return (
    <svg className="course-main" viewBox="0 0 40 48" aria-hidden="true">
      <rect
        x="14"
        y="2"
        width="12"
        height="26"
        rx="6"
        fill="#f7dcc8"
        stroke="#c98f6e"
        strokeWidth="2"
      />
      <rect
        x="6"
        y="20"
        width="28"
        height="24"
        rx="11"
        fill="#f7dcc8"
        stroke="#c98f6e"
        strokeWidth="2"
      />
      <rect x="15.5" y="20" width="9" height="6" fill="#f7dcc8" />
      <ellipse cx="20" cy="8" rx="3.2" ry="2.4" fill="#fff" opacity="0.7" />
    </svg>
  );
}
