import { ICONES_NEIGE, Illustration } from './Illustrations';
import { texteAdoptions } from './neige';

/**
 * Durée du voyage par la porte de glace (ms), à garder d'accord avec style.css (.voyage-neige) :
 * le voile de neige monte, l'autre île apparaît derrière à mi-chemin, puis le voile s'en va.
 * Doux et rapide ; en mouvements réduits, on passe d'une île à l'autre sans voile.
 */
export const DUREE_VOYAGE_MS = 700;

/** Le voile de neige du voyage (décoratif : la ligne de réaction dit où on va). */
export function VoyageNeige() {
  return (
    <div className="voyage-neige" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={`voyage-flocon voyage-flocon-${i}`}>
          <Illustration emoji={ICONES_NEIGE.flocon} />
        </span>
      ))}
    </div>
  );
}

/**
 * La petite fête quand un Givre (ou Poupi) vient à la ferme : des flocons jaillissent autour de
 * lui puis retombent (décoratif, coupé en mouvements réduits ; le son et le texte restent).
 */
export function FeteNeige({ point }: { point: { x: number; y: number } | null }) {
  return (
    <div
      className="fete-neige"
      aria-hidden="true"
      style={point ? { left: `${point.x}px`, top: `${point.y}px` } : undefined}
    >
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className="fete-flocon" style={{ rotate: `${i * 36}deg` }}>
          <Illustration emoji={ICONES_NEIGE.flocon} />
        </span>
      ))}
    </div>
  );
}

/**
 * Au Mont Givre, dans la barre du haut : les Givre qui peuvent encore venir maintenant (flocon et
 * nombre ; le lecteur d'écran lit « Givre aujourd'hui : 2 »). Rien à toucher.
 */
export function PastilleAdoptions({ stock }: { stock: number }) {
  return (
    <div
      className={stock > 0 ? 'pastille-adoptions' : 'pastille-adoptions vide'}
      data-testid="adoptions-neige"
      role="status"
      aria-label={texteAdoptions(stock)}
    >
      <span className="pastille-adoptions-flocon" aria-hidden="true">
        <Illustration emoji={ICONES_NEIGE.flocon} />
      </span>
      <span className="pastille-adoptions-nombre" aria-hidden="true">
        {stock}
      </span>
    </div>
  );
}
