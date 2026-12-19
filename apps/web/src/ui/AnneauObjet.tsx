import { forwardRef, useEffect, useRef, type Ref } from 'react';
import { TEXTES_RESERVE, type ObjetId } from '@foliii/content';
import { BoutonRond } from './BoutonAction';
import { ICONES_OBJET } from './Illustrations';
import type { BoutonAnneau, IdBoutonAnneau } from './anneauObjet';
import { nomObjet } from './deplacement';

/** Écart (px) entre les centres de deux boutons, largeur d'un bouton, montée du bouton du milieu. */
export const PAS_ANNEAU = 96;
const LARGEUR_BOUTON = 88;
const MONTEE = 24;
/** Hauteur du groupe : montée, disque (64), écart (4) et libellé (24), plus le liseré. */
const HAUTEUR_ANNEAU = MONTEE + 64 + 4 + 24 + 4;

/** Centre (px, dans le groupe) du disque du bouton `i` sur `n` : en arc, le milieu plus haut. */
export function centreBouton(i: number, n: number): { x: number; y: number } {
  const milieu = (n - 1) / 2;
  const ecart = n === 1 ? 0 : Math.abs(i - milieu) / milieu;
  return { x: LARGEUR_BOUTON / 2 + i * PAS_ANNEAU, y: 32 + MONTEE * (n === 2 ? 1 : ecart) };
}

interface Props {
  objet: ObjetId;
  boutons: readonly BoutonAnneau[];
  /** « Vendre » touché une fois : il attend la confirmation (« Sûr ? »). */
  confirmeVente: boolean;
  /** Ouvert au clavier : le focus va sur le premier bouton. */
  focus: boolean;
  onBouton: (id: IdBoutonAnneau) => void;
}

/**
 * Appui long sur un objet (rendu OBJ-A-anneau) : au-dessus de l'objet soulevé, jusqu'à 3 boutons
 * ronds « jouet » en arc, icône et un mot dessous : Bouger (flèches), Vendre (pièce et « +N »),
 * Ranger (carton). Posé au-dessus de l'objet par GestePlacement (`style.transform`), entier dans
 * l'écran. « Vendre » demande un second toucher (« Sûr ? ») : vendre ne s'annule pas.
 */
export const AnneauObjet = forwardRef(function AnneauObjet(
  { objet, boutons, confirmeVente, focus, onBouton }: Props,
  ref: Ref<HTMLDivElement>,
) {
  const groupe = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (focus) groupe.current?.querySelector('button')?.focus();
  }, [focus, objet]);
  const n = boutons.length;
  const largeur = LARGEUR_BOUTON + (n - 1) * PAS_ANNEAU;
  return (
    <div
      ref={(el) => {
        groupe.current = el;
        if (typeof ref === 'function') ref(el);
        else if (ref) ref.current = el;
      }}
      className="anneau-objet"
      role="group"
      aria-label={nomObjet(objet)}
      data-testid="anneau-objet"
      data-objet={objet}
      data-evite-menu=""
      style={{ width: `${largeur}px`, height: `${HAUTEUR_ANNEAU}px` }}
    >
      {boutons.map((b, i) => {
        const { x, y } = centreBouton(i, n);
        const aConfirmer = b.id === 'vendre' && confirmeVente;
        const texte = aConfirmer ? TEXTES_RESERVE.confirmer : b.texte;
        return (
          <BoutonRond
            key={b.id}
            classe={`bouton-anneau anneau-${b.id}${aConfirmer ? ' a-confirmer' : ''}`}
            emoji={ICONES_OBJET[b.id]}
            texte={texte}
            x={x}
            y={y}
            onClick={() => onBouton(b.id)}
          >
            {b.prix && (
              // Lu avant le mot (« +30 Vendre ») : le nom accessible suit le texte vu.
              <span className="anneau-prix">{`${b.prix} `}</span>
            )}
          </BoutonRond>
        );
      })}
    </div>
  );
});
