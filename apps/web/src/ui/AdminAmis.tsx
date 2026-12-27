import { useEffect, useState } from 'react';
import { TEXTES } from '@foliii/content';
import type { AmisDuJoueur, ListeJoueurs } from '@foliii/protocol';
import type { Api } from './api';
import { texteErreur, type ErreurCompte } from './Compte';
import { AvatarJoueur } from './AvatarJoueur';

const A = TEXTES.compte.admin;

interface Props {
  api: Pick<Api, 'amisDuJoueur' | 'lierAmis' | 'delierAmis'>;
  joueur: { id: string; pseudo: string };
  joueurs: ListeJoueurs['joueurs'] | null;
  attente: React.ReactNode;
}

/** Les amis d'un joueur : en relier un tout de suite, sans demande, ou les séparer. */
export function AmisDe({ api, joueur, joueurs, attente }: Props) {
  const [amis, setAmis] = useState<AmisDuJoueur['amis'] | null>(null);
  const [choisi, setChoisi] = useState('');
  /** Séparer demande un deuxième appui sur le même bouton. */
  const [sur, setSur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let actif = true;
    void api.amisDuJoueur(joueur.id).then((r) => {
      if (!actif) return;
      if (r.ok) setAmis(r.donnees.amis);
      else setErreur(r.erreur);
    });
    return () => {
      actif = false;
    };
  }, [api, joueur.id, version]);

  const faire = async (appel: ReturnType<Api['lierAmis']>) => {
    setEnvoi(true);
    setErreur(null);
    const r = await appel;
    setEnvoi(false);
    setSur(null);
    if (r.ok) setChoisi('');
    else setErreur(r.erreur);
    setVersion((v) => v + 1);
  };
  const dejaAmis = new Set(amis?.filter((a) => a.accepte).map((a) => a.id));
  const autres = joueurs
    ?.filter((j) => j.id !== joueur.id && !dejaAmis.has(j.id))
    .sort((x, y) => x.pseudo.localeCompare(y.pseudo));

  return (
    <div className="admin-section" data-testid="admin-amis">
      <div className="admin-chercher admin-relier">
        <select
          className="champ-saisie"
          aria-label={A.choisir}
          value={choisi}
          onChange={(e) => setChoisi(e.target.value)}
        >
          <option value="" disabled>
            {A.choisir}
          </option>
          {autres?.map((j) => (
            <option key={j.id} value={j.id}>
              {j.pseudo}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="bouton dialogue-bouton principal admin-inviter"
          disabled={envoi || choisi === ''}
          onClick={() => void faire(api.lierAmis(joueur.id, choisi))}
        >
          {A.amis.relier}
        </button>
      </div>
      <p className="compte-erreur" role="alert">
        {erreur ? texteErreur(erreur) : ''}
      </p>
      {!amis && !erreur && attente}
      {amis?.length === 0 && <p className="admin-vide">{A.amis.aucun}</p>}
      <ul className="admin-liste">
        {amis?.map((a) => (
          <li key={a.id} className="admin-joueur">
            <AvatarJoueur avatar={a.avatar} />
            <span className="admin-joueur-nom">
              {a.pseudo}
              {!a.accepte && <span className="admin-date">{A.amis.attend}</span>}
            </span>
            <button
              type="button"
              className="bouton dialogue-bouton secondaire admin-separer"
              disabled={envoi}
              onClick={(e) => {
                if (sur !== a.id) setSur(a.id);
                // Le deuxième clic d'un double-clic ne confirme rien.
                else if (e.detail < 2) void faire(api.delierAmis(joueur.id, a.id));
              }}
            >
              {sur === a.id ? A.amis.sur : A.amis.separer}
              <span className="masque"> {a.pseudo}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
