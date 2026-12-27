import { lazy, Suspense, useEffect, useState } from 'react';
import { TEXTES, TEXTES_INVITATION, TEXTES_PARENTS } from '@foliii/content';
import { copier } from './AdminInviter';
import type { Api } from './api';
import { texteErreur, type ErreurCompte } from './Compte';
import { IconeCommune } from './Icones';
import { lienParents } from './parents/lien';
import { remplir } from './textes';

const T = TEXTES_PARENTS;
const I = TEXTES_INVITATION;

const CodeQr = lazy(() => import('./AdminQr').then((m) => ({ default: m.CodeQr })));

/** Le lien privé de la page des parents d'un joueur : le créer, l'envoyer, le couper. */
export function LienDesParents({
  api,
  joueur,
  attente,
}: {
  api: Pick<Api, 'lienParents' | 'creerLienParents' | 'couperLienParents'>;
  joueur: { id: string; pseudo: string };
  attente: React.ReactNode;
}) {
  /** `undefined` : pas encore lu. */
  const [jeton, setJeton] = useState<string | null | undefined>(undefined);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [sur, setSur] = useState(false);
  const [copie, setCopie] = useState(false);
  useEffect(() => {
    let actif = true;
    void api.lienParents(joueur.id).then((r) => {
      if (!actif) return;
      if (r.ok) setJeton(r.donnees.jeton);
      else setErreur(r.erreur);
    });
    return () => {
      actif = false;
    };
  }, [api, joueur.id]);

  const creer = async () => {
    setEnvoi(true);
    setErreur(null);
    const r = await api.creerLienParents(joueur.id);
    setEnvoi(false);
    if (r.ok) setJeton(r.donnees.jeton);
    else setErreur(r.erreur);
  };
  const couper = async () => {
    setSur(false);
    setEnvoi(true);
    setErreur(null);
    const r = await api.couperLienParents(joueur.id);
    setEnvoi(false);
    setCopie(false);
    if (r.ok) setJeton(r.donnees.jeton);
    else setErreur(r.erreur);
  };

  const lien = jeton ? lienParents(jeton) : '';
  const message = remplir(T.message, { pseudo: joueur.pseudo, lien });
  const partage = typeof navigator.share === 'function';
  return (
    <div className="admin-section admin-invitation" data-testid="admin-parents">
      {jeton === undefined && !erreur && attente}
      {jeton === null && (
        <>
          <p className="dialogue-texte">{T.creerAide}</p>
          <button
            type="button"
            className="bouton dialogue-bouton principal admin-principal"
            disabled={envoi}
            onClick={() => void creer()}
          >
            {T.creer}
          </button>
        </>
      )}
      {jeton && (
        <>
          <div className="admin-code">
            <Suspense fallback={<span className="admin-qr" />}>
              <CodeQr texte={lien} nom={T.lien} />
            </Suspense>
            <span className="admin-date">{T.scanner}</span>
          </div>
          {partage && (
            <button
              type="button"
              className="bouton dialogue-bouton principal admin-principal"
              // Fermer le menu du téléphone sans envoyer n'est pas une erreur.
              onClick={() => void navigator.share({ text: message }).catch(() => undefined)}
            >
              <IconeCommune nom="partager" classe="reglage-icone" />
              {I.groupes.envoyer}
            </button>
          )}
          <button
            type="button"
            className={`bouton dialogue-bouton admin-principal ${partage ? 'secondaire' : 'principal'}`}
            onClick={() => void copier(message).then(setCopie)}
          >
            {I.copier}
          </button>
          <p className="champ-aide admin-centre" role="status">
            {copie ? I.copie : ''}
          </p>
          <p className="champ-aide">{remplir(T.lienAide, { pseudo: joueur.pseudo })}</p>
          <button
            type="button"
            className="bouton dialogue-bouton secondaire admin-principal"
            disabled={envoi}
            // Le deuxième clic d'un double-clic ne confirme rien.
            onClick={(e) => (sur ? e.detail < 2 && void couper() : setSur(true))}
          >
            {sur ? TEXTES.compte.admin.amis.sur : T.couper}
          </button>
          <p className="champ-aide">{T.couperAide}</p>
        </>
      )}
      <p className="compte-erreur" role="alert">
        {erreur ? texteErreur(erreur) : ''}
      </p>
    </div>
  );
}
