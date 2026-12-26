import { useEffect, useState } from 'react';
import { ANNONCE, JEUX, TEXTES, type JeuId } from '@foliii/content';
import {
  AccesJeuSchema,
  ANNONCE_MAX_CARACTERES,
  type AccesJeu,
  type AnnonceAdmin,
} from '@foliii/protocol';
import { Choix } from './AdminCadeaux';
import type { Api } from './api';
import { texteErreur, type ErreurCompte } from './Compte';
import { dateCourte } from './dates';
import { Annonce } from './portail/Annonce';
import { IconeJeu } from './portail/IconeJeu';
import { remplir } from './textes';

const A = TEXTES.compte.admin;
const N = A.nouvelles;

/** Une nouvelle pour tous, en haut de la page des jeux : une seule à la fois. */
export function Nouvelles({
  api,
}: {
  api: Pick<Api, 'lireAnnonce' | 'publierAnnonce' | 'retirerAnnonce'>;
}) {
  const [enLigne, setEnLigne] = useState<AnnonceAdmin['annonce']>(null);
  const [texte, setTexte] = useState('');
  const [jours, setJours] = useState<(typeof ANNONCE.jours)[number]>(ANNONCE.jours[1]);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  useEffect(() => {
    let actif = true;
    void api.lireAnnonce().then((r) => {
      if (!actif) return;
      if (r.ok) setEnLigne(r.donnees.annonce);
      else setErreur(r.erreur);
    });
    return () => {
      actif = false;
    };
  }, [api]);

  const publier = async () => {
    setEnvoi(true);
    setErreur(null);
    const r = await api.publierAnnonce({ texte: texte.trim(), jours });
    setEnvoi(false);
    if (!r.ok) {
      setErreur(r.erreur);
      return;
    }
    setEnLigne(r.donnees.annonce);
    setTexte('');
  };
  const retirer = async () => {
    setEnvoi(true);
    setErreur(null);
    const r = await api.retirerAnnonce();
    setEnvoi(false);
    if (r.ok) setEnLigne(null);
    else setErreur(r.erreur);
  };

  return (
    <div className="admin-section" data-testid="admin-nouvelles">
      {enLigne && (
        <div className="admin-avis" role="status">
          <strong className="admin-avis-humeur">
            {remplir(N.enLigne, { date: dateCourte(enLigne.finitLe) })}
          </strong>
          <p className="admin-avis-texte">{enLigne.texte}</p>
          <button
            type="button"
            className="bouton dialogue-bouton secondaire"
            disabled={envoi}
            onClick={() => void retirer()}
          >
            {N.retirer}
          </button>
        </div>
      )}
      <label className="admin-champ">
        <span className="admin-sous-titre">{N.message}</span>
        <textarea
          className="champ-saisie avis-texte"
          value={texte}
          maxLength={ANNONCE_MAX_CARACTERES}
          rows={3}
          onChange={(e) => setTexte(e.target.value)}
        />
      </label>
      <h3 className="admin-sous-titre">{N.duree}</h3>
      <Choix
        nom={N.duree}
        valeur={jours}
        options={ANNONCE.jours.map((v) => ({ v, texte: remplir(N.jours, { n: v }) }))}
        onChoisir={setJours}
      />
      {texte.trim() !== '' && (
        <>
          <h3 className="admin-sous-titre">{N.apercu}</h3>
          <Annonce texte={texte.trim()} />
        </>
      )}
      <button
        type="button"
        className="bouton dialogue-bouton principal admin-principal"
        disabled={envoi || texte.trim() === ''}
        aria-busy={envoi}
        onClick={() => void publier()}
      >
        {N.publier}
      </button>
      <p className="compte-erreur" role="alert">
        {erreur ? texteErreur(erreur) : ''}
      </p>
    </div>
  );
}

/** Pour chaque jeu : ouvert à tous, aux testeurs, ou fermé. */
export function AccesDesJeux({
  api,
  attente,
}: {
  api: Pick<Api, 'lireAccesJeux' | 'reglerAccesJeu'>;
  attente: React.ReactNode;
}) {
  const [acces, setAcces] = useState<Partial<Record<string, AccesJeu>> | null>(null);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  /** Un jeu à la fois : deux réponses croisées laisseraient l'écran faux. */
  const [envoi, setEnvoi] = useState(false);
  useEffect(() => {
    let actif = true;
    void api.lireAccesJeux().then((r) => {
      if (!actif) return;
      if (r.ok) setAcces(r.donnees.acces);
      else setErreur(r.erreur);
    });
    return () => {
      actif = false;
    };
  }, [api]);

  const regler = async (jeu: JeuId, choix: AccesJeu) => {
    if (envoi) return;
    const avant = acces?.[jeu];
    setEnvoi(true);
    setErreur(null);
    setAcces((a) => ({ ...a, [jeu]: choix }));
    const r = await api.reglerAccesJeu(jeu, choix);
    setEnvoi(false);
    if (r.ok) return;
    setErreur(r.erreur);
    setAcces((a) => ({ ...a, [jeu]: avant ?? 'tous' }));
  };

  return (
    <div className="admin-section" data-testid="admin-jeux">
      <p className="admin-vide">{A.jeux.aide}</p>
      <p className="compte-erreur" role="alert">
        {erreur ? texteErreur(erreur) : ''}
      </p>
      {!acces && !erreur && attente}
      {acces && (
        <ul className="admin-liste">
          {JEUX.map(({ id, nom }) => (
            <li key={id} className="admin-avis">
              <p className="admin-jeu">
                <IconeJeu jeu={id} classe="" nom="" />
                {nom}
              </p>
              <Choix
                nom={nom}
                valeur={acces[id] ?? 'tous'}
                options={AccesJeuSchema.options.map((v) => ({ v, texte: A.jeux.acces[v] }))}
                onChoisir={(v) => void regler(id, v)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
