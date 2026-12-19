import { useEffect, useLayoutEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { Plane, Raycaster, Vector2, Vector3, type Object3D } from 'three';
import { PLACEMENT, type PieceAventure } from '@foliii/content';
import { GesteDeplacement, VIBRATION_MS } from './deplacement';
import type { PointSol } from './GestePlacement';

interface Props {
  /** Faux : aucun geste (visite, Mont Givre, partie de cache-cache, menus ouverts…). */
  actif: boolean;
  /** Appui long sur la place des cristaux ou la course : elle se soulève, ancrée à ce point. */
  onSoulever: (piece: PieceAventure, sol: PointSol) => void;
  /** Le doigt glisse : point du sol sous lui (`null` : hors du sol). */
  onViser: (sol: PointSol | null) => void;
  onLacher: () => void;
  /** Le navigateur a annulé le doigt pendant un glissé : la pièce revient. */
  onAnnuler: () => void;
}

/** Les zones d'appui du coin des aventures (CoinAventures.tsx) et la pièce de chacune. */
const ZONES: ReadonlyArray<readonly [string, PieceAventure]> = [
  ['place-des-cristaux', 'place'],
  ['piste-de-la-course', 'course'],
  ['arche-course', 'course'],
];

/**
 * Le geste qui fait glisser la place des cristaux et la course dans la bande du fond (« tout se
 * déplace », Fabio, 19 décembre 2026). Même geste que les objets de la ferme (GestePlacement) :
 * appui long, la pièce se soulève et suit le doigt, on lâche pour la poser. Un toucher court
 * garde son rôle (ouvrir les mondes, lancer la course). Écoute en phase de capture : pendant un
 * glissé, la caméra ne bouge plus et le toucher qui suit le lâcher est avalé.
 */
export function GesteAventures(props: Props) {
  const lire = useThree((s) => s.get);
  const connecte = useThree((s) => s.events.connected as HTMLElement | undefined);
  const dernier = useRef(props);
  useLayoutEffect(() => {
    dernier.current = props;
  });

  useEffect(() => {
    const cible = connecte ?? lire().gl.domElement;
    const geste = new GesteDeplacement<PieceAventure>();
    const rayon = new Raycaster();
    const ndc = new Vector2();
    const sol = new Plane(new Vector3(0, 1, 0), 0);
    const point = new Vector3();
    let minuteur: number | null = null;
    let depart: PointSol | null = null;

    const arreterMinuteur = () => {
      if (minuteur !== null) window.clearTimeout(minuteur);
      minuteur = null;
    };
    const controles = (oui: boolean) => {
      const c = lire().controls as { enabled?: boolean } | null;
      if (c) c.enabled = oui;
    };
    const viser = (x: number, y: number) => {
      const { gl, camera } = lire();
      const r = gl.domElement.getBoundingClientRect();
      ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      rayon.setFromCamera(ndc, camera);
    };
    const pointSol = (): PointSol | null =>
      rayon.ray.intersectPlane(sol, point) ? { x: point.x, z: point.z } : null;
    const pieceTouchee = (): PieceAventure | null => {
      const { scene } = lire();
      const zones = ZONES.map(
        ([nom, piece]) => [scene.getObjectByName(nom), piece] as const,
      ).filter((z): z is readonly [Object3D, PieceAventure] => z[0] !== undefined);
      for (const [o] of zones) o.updateWorldMatrix(true, true);
      const vu = rayon.intersectObjects(
        zones.map(([o]) => o),
        true,
      )[0];
      if (!vu) return null;
      for (let p: Object3D | null = vu.object; p; p = p.parent) {
        const z = zones.find(([o]) => o === p);
        if (z) return z[1];
      }
      return null;
    };

    const appui = (e: PointerEvent) => {
      if (!dernier.current.actif || (e.pointerType === 'mouse' && e.button !== 0)) {
        geste.annuler();
        arreterMinuteur();
        return;
      }
      viser(e.clientX, e.clientY);
      const piece = geste.phase !== 'repos' ? null : pieceTouchee();
      if (!geste.poser(e.pointerId, e.clientX, e.clientY, piece)) {
        arreterMinuteur();
        return;
      }
      depart = pointSol();
      arreterMinuteur();
      minuteur = window.setTimeout(() => {
        minuteur = null;
        if (!geste.appuiLong() || !geste.objet) return;
        controles(false);
        navigator.vibrate?.(VIBRATION_MS);
        dernier.current.onSoulever(geste.objet, depart ?? { x: 0, z: 0 });
      }, PLACEMENT.appuiLongMs);
    };
    const mouvement = (e: PointerEvent) => {
      const suite = geste.bouger(e.pointerId, e.clientX, e.clientY);
      if (suite === 'annule') arreterMinuteur();
      if (suite !== 'suit') return;
      viser(e.clientX, e.clientY);
      dernier.current.onViser(pointSol());
    };
    const leve = (e: PointerEvent) => {
      const fin = geste.lever(e.pointerId);
      if (fin === 'lacher') {
        controles(true);
        dernier.current.onLacher();
      } else if (fin === 'court') arreterMinuteur();
    };
    const annule = (e: PointerEvent) => {
      if (e.pointerId !== geste.doigt) return;
      const glissait = geste.phase === 'glisse';
      geste.annuler();
      arreterMinuteur();
      if (glissait) {
        controles(true);
        dernier.current.onAnnuler();
      }
    };
    // Le toucher court qui suit un glissé ne fait rien d'autre (pas de menu des mondes).
    const clic = (e: MouseEvent) => {
      if (!geste.avalerClic()) return;
      e.stopImmediatePropagation();
      e.preventDefault();
    };
    const menu = (e: Event) => {
      if (geste.phase !== 'repos') e.preventDefault();
    };

    const capture = { capture: true } as const;
    cible.addEventListener('pointerdown', appui, capture);
    cible.addEventListener('pointermove', mouvement, capture);
    cible.addEventListener('pointerup', leve, capture);
    cible.addEventListener('pointercancel', annule, capture);
    cible.addEventListener('click', clic, capture);
    cible.addEventListener('contextmenu', menu, capture);
    return () => {
      arreterMinuteur();
      if (geste.phase === 'glisse') controles(true);
      cible.removeEventListener('pointerdown', appui, capture);
      cible.removeEventListener('pointermove', mouvement, capture);
      cible.removeEventListener('pointerup', leve, capture);
      cible.removeEventListener('pointercancel', annule, capture);
      cible.removeEventListener('click', clic, capture);
      cible.removeEventListener('contextmenu', menu, capture);
    };
  }, [connecte, lire]);

  return null;
}
