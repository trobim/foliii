import { useEffect, useState } from 'react';
import { JEUX, TEXTES } from '@foliii/content';
import { clePseudo, type Sauvegardes } from '@foliii/protocol';
import type { Api } from './api';
import { texteErreur, type ErreurCompte } from './Compte';
import { dateCourte, depuisQuandSeul } from './dates';
import { IconeJeu } from './portail/IconeJeu';
import { remplir } from './textes';

const A = TEXTES.compte.admin;
const R = A.retourArriere;
const E = A.effacer;

interface JoueurChoisi {
  id: string;
  pseudo: string;
}

const nomJeu = (id: 'farm' | 'metal') => JEUX.find((j) => j.id === id)?.nom ?? '';

/** La ferme d'un joueur telle qu'elle était un autre jour, et ses parties de Metal effacées. */
export function RevenirEnArriere({
  api,
  joueur,
  attente,
}: {
  api: Pick<Api, 'listerSauvegardes' | 'rendreSauvegarde'>;
  joueur: JoueurChoisi;
  attente: React.ReactNode;
}) {
  const [lues, setLues] = useState<Sauvegardes | null>(null);
  const [version, setVersion] = useState(0);
  /** Un deuxième appui sur le même bouton confirme. */
  const [sur, setSur] = useState<number | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [fait, setFait] = useState(false);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  useEffect(() => {
    let actif = true;
    void api.listerSauvegardes(joueur.id).then((r) => {
      if (!actif) return;
      if (r.ok) setLues(r.donnees);
      else setErreur(r.erreur);
    });
    return () => {
      actif = false;
    };
  }, [api, joueur.id, version]);

  const rendre = async (id: number) => {
    setSur(null);
    setFait(false);
    setErreur(null);
    setEnvoi(true);
    const r = await api.rendreSauvegarde(joueur.id, id);
    setEnvoi(false);
    setFait(r.ok);
    if (!r.ok) setErreur(r.erreur);
    setVersion((v) => v + 1);
  };
  const ligne = (id: number, faiteLe: string, detail: string) => (
    <li key={id} className="admin-joueur">
      <span className="admin-joueur-nom">
        {depuisQuandSeul(faiteLe)}
        <span className="admin-date">
          {dateCourte(faiteLe)} · {detail}
        </span>
      </span>
      <button
        type="button"
        className="bouton dialogue-bouton secondaire admin-separer"
        disabled={envoi}
        onClick={(e) => {
          if (sur !== id) setSur(id);
          // Le deuxième clic d'un double-clic ne confirme rien.
          else if (e.detail < 2) void rendre(id);
        }}
      >
        {sur === id ? A.amis.sur : R.rendre}
      </button>
    </li>
  );

  return (
    <div className="admin-section" data-testid="admin-revenir">
      <p className="admin-vide" role="status">
        {fait ? R.fait : ''}
      </p>
      <p className="compte-erreur" role="alert">
        {erreur ? texteErreur(erreur) : ''}
      </p>
      {!lues && !erreur && attente}
      {lues && (
        <>
          <h3 className="admin-jeu">
            <IconeJeu jeu="farm" classe="" nom="" />
            <span className="admin-joueur-nom">
              {nomJeu('farm')}
              {lues.ferme.niveau !== null && (
                <span className="admin-date">
                  {remplir(R.maintenant, { n: lues.ferme.niveau })}
                </span>
              )}
            </span>
          </h3>
          <ul className="admin-liste">
            {lues.ferme.jours.map((j) =>
              ligne(j.id, j.faiteLe, remplir(R.niveau, { n: j.niveau })),
            )}
          </ul>
          <p className="admin-vide">{lues.ferme.jours.length > 0 ? R.gardee : R.aucunJour}</p>
          <h3 className="admin-jeu">
            <IconeJeu jeu="metal" classe="" nom="" />
            <span className="admin-joueur-nom">
              {nomJeu('metal')}
              <span className="admin-date">
                {lues.metal.length > 0 ? R.effacees : R.aucuneEffacee}
              </span>
            </span>
          </h3>
          <ul className="admin-liste">
            {lues.metal.map((p) =>
              ligne(
                p.id,
                p.faiteLe,
                `${p.finis} ${remplir(A.statistiques.gagnes, { n: p.finis })}`,
              ),
            )}
          </ul>
          <p className="admin-vide">{R.autres}</p>
        </>
      )}
    </div>
  );
}

/** Effacer un compte pour de bon : il faut recopier le pseudo. */
export function EffacerJoueur({
  api,
  joueur,
  onAnnuler,
  onEfface,
}: {
  api: Pick<Api, 'effacerJoueur'>;
  joueur: JoueurChoisi;
  onAnnuler: () => void;
  onEfface: () => void;
}) {
  const [pseudo, setPseudo] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  const effacer = async () => {
    setEnvoi(true);
    setErreur(null);
    const r = await api.effacerJoueur(joueur.id, pseudo.trim());
    setEnvoi(false);
    if (r.ok) onEfface();
    else setErreur(r.erreur);
  };
  return (
    <form
      className="admin-section"
      data-testid="admin-effacer"
      onSubmit={(e) => {
        e.preventDefault();
        void effacer();
      }}
    >
      <p className="dialogue-texte">
        {E.quoi} <strong>{E.definitif}</strong>
      </p>
      <label className="admin-champ">
        <span className="admin-sous-titre">{E.confirmer}</span>
        <input
          className="champ-saisie"
          value={pseudo}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(e) => setPseudo(e.target.value)}
        />
      </label>
      <p className="compte-erreur" role="alert">
        {erreur ? texteErreur(erreur) : ''}
      </p>
      <button
        type="submit"
        className="bouton dialogue-bouton admin-principal admin-effacer"
        disabled={envoi || clePseudo(pseudo) !== clePseudo(joueur.pseudo)}
        aria-busy={envoi}
      >
        {E.pourDeBon}
      </button>
      <button
        type="button"
        className="bouton dialogue-bouton secondaire admin-principal"
        onClick={onAnnuler}
      >
        {A.effacer.annuler}
      </button>
    </form>
  );
}
