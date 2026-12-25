import type { MondeAventureId } from '@foliii/content';
import { ICONES_NEIGE, Illustration } from './Illustrations';
import { EMBLEMES, texteAdoptionsMonde } from './mondes';
import { texteAdoptions } from './neige';

/** Le dessin d'un monde ; sans monde, le flocon du Mont Givre. */
const embleme = (monde: MondeAventureId | null) => (monde ? EMBLEMES[monde] : ICONES_NEIGE.flocon);

/**
 * Durée du voyage par la porte de glace (ms), à garder d'accord avec style.css (.voyage-neige) :
 * le voile de neige monte, l'autre île apparaît derrière à mi-chemin, puis le voile s'en va.
 * Doux et rapide ; en mouvements réduits, on passe d'une île à l'autre sans voile.
 */
export const DUREE_VOYAGE_MS = 700;

/**
 * Le voile du voyage (décoratif : la ligne de réaction dit où on va) : neige et flocons, ou les
 * couleurs et le dessin du monde `monde`.
 */
export function VoyageNeige({ monde = null }: { monde?: MondeAventureId | null }) {
  return (
    <div className={monde ? `voyage-neige voyage-${monde}` : 'voyage-neige'} aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={`voyage-flocon voyage-flocon-${i}`}>
          <Illustration emoji={embleme(monde)} />
        </span>
      ))}
    </div>
  );
}

/**
 * La petite fête quand un Givre (ou Poupi) vient à la ferme : des flocons jaillissent autour de
 * lui puis retombent (décoratif, coupé en mouvements réduits ; le son et le texte restent).
 */
export function FeteNeige({
  point,
  monde = null,
}: {
  point: { x: number; y: number } | null;
  monde?: MondeAventureId | null;
}) {
  return (
    <div
      className="fete-neige"
      aria-hidden="true"
      style={point ? { left: `${point.x}px`, top: `${point.y}px` } : undefined}
    >
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className="fete-flocon" style={{ rotate: `${i * 36}deg` }}>
          <Illustration emoji={embleme(monde)} />
        </span>
      ))}
    </div>
  );
}

/**
 * Au Mont Givre, dans la barre du haut : les Givre qui peuvent encore venir maintenant (flocon et
 * nombre ; le lecteur d'écran lit « Givre aujourd'hui : 2 »). Rien à toucher.
 */
export function PastilleAdoptions({
  stock,
  monde = null,
}: {
  stock: number;
  monde?: MondeAventureId | null;
}) {
  return (
    <div
      className={stock > 0 ? 'pastille-adoptions' : 'pastille-adoptions vide'}
      data-testid="adoptions-neige"
      role="status"
      aria-label={monde ? texteAdoptionsMonde(monde, stock) : texteAdoptions(stock)}
    >
      <span className="pastille-adoptions-flocon" aria-hidden="true">
        <Illustration emoji={embleme(monde)} />
      </span>
      <span className="pastille-adoptions-nombre" aria-hidden="true">
        {stock}
      </span>
    </div>
  );
}
