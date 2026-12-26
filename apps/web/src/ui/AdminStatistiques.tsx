import { useEffect, useState } from 'react';
import { echecsPourBloquer, JEUX, STATISTIQUES, TEXTES } from '@foliii/content';
import { MONDES_METAL, type Statistiques } from '@foliii/protocol';
import { Choix } from './AdminCadeaux';
import type { Api } from './api';
import { texteErreur, type ErreurCompte } from './Compte';
import { IconeJeu } from './portail/IconeJeu';
import { remplir } from './textes';

const A = TEXTES.compte.admin;
const S = A.statistiques;
type Jours = (typeof STATISTIQUES.jours)[number];

/** « Niveau 4 », ou « Monde 2, niveau 3 » dans Popcorn Metal, qui range ses niveaux par nom. */
export function nomNiveau(jeu: string, niveau: string): string {
  if (jeu !== 'metal') return remplir(S.niveau, { n: niveau });
  const monde = MONDES_METAL.findIndex((m) => m.some((n) => n === niveau));
  // Un niveau retiré du jeu depuis.
  if (monde < 0) return niveau;
  const n = MONDES_METAL[monde]!.findIndex((x) => x === niveau) + 1;
  return remplir(S.mondeNiveau, { monde: monde + 1, n });
}

/** Qui vient, dans quels jeux, et où l'on bloque : des nombres seulement. */
export function VoirStatistiques({
  api,
  attente,
}: {
  api: Pick<Api, 'statistiques'>;
  /** Montré tant que rien n'est lu. */
  attente: React.ReactNode;
}) {
  const [jours, setJours] = useState<Jours>(STATISTIQUES.jours[0]);
  const [lues, setLues] = useState<Statistiques | null>(null);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  useEffect(() => {
    let actif = true;
    void api.statistiques(jours).then((r) => {
      if (!actif) return;
      setLues(r.ok ? r.donnees : null);
      setErreur(r.ok ? null : r.erreur);
    });
    return () => {
      actif = false;
    };
  }, [api, jours]);

  return (
    <div className="admin-section" data-testid="admin-statistiques">
      <Choix
        nom={S.titre}
        valeur={jours}
        options={STATISTIQUES.jours.map((v) => ({ v, texte: remplir(S.jours, { n: v }) }))}
        onChoisir={setJours}
      />
      <p className="compte-erreur" role="alert">
        {erreur ? texteErreur(erreur) : ''}
      </p>
      {!lues && !erreur && attente}
      {lues && (
        <>
          <dl className="stats-totaux">
            {[
              [lues.joueurs, S.venus],
              [lues.gagnes, S.gagnes],
            ].map(([n, quoi]) => (
              <div key={quoi}>
                <dt>{remplir(String(quoi), { n: Number(n) })}</dt>
                <dd>{n}</dd>
              </div>
            ))}
          </dl>
          <h3 className="admin-sous-titre">{S.parJeu}</h3>
          <ul className="stats-jeux">
            {JEUX.map(({ id, nom }) => {
              const n = lues.jeux[id] ?? 0;
              return (
                <li key={id}>
                  <IconeJeu jeu={id} classe="" nom={nom} />
                  <span className="stats-barre">
                    <span style={{ width: `${(100 * n) / Math.max(1, lues.joueurs)}%` }} />
                  </span>
                  <strong>{n}</strong>
                </li>
              );
            })}
          </ul>
          <h3 className="admin-sous-titre">{S.bloques}</h3>
          {lues.bloques.length === 0 && <p className="admin-vide">{S.personne}</p>}
          <ul className="admin-liste">
            {lues.bloques.map((b) => (
              <li key={`${b.jeu} ${b.niveau}`} className="stats-bloque">
                <IconeJeu jeu={b.jeu} classe="" nom={JEUX.find((j) => j.id === b.jeu)?.nom ?? ''} />
                <span>
                  <strong>{nomNiveau(b.jeu, b.niveau)}</strong>
                  <span className="admin-date">
                    {remplir(S.rate, {
                      n: b.bloques,
                      total: b.joueurs,
                      fois: echecsPourBloquer(b.jeu),
                    })}
                  </span>
                  {b.pasGagne > 0 && (
                    <span className="admin-date">{remplir(S.pasGagne, { n: b.pasGagne })}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
