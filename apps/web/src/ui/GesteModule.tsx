import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import type { EtageMaison, SorteModule } from '@foliii/content';
import type { CaseFerme } from '@foliii/game-core';
import { HAUTEUR_ETAGE } from '../scene/maisonScene';
import { TOLERANCE_PX } from './deplacement';
import { poserBoutons } from './GestePlacement';
import { centreFantome, enCases, surEmprise } from './maisonUi';

/** Le « click » d'un toucher arrive dans ce délai après le lever du doigt (ms). */
const CLIC_APRES_MS = 350;

/** Un point du sol de l'étage visé, en cases fractionnaires (repère des poses). */
export interface PointCases {
  fi: number;
  fj: number;
}

interface Props {
  /** Faux : aucun geste (pas de sorte choisie, carte ouverte). */
  actif: boolean;
  sorte: SorteModule | null;
  etage: EtageMaison;
  /** Coin du fantôme (pour savoir si le doigt l'attrape). */
  coin: CaseFerme | null;
  /** Le doigt attrape le fantôme et le fait glisser : `ancre` = écart doigt ↔ coin (cases). */
  onPrendre: (ancre: PointCases) => void;
  /** Le doigt glisse : le point sous lui (cases), ou `null` hors du sol. */
  onViser: (p: PointCases | null) => void;
  /** Fin du glissé. */
  onLacher: () => void;
  /** Toucher court (sans glisser) : le point touché (cases). */
  onToucher: (p: PointCases) => void;
  /** Barre « Annuler / Poser » et refus, posés sous le fantôme à chaque image. */
  barre: RefObject<HTMLDivElement | null>;
  /** Le tiroir du bas : la barre reste au-dessus de lui. */
  tiroir: RefObject<HTMLDivElement | null>;
}

/**
 * Le geste du mode construction (à poser dans le `<Canvas>`), en phase de capture, avant la
 * caméra et la scène :
 * - doigt posé SUR le fantôme : il suit le doigt tout de suite (caméra coupée pendant ce temps) ;
 * - toucher court ailleurs : le point touché (une place qui brille pose, sinon le fantôme y va) ;
 * - doigt qui glisse ailleurs : c'est la caméra qui tourne, rien d'autre ;
 * - un second doigt (pincement) annule le toucher en cours.
 * Une sorte choisie, le « click » qui suit est toujours avalé : la scène ne reçoit pas ces
 * touchers (pas de fiche de cochon d'Inde ouverte par erreur).
 */
export function GesteModule(props: Props) {
  const lire = useThree((s) => s.get);
  const connecte = useThree((s) => s.events.connected as HTMLElement | undefined);
  const dernier = useRef(props);
  useLayoutEffect(() => {
    dernier.current = props;
  });

  useEffect(() => {
    const cible = connecte ?? lire().gl.domElement;
    const rayon = new Raycaster();
    const ndc = new Vector2();
    const plan = new Plane(new Vector3(0, 1, 0), 0);
    const point = new Vector3();
    let doigt: number | null = null;
    let depart = { x: 0, y: 0 };
    let glisse = false;
    let bouge = false;
    /**
     * Après un toucher ou un glissé, le fantôme et ses boutons bougent : le « click » que le
     * navigateur envoie ensuite tomberait sur « Annuler » ou « Poser » posés sous le doigt. On
     * l'avale, où qu'il tombe, pendant un court instant.
     */
    let avalerAvant = 0;

    const controles = (oui: boolean) => {
      const c = lire().controls as { enabled?: boolean } | null;
      if (c) c.enabled = oui;
    };
    /** Le point (cases) sous l'écran (x, y), sur le plancher de l'étage visé. */
    const sousLeDoigt = (x: number, y: number): PointCases | null => {
      const { gl, camera } = lire();
      const r = gl.domElement.getBoundingClientRect();
      ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      rayon.setFromCamera(ndc, camera);
      plan.constant = -(dernier.current.etage - 1) * HAUTEUR_ETAGE;
      if (!rayon.ray.intersectPlane(plan, point)) return null;
      return enCases({ x: point.x, z: point.z });
    };

    const appui = (e: PointerEvent) => {
      const p = dernier.current;
      if (!p.actif || !p.sorte || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (doigt !== null) {
        // Second doigt : pincement pour zoomer, le toucher en cours ne compte plus.
        if (glisse) return;
        doigt = null;
        return;
      }
      doigt = e.pointerId;
      depart = { x: e.clientX, y: e.clientY };
      bouge = false;
      glisse = false;
      const ici = sousLeDoigt(e.clientX, e.clientY);
      if (ici && p.coin && surEmprise(p.sorte, p.coin, ici.fi, ici.fj)) {
        glisse = true;
        controles(false);
        e.stopPropagation();
        p.onPrendre({ fi: ici.fi - p.coin.i, fj: ici.fj - p.coin.j });
      }
    };
    const mouvement = (e: PointerEvent) => {
      if (e.pointerId !== doigt) return;
      if (Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > TOLERANCE_PX) bouge = true;
      if (!glisse) return;
      e.stopPropagation();
      dernier.current.onViser(sousLeDoigt(e.clientX, e.clientY));
    };
    const leve = (e: PointerEvent) => {
      if (e.pointerId !== doigt) return;
      doigt = null;
      if (glisse) {
        glisse = false;
        controles(true);
        avalerAvant = performance.now() + CLIC_APRES_MS;
        dernier.current.onLacher();
        return;
      }
      if (bouge) return;
      const ici = sousLeDoigt(e.clientX, e.clientY);
      if (!ici) return;
      avalerAvant = performance.now() + CLIC_APRES_MS;
      dernier.current.onToucher(ici);
    };
    const annule = (e: PointerEvent) => {
      if (e.pointerId !== doigt) return;
      doigt = null;
      if (glisse) {
        glisse = false;
        controles(true);
        dernier.current.onLacher();
      }
    };
    const clic = (e: MouseEvent) => {
      // Sans sorte choisie, le toucher va à la scène (un module touché propose Ranger).
      if (!dernier.current.actif || !dernier.current.sorte) return;
      e.stopImmediatePropagation();
      e.preventDefault();
    };
    /** Le « click » qui suit un toucher traité, même sur un bouton venu se poser sous le doigt. */
    const clicPartout = (e: MouseEvent) => {
      if (performance.now() > avalerAvant) return;
      avalerAvant = 0;
      e.stopImmediatePropagation();
      e.preventDefault();
    };

    const capture = { capture: true } as const;
    cible.addEventListener('pointerdown', appui, capture);
    cible.addEventListener('pointermove', mouvement, capture);
    cible.addEventListener('pointerup', leve, capture);
    cible.addEventListener('pointercancel', annule, capture);
    cible.addEventListener('click', clic, capture);
    document.addEventListener('click', clicPartout, capture);
    return () => {
      document.removeEventListener('click', clicPartout, capture);
      if (glisse) controles(true);
      cible.removeEventListener('pointerdown', appui, capture);
      cible.removeEventListener('pointermove', mouvement, capture);
      cible.removeEventListener('pointerup', leve, capture);
      cible.removeEventListener('pointercancel', annule, capture);
      cible.removeEventListener('click', clic, capture);
    };
  }, [connecte, lire]);

  // La barre « Annuler / Poser » sous le fantôme, au-dessus du tiroir, entière dans l'écran.
  const projete = useRef(new Vector3());
  useFrame(({ camera, size }) => {
    const { sorte, coin, etage, barre, tiroir } = dernier.current;
    if (!sorte || !coin || !barre.current) return;
    const c = centreFantome({ sorte, i: coin.i, j: coin.j, etage });
    const p = projete.current.set(c.x, (etage - 1) * HAUTEUR_ETAGE, c.z).project(camera);
    const basLibre = tiroir.current ? tiroir.current.offsetHeight : 0;
    poserBoutons(barre.current, ((p.x + 1) / 2) * size.width, ((1 - p.y) / 2) * size.height, {
      width: size.width,
      height: size.height - basLibre,
    });
  });

  return null;
}
