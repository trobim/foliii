import { TEXTES_MARCHE } from '@foliii/content';
import { IconeAmi } from './Illustrations';
import { remplir } from './textes';

interface Props {
  /** Cochons d'Inde de la ferme (bébés compris). */
  nombre: number;
  /** Places de la cabane (`capaciteCabane`). */
  places: number;
}

/**
 * Compteur de la barre du haut (demande de Fabio, 12 décembre 2026) : tête de cochon d'Inde
 * et « 6/8 ». Cabane pleine : le nombre passe en orange doux. Rien à toucher.
 */
export function CompteurCochons({ nombre, places }: Props) {
  const plein = nombre >= places;
  return (
    <div
      className={plein ? 'compteur-cochons plein' : 'compteur-cochons'}
      data-testid="compteur-cochons"
      data-evite-menu=""
      role="status"
      aria-label={remplir(TEXTES_MARCHE.libelles.cochons, { n: `${nombre} sur ${places}` })}
    >
      <span className="compteur-cochons-tete" aria-hidden="true">
        <IconeAmi id="cochon" />
      </span>
      <span className="compteur-cochons-nombre" aria-hidden="true">
        {nombre}/{places}
      </span>
    </div>
  );
}
