import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Plane, Raycaster, Vector2, Vector3, type Object3D } from 'three';
import { PLACEMENT, type ObjetId } from '@foliii/content';
import type { Pose, RectangleCases } from '@foliii/game-core';
import { caseSousPoint } from '../scene/placementScene';
import { placeAnneau } from './anneauObjet';
import { GesteDeplacement, objetSurCase, TOLERANCE_PX, VIBRATION_MS } from './deplacement';

/** Point du sol (x, z) sous le doigt. */
export type PointSol = { x: number; z: number };

interface Props {
  /** Faux : aucun geste (carte, dialogue, mini-défi, carnet ouverts). */
  actif: boolean;
  /** Objets présents et leurs poses (ferme). */
  presents: readonly ObjetId[];
  disposition: Readonly<Record<ObjetId, Pose>>;
  /** Côté de la grille de la ferme (`tailleGrille(ferme)` : 8, 10, 12, 14). */
  taille: number;
  /** Rectangle des cases de la ferme, extensions comprises (`rectangleFerme(ferme)`). */
  cases?: RectangleCases | undefined;
  /** Objet choisi (mode « posé, ajustable ») : le doigt posé dessus le reprend tout de suite. */
  choisi: ObjetId | null;
  /**
   * L'objet ne peut pas quitter sa place (le nid en pleine sieste) : le message à dire, sinon
   * `null`. Retenu, il ne se soulève pas et le toucher qui suit l'appui long ne fait rien d'autre.
   */
  retenu: (objet: ObjetId) => string | null;
  /** Objet soulevé avec son anneau de boutons (Bouger, Vendre, Ranger), `null` sinon. */
  anneau?: ObjetId | null | undefined;
  /** L'appui long sur cet objet ouvre l'anneau de boutons (sinon il suit le doigt). */
  aUnAnneau?: ((objet: ObjetId) => boolean) | undefined;
  /** Appui long sur un objet à anneau : il se soulève sur place, l'anneau s'affiche. */
  onLever?: ((objet: ObjetId) => void) | undefined;
  /** Anneau de boutons posé au-dessus de l'objet soulevé, à chaque image. */
  boutonsAnneau?: RefObject<HTMLDivElement | null> | undefined;
  /** Centre au sol de l'objet soulevé avec son anneau, et sa hauteur (haut de l'objet). */
  centreAnneau?: (PointSol & { haut: number }) | null | undefined;
  /** Appui long sur un objet retenu : le message court, rien ne bouge. */
  onRetenu: (texte: string) => void;
  /** Appui long (ou reprise de l'objet choisi) : l'objet se soulève, ancré au point du sol touché. */
  onSoulever: (objet: ObjetId, sol: PointSol) => void;
  /** Le doigt glisse : point du sol sous lui (`null` : hors du sol). */
  onViser: (sol: PointSol | null) => void;
  onLacher: () => void;
  /** Le navigateur a annulé le doigt pendant un glissé : l'objet revient. */
  onAnnuler: () => void;
  /** Toucher court sur un objet (il garde son rôle habituel : la scène le reçoit aussi). */
  onToucherCourt: (objet: ObjetId) => void;
  /** Objet choisi : toucher court ailleurs (le mode se ferme, le toucher ne fait rien d'autre). */
  onToucherAilleurs: () => void;
  /** Boutons Tourner / OK, posés sous l'objet à chaque image (centre de l'objet au sol). */
  boutons: RefObject<HTMLDivElement | null>;
  centreBoutons: PointSol | null;
}

/** Écart (px) entre l'objet et ses boutons, et marge aux bords de l'écran. */
const SOUS_OBJET = 34;
const AU_DESSUS = 96;
const MARGE = 12;

/**
 * Pose les boutons sous le point (ox, oy) de l'écran (px CSS), au-dessus s'ils n'ont pas la
 * place, toujours entiers dans l'écran. N'écrit que si la place change d'un demi-pixel.
 */
export function poserBoutons(
  el: HTMLDivElement | null,
  ox: number,
  oy: number,
  ecran: { width: number; height: number },
) {
  if (!el) return;
  const l = el.offsetWidth;
  const h = el.offsetHeight;
  const x = Math.min(Math.max(ox - l / 2, MARGE), Math.max(MARGE, ecran.width - l - MARGE));
  let y = oy + SOUS_OBJET;
  if (y + h > ecran.height - MARGE) y = oy - AU_DESSUS - h;
  y = Math.min(Math.max(y, MARGE), Math.max(MARGE, ecran.height - h - MARGE));
  const avant = el.dataset.place;
  const place = `${Math.round(x)},${Math.round(y)}`;
  if (avant === place) return;
  el.dataset.place = place;
  el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

/** Pose l'anneau de boutons au-dessus de l'objet soulevé (`placeAnneau`), s'il a bougé. */
export function poserAnneau(
  el: HTMLDivElement | null,
  ox: number,
  oy: number,
  oyBas: number,
  ecran: { width: number; height: number },
) {
  if (!el) return;
  const { x, y } = placeAnneau(ox, oy, oyBas, el.offsetWidth, el.offsetHeight, ecran);
  const place = `${Math.round(x)},${Math.round(y)}`;
  if (el.dataset.place === place) return;
  el.dataset.place = place;
  el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

/** L'objet 3D et tous ses parents sont visibles. */
function estVu(o: Object3D): boolean {
  for (let p: Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

/** Groupe `objet-<id>` qui contient cet objet 3D, ou `null`. */
function objetDe(o: Object3D | null): ObjetId | null {
  for (let p = o; p; p = p.parent) {
    if (p.name.startsWith('objet-')) return p.name.slice('objet-'.length) as ObjetId;
  }
  return null;
}

/**
 * Le geste de déplacement des objets, branché sur le canvas (à poser dans le `<Canvas>`). Écoute
 * les appuis en phase de capture, avant la caméra et les gestionnaires de la scène : pendant un
 * glissé, la caméra ne tourne plus et ne zoome plus (OrbitControls coupés), et le toucher court
 * qui suit le lâcher est avalé. L'objet touché est d'abord cherché sur les modèles `objet-<id>`
 * (on le voit, on le prend, même par le haut), sinon par la case du sol sous le doigt.
 */
export function GestePlacement(props: Props) {
  const lire = useThree((s) => s.get);
  const connecte = useThree((s) => s.events.connected as HTMLElement | undefined);
  const dernier = useRef(props);
  useLayoutEffect(() => {
    dernier.current = props;
  });

  useEffect(() => {
    const cible = connecte ?? lire().gl.domElement;
    const geste = new GesteDeplacement();
    const rayon = new Raycaster();
    const ndc = new Vector2();
    const sol = new Plane(new Vector3(0, 1, 0), 0);
    const point = new Vector3();
    let minuteur: number | null = null;
    let depart: PointSol | null = null;
    /** Objet choisi : doigt posé ailleurs, toucher court possible (il fermera le mode). */
    let ailleurs: { doigt: number; x: number; y: number } | null = null;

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
    const objetTouche = (): ObjetId | null => {
      const { scene } = lire();
      const p = dernier.current;
      const modeles = p.presents
        .map((id) => scene.getObjectByName(`objet-${id}`))
        .filter((o): o is Object3D => o !== undefined);
      // Matrices à jour avant le rayon : un modèle tout juste chargé (la cabane) peut ne pas
      // encore avoir été dessiné, et ses matrices le mettraient ailleurs.
      for (const m of modeles) m.updateWorldMatrix(true, true);
      // Le rayon de three.js touche aussi les modèles cachés (la cabane du niveau suivant,
      // préchargée) : seul un modèle vu compte.
      const vu = rayon.intersectObjects(modeles, true).find((h) => estVu(h.object));
      const touche = objetDe(vu?.object ?? null);
      if (touche && p.presents.includes(touche)) return touche;
      const s = pointSol();
      return objetSurCase(
        s ? caseSousPoint(s.x, s.z, p.taille, p.cases) : null,
        p.presents,
        p.disposition,
        p.taille,
      );
    };

    const appui = (e: PointerEvent) => {
      const p = dernier.current;
      if (!p.actif || (e.pointerType === 'mouse' && e.button !== 0)) {
        geste.annuler();
        arreterMinuteur();
        return;
      }
      viser(e.clientX, e.clientY);
      const enCours = geste.phase !== 'repos';
      const objet = enCours ? null : objetTouche();
      const choisi = objet !== null && objet === p.choisi;
      // L'objet soulevé avec son anneau : le doigt posé dessus le fera suivre s'il glisse.
      const surAnneau = objet !== null && objet === p.anneau;
      ailleurs =
        !enCours && (p.choisi !== null || p.anneau != null) && objet === null
          ? { doigt: e.pointerId, x: e.clientX, y: e.clientY }
          : null;
      const commence = geste.poser(
        e.pointerId,
        e.clientX,
        e.clientY,
        objet,
        choisi ? true : surAnneau ? 'leve' : false,
      );
      if (!commence) {
        arreterMinuteur();
        return;
      }
      depart = pointSol();
      /** Objet retenu (nid en pleine sieste) : rien ne se soulève, le message est dit. */
      const retenir = (o: ObjetId): boolean => {
        const texte = dernier.current.retenu(o);
        if (texte === null) return false;
        geste.annuler();
        geste.avalerLeProchainClic();
        dernier.current.onRetenu(texte);
        return true;
      };
      if (choisi) {
        if (retenir(objet)) return;
        // L'objet choisi suit le doigt tout de suite : la caméra ne voit pas cet appui.
        controles(false);
        p.onSoulever(objet, depart ?? { x: 0, z: 0 });
        return;
      }
      if (surAnneau) {
        // Déjà soulevé : la caméra ne voit pas cet appui (un glissé emmènera l'objet).
        controles(false);
        return;
      }
      arreterMinuteur();
      minuteur = window.setTimeout(() => {
        minuteur = null;
        const o = geste.objet;
        if (!o || geste.phase !== 'attente') return;
        const d = dernier.current;
        const anneau = d.onLever !== undefined && (d.aUnAnneau?.(o) ?? false);
        if (!geste.appuiLong(anneau)) return;
        if (retenir(o)) return;
        controles(false);
        navigator.vibrate?.(VIBRATION_MS);
        // Objet à anneau : soulevé sur place, ses boutons au-dessus ; il ne suit le doigt que
        // si celui-ci glisse sans se lever (geste rapide d'avant).
        if (anneau) d.onLever?.(o);
        else d.onSoulever(o, depart ?? { x: 0, z: 0 });
      }, PLACEMENT.appuiLongMs);
    };
    const mouvement = (e: PointerEvent) => {
      if (ailleurs?.doigt === e.pointerId) {
        if (Math.hypot(e.clientX - ailleurs.x, e.clientY - ailleurs.y) > TOLERANCE_PX) {
          ailleurs = null;
        }
      }
      const suite = geste.bouger(e.pointerId, e.clientX, e.clientY);
      if (suite === 'annule') arreterMinuteur();
      if (suite === 'decolle' && geste.objet) {
        // Appui long puis glisser : on bouge directement, l'anneau s'efface.
        dernier.current.onSoulever(geste.objet, depart ?? { x: 0, z: 0 });
      }
      if (suite !== 'suit' && suite !== 'decolle') return;
      viser(e.clientX, e.clientY);
      dernier.current.onViser(pointSol());
    };

    const leve = (e: PointerEvent) => {
      const objet = geste.objet;
      const fin = geste.lever(e.pointerId);
      if (fin === 'lacher') {
        controles(true);
        dernier.current.onLacher();
      } else if (fin === 'anneau') {
        // Levé sur place : l'anneau de boutons reste affiché.
        controles(true);
      } else if (fin === 'court') {
        arreterMinuteur();
        const choisi = dernier.current.choisi ?? dernier.current.anneau ?? null;
        if (choisi !== null && objet !== choisi) {
          // Objet choisi : toucher un autre objet ferme le mode, comme toucher ailleurs.
          geste.avalerLeProchainClic();
          dernier.current.onToucherAilleurs();
        } else if (objet) dernier.current.onToucherCourt(objet);
      }
      if (ailleurs?.doigt === e.pointerId) {
        ailleurs = null;
        if (fin === 'rien') {
          geste.avalerLeProchainClic();
          dernier.current.onToucherAilleurs();
        }
      }
    };

    const annule = (e: PointerEvent) => {
      if (e.pointerId !== geste.doigt) return;
      const glissait = geste.phase === 'glisse';
      if (geste.phase === 'leve') controles(true);
      geste.annuler();
      arreterMinuteur();
      ailleurs = null;
      if (glissait) {
        controles(true);
        dernier.current.onAnnuler();
      }
    };

    // Le toucher court qui suit un glissé (ou qui ferme le mode) ne fait rien d'autre.
    const clic = (e: MouseEvent) => {
      if (!geste.avalerClic()) return;
      e.stopImmediatePropagation();
      e.preventDefault();
    };
    // Appui long au doigt : pas de menu du navigateur.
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
      if (geste.phase === 'glisse' || geste.phase === 'leve') controles(true);
      cible.removeEventListener('pointerdown', appui, capture);
      cible.removeEventListener('pointermove', mouvement, capture);
      cible.removeEventListener('pointerup', leve, capture);
      cible.removeEventListener('pointercancel', annule, capture);
      cible.removeEventListener('click', clic, capture);
      cible.removeEventListener('contextmenu', menu, capture);
    };
  }, [connecte, lire]);

  // Boutons Tourner / OK sous l'objet (au-dessus s'il n'y a pas la place), dans l'écran.
  const { boutons, centreBoutons, boutonsAnneau, centreAnneau } = props;
  const projete = useRef(new Vector3());
  const projeteBas = useRef(new Vector3());
  useFrame(({ camera, size }) => {
    if (centreAnneau && boutonsAnneau) {
      const haut = projete.current
        .set(centreAnneau.x, centreAnneau.haut, centreAnneau.z)
        .project(camera);
      const bas = projeteBas.current.set(centreAnneau.x, 0, centreAnneau.z).project(camera);
      poserAnneau(
        boutonsAnneau.current,
        ((haut.x + 1) / 2) * size.width,
        ((1 - haut.y) / 2) * size.height,
        ((1 - bas.y) / 2) * size.height,
        size,
      );
    }
    if (!centreBoutons) return;
    const p = projete.current.set(centreBoutons.x, 0, centreBoutons.z).project(camera);
    poserBoutons(
      boutons.current,
      ((p.x + 1) / 2) * size.width,
      ((1 - p.y) / 2) * size.height,
      size,
    );
  });

  return null;
}
