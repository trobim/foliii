import { TEXTES_MARCHE } from '@foliii/content';
import type { NiveauJoueur } from '@foliii/game-core';
import { ICONES_MARCHE, Illustration } from './Illustrations';
import { pourcentXp } from './QuetesPiquou';
import { remplir } from './textes';

const L = TEXTES_MARCHE.libelles;

/**
 * Ligne du niveau dans la barre du haut, toujours affichée (demande de Fabio, 12 décembre 2026) :
 * l'étoile et le numéro du niveau au début, la barre d'XP fine et longue, l'XP à la fin.
 * Rien à toucher : elle laisse passer le doigt (la carte de Piquou donne le détail).
 */
export function BarreNiveau({ niveau }: { niveau: NiveauJoueur }) {
  const xpMax = niveau.xpPourSuivant;
  const texteXp =
    xpMax === null
      ? remplir(L.xp, { n: niveau.xpDansNiveau })
      : `${niveau.xpDansNiveau} / ${remplir(L.xp, { n: xpMax })}`;
  return (
    <div
      className="barre-niveau"
      data-testid="barre-niveau"
      data-evite-menu=""
      role="meter"
      aria-label={remplir(L.niveau, { n: niveau.niveau })}
      aria-valuemin={0}
      aria-valuemax={xpMax ?? niveau.xpDansNiveau}
      aria-valuenow={niveau.xpDansNiveau}
      aria-valuetext={texteXp}
    >
      <span className="barre-niveau-etoile" aria-hidden="true">
        <Illustration emoji={ICONES_MARCHE.etoile} />
      </span>
      <span className="barre-niveau-nombre" aria-hidden="true">
        {niveau.niveau}
      </span>
      <span className="barre-niveau-piste" aria-hidden="true">
        <span className="xp-rempli" style={{ width: `${pourcentXp(niveau)}%` }} />
      </span>
      <span className="barre-niveau-xp" aria-hidden="true">
        {texteXp}
      </span>
    </div>
  );
}
