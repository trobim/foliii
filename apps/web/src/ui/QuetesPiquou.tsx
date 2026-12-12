import { TEXTES_MARCHE } from '@foliii/content';
import type { NiveauJoueur, QueteEnCours } from '@foliii/game-core';
import { ICONES_MARCHE, Illustration } from './Illustrations';
import { remplir } from './textes';

const L = TEXTES_MARCHE.libelles;

/** Largeur de la barre d'XP, en % (pleine au dernier niveau). */
export function pourcentXp(n: NiveauJoueur): number {
  if (n.xpPourSuivant === null || n.xpPourSuivant <= 0) return 100;
  return Math.round(Math.min(100, Math.max(0, (n.xpDansNiveau / n.xpPourSuivant) * 100)));
}

interface Props {
  /** `niveauDe(ferme.xp)`. */
  niveau: NiveauJoueur;
  /** `queteEnCours(ferme)` (`null` : toutes les quêtes « premiers pas » sont faites). */
  quete: QueteEnCours | null;
  /** « Ma récompense ! » (quête finie pendant que la carte est ouverte). */
  onRecompense: () => void;
}

/**
 * Haut de la carte de Piquou : le niveau avec sa barre d'XP, puis la quête en cours (une à la
 * fois) avec sa progression « 2/3 » et sa récompense. Les quêtes et les chiffres viennent de
 * game-core (`niveauDe`, `queteEnCours`) : rien n'est calculé ici.
 */
export function ProgressionPiquou({ niveau, quete, onRecompense }: Props) {
  const xpMax = niveau.xpPourSuivant;
  const texteXp =
    xpMax === null
      ? remplir(L.xp, { n: niveau.xpDansNiveau })
      : `${niveau.xpDansNiveau} / ${remplir(L.xp, { n: xpMax })}`;
  return (
    <div className="progression-piquou" data-testid="progression-piquou">
      <div className="niveau-ligne">
        <span className="niveau-badge">
          <Illustration emoji={ICONES_MARCHE.etoile} classe="niveau-etoile" />
          <span className="niveau-nombre">{remplir(L.niveau, { n: niveau.niveau })}</span>
        </span>
        <span
          className="xp-barre"
          role="meter"
          aria-label={remplir(L.niveau, { n: niveau.niveau })}
          aria-valuemin={0}
          aria-valuemax={xpMax ?? niveau.xpDansNiveau}
          aria-valuenow={niveau.xpDansNiveau}
          aria-valuetext={texteXp}
        >
          <span className="xp-rempli" style={{ width: `${pourcentXp(niveau)}%` }} />
        </span>
        <span className="xp-texte" aria-hidden="true">
          {texteXp}
        </span>
      </div>

      {quete ? (
        <section
          className={quete.finie ? 'quete quete-finie' : 'quete'}
          aria-label={quete.finie ? L.queteFinie : L.queteEnCours}
          data-testid="quete"
        >
          <p className="quete-titre">{quete.finie ? L.queteFinie : L.queteEnCours}</p>
          <p className="quete-consigne">{quete.quete.consigne}</p>
          <div className="quete-bas">
            <span className="quete-progres" data-testid="quete-progres">
              <span className="quete-points" aria-hidden="true">
                {Array.from({ length: quete.quete.nombre }, (_, i) => (
                  <span key={i} className={i < quete.progres ? 'point plein' : 'point'} />
                ))}
              </span>
              {`${quete.progres}/${quete.quete.nombre}`}
            </span>
            <span className="quete-recompense">
              <Illustration emoji={ICONES_MARCHE.piece} classe="quete-piece" />
              {`+${quete.quete.pieces}`}
            </span>
          </div>
          {quete.finie && (
            <button type="button" className="bouton quete-bouton" onClick={onRecompense}>
              {L.recupererRecompense}
            </button>
          )}
        </section>
      ) : (
        <p className="quete quete-toutes">{L.toutesQuetesFinies}</p>
      )}
    </div>
  );
}
