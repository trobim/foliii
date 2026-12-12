import { useEffect, useRef, useState } from 'react';
import { TEXTES_MARCHE } from '@foliii/content';
import { ICONES_MARCHE, Illustration } from './Illustrations';
import { remplir } from './textes';

/** Durée du « comptage » quand les pièces changent (ms). */
export const DUREE_COMPTAGE_MS = 900;

/**
 * Valeur affichée pendant le comptage, de `de` à `a`, pour une progression de 0 à 1 : départ
 * rapide, arrivée douce (on voit bien les derniers chiffres tomber), toujours un entier.
 */
export function valeurComptee(de: number, a: number, progression: number): number {
  const p = Math.min(1, Math.max(0, progression));
  const doux = 1 - (1 - p) ** 3;
  return Math.round(de + (a - de) * doux);
}

interface Props {
  /** `ferme.pieces`. */
  pieces: number;
  /** Mouvements réduits : le nombre change d'un coup, sans comptage ni rebond. */
  mouvementReduit: boolean;
}

/**
 * Pastille de pièces en haut à droite, à gauche de Réglages (seul affichage permanent, validé
 * par Fabio) : même hauteur que les boutons de coin, une pièce dessinée et le nombre. Elle compte
 * en douceur quand on gagne (ou dépense) des pièces. Rien à toucher : elle laisse passer le doigt.
 */
export function PastillePieces({ pieces, mouvementReduit }: Props) {
  const [affiche, setAffiche] = useState(pieces);
  // Petit rebond de la pièce à chaque gain (compté pendant le rendu, pas dans un effet).
  const [precedent, setPrecedent] = useState(pieces);
  const [rebond, setRebond] = useState(0);
  if (pieces !== precedent) {
    setPrecedent(pieces);
    if (pieces > precedent && !mouvementReduit) setRebond((r) => r + 1);
  }
  const depuis = useRef(pieces);

  useEffect(() => {
    if (pieces === depuis.current) return;
    const de = depuis.current;
    const duree = mouvementReduit ? 0 : DUREE_COMPTAGE_MS;
    const debut = performance.now();
    let id = 0;
    const pas = (t: number) => {
      const p = duree === 0 ? 1 : (t - debut) / duree;
      const v = valeurComptee(de, pieces, p);
      depuis.current = v;
      setAffiche(v);
      if (p < 1) id = requestAnimationFrame(pas);
    };
    id = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(id);
  }, [pieces, mouvementReduit]);

  // Mouvements réduits : le vrai nombre, tout de suite.
  const nombre = mouvementReduit ? pieces : affiche;

  return (
    <div
      className="pastille-pieces"
      data-testid="pastille-pieces"
      data-pieces={pieces}
      data-evite-menu=""
      role="status"
      aria-label={remplir(TEXTES_MARCHE.libelles.pieces, { n: pieces })}
    >
      <span
        key={rebond}
        className={rebond > 0 ? 'pastille-piece rebondit' : 'pastille-piece'}
        aria-hidden="true"
      >
        <Illustration emoji={ICONES_MARCHE.piece} />
      </span>
      <span className="pastille-nombre" aria-hidden="true">
        {nombre}
      </span>
    </div>
  );
}
