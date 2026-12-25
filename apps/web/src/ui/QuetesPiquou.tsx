import { REGLES_QUETES_DU_JOUR, TEXTES_MARCHE, type QueteDuJourId } from '@foliii/content';
import type { NiveauJoueur, QueteDuJourEnCours, QueteEnCours } from '@foliii/game-core';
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
  /** `quetesDuJourEnCours(ferme)` : vide tant que les premiers pas ne sont pas finis. */
  quetesDuJour?: readonly QueteDuJourEnCours[];
  /** « Ma récompense ! » d'une quête du jour finie. */
  onRecompenseDuJour?: (quete: QueteDuJourId) => void;
  /** Faux : pas de ligne du niveau (la carte de Piquou l'a dans sa tuile « Niveau »). */
  avecNiveau?: boolean;
  /**
   * Faux : pas de bouton « Ma récompense ! » (la carte de Piquou a son « Prendre » dans
   * « Quoi de neuf ? »).
   */
  avecBoutons?: boolean;
}

/** Les points d'avancement « ●●○ » et « 2/3 ». */
function Progres({ progres, nombre }: { progres: number; nombre: number }) {
  return (
    <span className="quete-progres" data-testid="quete-progres">
      <span className="quete-points" aria-hidden="true">
        {Array.from({ length: nombre }, (_, i) => (
          <span key={i} className={i < progres ? 'point plein' : 'point'} />
        ))}
      </span>
      {`${progres}/${nombre}`}
    </span>
  );
}

/**
 * Les 3 quêtes du jour, une ligne chacune : consigne, avancement, pièces, puis « Ma récompense ! »
 * quand elle est finie, ou « Reçue » une fois prise. En bas, le bonus des 3.
 */
function QuetesDuJour({
  quetes,
  onRecompense,
  avecBoutons,
}: {
  quetes: readonly QueteDuJourEnCours[];
  onRecompense: (quete: QueteDuJourId) => void;
  avecBoutons: boolean;
}) {
  const toutes = quetes.every((q) => q.recue);
  return (
    <section
      className="quete quetes-du-jour"
      aria-label={L.quetesDuJour}
      data-testid="quetes-du-jour"
    >
      <p className="quete-titre">{L.quetesDuJour}</p>
      <ul className="quetes-du-jour-liste">
        {quetes.map((q) => {
          const classe = q.recue
            ? 'quete-du-jour recue'
            : q.finie
              ? 'quete-du-jour finie'
              : 'quete-du-jour';
          return (
            <li key={q.quete.id} className={classe} data-testid={`quete-du-jour-${q.quete.id}`}>
              <p className="quete-consigne">{q.quete.consigne}</p>
              <div className="quete-bas">
                <Progres progres={q.progres} nombre={q.quete.nombre} />
                {q.recue ? (
                  <span className="quete-recue">{L.recue}</span>
                ) : (
                  <span className="quete-recompense">
                    <Illustration emoji={ICONES_MARCHE.piece} classe="quete-piece" />
                    {`+${q.quete.pieces}`}
                  </span>
                )}
              </div>
              {avecBoutons && q.finie && !q.recue && (
                <button
                  type="button"
                  className="bouton quete-bouton"
                  onClick={() => onRecompense(q.quete.id)}
                >
                  {L.recupererRecompense}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className={toutes ? 'quete-bonus recue' : 'quete-bonus'}>
        <Illustration emoji={ICONES_MARCHE.piece} classe="quete-piece" />
        {remplir(L.bonusDuJour, { n: REGLES_QUETES_DU_JOUR.bonus.pieces })}
        <Illustration emoji={ICONES_MARCHE.champignon} classe="quete-piece" />
      </p>
    </section>
  );
}

/**
 * Haut de la carte de Piquou : le niveau avec sa barre d'XP, puis la quête en cours (une à la
 * fois) avec sa progression « 2/3 » et sa récompense ; les premiers pas finis, les 3 quêtes du
 * jour. Les quêtes et les chiffres viennent de
 * game-core (`niveauDe`, `queteEnCours`) : rien n'est calculé ici.
 */
export function ProgressionPiquou({
  niveau,
  quete,
  onRecompense,
  quetesDuJour = [],
  onRecompenseDuJour = () => {},
  avecNiveau = true,
  avecBoutons = true,
}: Props) {
  const xpMax = niveau.xpPourSuivant;
  const texteXp =
    xpMax === null
      ? remplir(L.xp, { n: niveau.xpDansNiveau })
      : `${niveau.xpDansNiveau} / ${remplir(L.xp, { n: xpMax })}`;
  return (
    <div className="progression-piquou" data-testid="progression-piquou">
      {avecNiveau && (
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
      )}

      {quete ? (
        <section
          className={quete.finie ? 'quete quete-finie' : 'quete'}
          aria-label={quete.finie ? L.queteFinie : L.queteEnCours}
          data-testid="quete"
        >
          <p className="quete-titre">{quete.finie ? L.queteFinie : L.queteEnCours}</p>
          <p className="quete-consigne">{quete.quete.consigne}</p>
          <div className="quete-bas">
            <Progres progres={quete.progres} nombre={quete.quete.nombre} />
            <span className="quete-recompense">
              <Illustration emoji={ICONES_MARCHE.piece} classe="quete-piece" />
              {`+${quete.quete.pieces}`}
            </span>
          </div>
          {avecBoutons && quete.finie && (
            <button type="button" className="bouton quete-bouton" onClick={onRecompense}>
              {L.recupererRecompense}
            </button>
          )}
        </section>
      ) : quetesDuJour.length > 0 ? (
        <QuetesDuJour
          quetes={quetesDuJour}
          onRecompense={onRecompenseDuJour}
          avecBoutons={avecBoutons}
        />
      ) : (
        <p className="quete quete-toutes">{L.toutesQuetesFinies}</p>
      )}
    </div>
  );
}
