import { useEffect, useState } from 'react';
import { useProgress } from '@react-three/drei';

/**
 * Le chargement du jeu, en UNE seule barre (demande de Fabio, 13 décembre 2026) : l'image de
 * l'accueil s'affiche d'abord (elle est dans farm/index.html, avant le code), puis la barre apparaît
 * et avance une seule fois, sans jamais reculer ni recommencer, jusqu'à ce que TOUT soit prêt :
 * le code, les modèles 3D et leurs textures, les petits sons, la police et la ferme du compte.
 *
 * Parts de la barre (en %) : le code est déjà là quand la barre apparaît, les modèles 3D
 * pèsent le plus.
 */
export const PARTS = { code: 5, modeles: 70, sons: 10, sauvegarde: 10, police: 5 } as const;

/** Temps sans aucun téléchargement 3D avant de dire « tout est là » (une construction peut en lancer un autre). */
export const CALME_MS = 400;

export interface EtatChargement {
  /** Fichiers 3D (modèles, silhouettes, textures) chargés et demandés depuis l'ouverture. */
  modeles: { charges: number; total: number };
  sons: { charges: number; total: number };
  /** La ferme du compte a été lue (ou il n'y a pas de compte). */
  sauvegarde: boolean;
  /** La police du jeu est prête. */
  police: boolean;
}

const fraction = ({ charges, total }: { charges: number; total: number }) =>
  total <= 0 ? 0 : Math.min(1, charges / total);

/**
 * Pourcentage de la barre (sans tenir compte du maximum déjà montré, voir `useChargement`) :
 * 99 % au plus tant que tout n'est pas prêt.
 */
export function pourcentChargement(e: EtatChargement, pret: boolean): number {
  if (pret) return 100;
  const p =
    PARTS.code +
    PARTS.modeles * fraction(e.modeles) +
    PARTS.sons * (e.sons.total === 0 ? 1 : fraction(e.sons)) +
    PARTS.sauvegarde * (e.sauvegarde ? 1 : 0) +
    PARTS.police * (e.police ? 1 : 0);
  return Math.min(99, Math.round(p));
}

/** La barre ne recule jamais : on garde le plus grand pourcentage déjà montré. */
export function sansRecul(precedent: number, nouveau: number): number {
  return Math.max(precedent, nouveau);
}

/**
 * Les modèles 3D sont-ils tous là depuis CALME_MS ? Un changement de `cle` (la ferme du compte
 * vient d'arriver, et avec elle peut-être une grande cabane à charger) relance l'attente.
 */
export function useModelesCalmes(cle: unknown): boolean {
  const actif = useProgress((s) => s.active);
  // Chaque nouveau fichier demandé fait grandir `total` : le calme est à reconquérir.
  const total = useProgress((s) => s.total);
  // Chaque changement de `cle` ouvre une nouvelle « génération » (même si elle revient à une
  // ancienne valeur) : un calme atteint avant ne compte plus.
  const [vu, setVu] = useState({ cle, generation: 0 });
  if (vu.cle !== cle) setVu({ cle, generation: vu.generation + 1 });
  const generation = vu.cle === cle ? vu.generation : vu.generation + 1;
  const [atteint, setAtteint] = useState<{ total: number; generation: number } | null>(null);
  useEffect(() => {
    if (actif) return;
    const id = window.setTimeout(() => setAtteint({ total, generation }), CALME_MS);
    return () => window.clearTimeout(id);
  }, [actif, total, generation]);
  return !actif && atteint !== null && atteint.total === total && atteint.generation === generation;
}

/** La police du jeu (Nunito) est prête : pas de texte qui change de forme en entrant. */
function usePolice(): boolean {
  const [prete, setPrete] = useState(() => typeof document === 'undefined' || !document.fonts);
  useEffect(() => {
    if (prete) return;
    let vivant = true;
    void document.fonts.ready.then(() => {
      if (vivant) setPrete(true);
    });
    return () => {
      vivant = false;
    };
  }, [prete]);
  return prete;
}

interface OptionsChargement {
  /** La ferme du compte a été lue (ou pas de compte). */
  sauvegarde: boolean;
  /** Avancement des petits sons (total 0 : sons coupés, rien à charger). */
  sons: { charges: number; total: number };
}

/** Le pourcentage de l'unique barre de chargement, et « tout est prêt ». */
export function useChargement({ sauvegarde, sons }: OptionsChargement) {
  const charges = useProgress((s) => s.loaded);
  const total = useProgress((s) => s.total);
  const police = usePolice();
  const calmes = useModelesCalmes(sauvegarde);
  const sonsFinis = sons.charges >= sons.total;
  const pret = calmes && sauvegarde && police && sonsFinis;
  const brut = pourcentChargement({ modeles: { charges, total }, sons, sauvegarde, police }, pret);
  const [montre, setMontre] = useState(brut);
  const pourcent = sansRecul(montre, brut);
  if (pourcent !== montre) setMontre(pourcent);
  return { pret, pourcent };
}

/**
 * Retire l'accueil de farm/index.html (image et barre montrées avant le code) : React a pris le
 * relais avec la même image, déjà en cache.
 */
export function retirerAccueilStatique() {
  if (typeof document === 'undefined') return;
  document.getElementById('accueil-statique')?.remove();
}
