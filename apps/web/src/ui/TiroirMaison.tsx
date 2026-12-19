import { forwardRef, useEffect, useRef, type Ref } from 'react';
import type { EtageMaison, SorteModule } from '@foliii/content';
import { IconeFermer, IconeOk } from './Icones';
import { ICONES_MAISON, ICONES_MARCHE, Illustration } from './Illustrations';
import { ligneCarte, nomEtage, TM, type CarteTiroir, type EtageTiroir } from './maisonUi';
import { TI } from './textes';

interface TiroirProps {
  cartes: readonly CarteTiroir[];
  etages: readonly EtageTiroir[];
  /** L'étage où l'on construit. */
  etage: EtageMaison;
  /** La sorte choisie (son fantôme est dans la scène), ou `null`. */
  sorte: SorteModule | null;
  onSorte: (c: CarteTiroir) => void;
  onEtage: (e: EtageTiroir) => void;
  onFermer: () => void;
}

/**
 * Le tiroir du mode construction, en bas de l'écran (aucun panneau permanent : il n'existe que
 * pendant ce mode). Une rangée d'étages (1 à 3, cadenas et niveau s'ils sont fermés), puis une
 * carte par sorte : dessin, nom, et prix, « Offert » ou cadenas avec le niveau. La croix ferme le
 * mode (la scène redevient normale).
 */
export const TiroirMaison = forwardRef(function TiroirMaison(
  { cartes, etages, etage, sorte, onSorte, onEtage, onFermer }: TiroirProps,
  ref: Ref<HTMLDivElement>,
) {
  const titre = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titre.current?.focus();
  }, []);
  return (
    <div
      ref={ref}
      className="tiroir-maison"
      role="region"
      aria-label={TM.menu.tiroir}
      data-testid="tiroir-maison"
      data-evite-menu=""
    >
      <div className="tiroir-entete">
        <h2 ref={titre} className="tiroir-titre" tabIndex={-1}>
          {TM.menu.tiroir}
        </h2>
        <button
          type="button"
          className="bouton rond fermer tiroir-fermer"
          aria-label={TI.fermer}
          onClick={onFermer}
        >
          <IconeFermer />
        </button>
      </div>
      <div className="tiroir-etages" role="group" aria-label={TM.menu.toutVoir}>
        {etages.map((e) => (
          <button
            key={e.etage}
            type="button"
            className={`bouton tiroir-etage${e.etage === etage ? ' actif' : ''}${e.ouvert ? '' : ' verrou'}`}
            aria-pressed={e.etage === etage}
            aria-disabled={!e.ouvert || undefined}
            data-etage={e.etage}
            onClick={() => onEtage(e)}
          >
            {!e.ouvert && <Illustration emoji={ICONES_MARCHE.cadenas} classe="tiroir-cadenas" />}
            {nomEtage(e.etage)}
          </button>
        ))}
      </div>
      <ul className="tiroir-cartes">
        {cartes.map((c) => {
          const ligne = ligneCarte(c);
          const choisie = c.sorte === sorte;
          return (
            <li key={c.sorte}>
              <button
                type="button"
                className={`tiroir-carte etat-${c.etat}${choisie ? ' choisie' : ''}${c.etat === 'prix' && !c.assez ? ' pas-assez' : ''}`}
                aria-pressed={choisie}
                aria-disabled={c.etat === 'verrou' || undefined}
                data-sorte={c.sorte}
                data-etat={c.etat}
                onClick={() => onSorte(c)}
              >
                <span className="tiroir-dessin">
                  <Illustration emoji={ICONES_MAISON[c.sorte]} classe="tiroir-module" />
                  {c.etat === 'verrou' && (
                    <Illustration emoji={ICONES_MARCHE.cadenas} classe="tiroir-cadenas-carte" />
                  )}
                </span>
                <span className="tiroir-nom">{c.modele.nom}</span>
                <span className="tiroir-ligne">
                  {c.etat === 'prix' && (
                    <Illustration emoji={ICONES_MARCHE.piece} classe="tiroir-piece" />
                  )}
                  {ligne}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
});

interface BarreProps {
  /** Le fantôme est sur une place acceptée : « Poser » marche. */
  valide: boolean;
  /** Le refus doux à dire sous le fantôme (sinon `null`). */
  refus: string | null;
  /** Le doigt tient le fantôme : la barre s'efface. */
  glisse: boolean;
  /** Nom accessible du fantôme (« Chambre à poser, étage 1 »). */
  nom: string;
  onPoser: () => void;
  onAnnuler: () => void;
}

/**
 * Sous le fantôme (posée par GesteModule, dans l'écran) : le refus doux s'il ne va pas, puis
 * « Annuler » et « Poser » (64 px de haut, un mot chacun), comme Tourner / OK du déplacement.
 */
export const BarreFantome = forwardRef(function BarreFantome(
  { valide, refus, glisse, nom, onPoser, onAnnuler }: BarreProps,
  ref: Ref<HTMLDivElement>,
) {
  return (
    <div
      ref={ref}
      className={glisse ? 'barre-placement barre-fantome glisse' : 'barre-placement barre-fantome'}
      role="group"
      aria-label={nom}
      data-testid="barre-fantome"
      data-valide={valide}
      data-evite-menu=""
    >
      <p className="fantome-refus" role="status" data-testid="refus-fantome">
        {refus ?? ''}
      </p>
      <div className="fantome-boutons">
        <button
          type="button"
          className="bouton dialogue-bouton secondaire bouton-placement"
          data-testid="fantome-annuler"
          onClick={onAnnuler}
        >
          {TM.menu.annuler}
        </button>
        <button
          type="button"
          className="bouton dialogue-bouton principal bouton-placement"
          data-testid="fantome-poser"
          aria-disabled={!valide || undefined}
          onClick={onPoser}
        >
          <IconeOk />
          {TM.menu.poser}
        </button>
      </div>
    </div>
  );
});
