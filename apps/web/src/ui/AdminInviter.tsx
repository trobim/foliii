import { useEffect, useRef, useState } from 'react';
import { COMPTE, MESSAGE_INVITATION, TEXTES_INVITATION } from '@foliii/content';
import { langue, LANGUES, NOMS_LANGUES, type Dictionnaire, type Langue } from '@foliii/langues';
import { Choix } from './AdminCadeaux';
import { IconeCommune } from './Icones';
import { lienInvitation } from './portail/invitation';
import { remplir } from './textes';

const T = TEXTES_INVITATION;
const JOURS = { jours: COMPTE.invitationJours };

/** Les textes communs des autres langues, chargés seulement si l'admin les choisit. */
const DICTIONNAIRES = import.meta.glob<Dictionnaire>(
  '../../../../packages/langues/src/textes/*/commun.json',
  { import: 'default' },
);

export const messageInvitation = (lien: string, d: Dictionnaire): string =>
  MESSAGE_INVITATION.map((l) => remplir(d[l] ?? l, { ...JOURS, lien })).join('\n');

/** Copie dans le presse-papiers ; rend faux si le navigateur refuse. */
export async function copier(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    return false;
  }
}

/** Une invitation toute neuve : la langue du message, le message, Partager (WhatsApp, SMS…). */
export function InvitationNeuve({ code }: { code: string }) {
  const [l, setL] = useState<Langue>(langue());
  const [textes, setTextes] = useState<{ l: Langue; d: Dictionnaire } | null>(null);
  const [copie, setCopie] = useState(false);
  // « Partager » prend la suite du bouton qui a créé le code, dès qu'il peut servir.
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let actif = true;
    const lire = Object.entries(DICTIONNAIRES).find(([f]) => f.includes(`/${l}/`))?.[1];
    // Le français est la langue des clés ; un dictionnaire perdu en route laisse le français.
    void (lire ? lire().catch(() => ({})) : Promise.resolve({})).then((d) => {
      if (actif) setTextes({ l, d });
    });
    return () => {
      actif = false;
    };
  }, [l]);

  const pret = textes?.l === l;
  const ouverte = textes !== null;
  useEffect(() => {
    if (ouverte) bouton.current?.focus();
  }, [ouverte]);
  const message = messageInvitation(lienInvitation(code, l), textes?.d ?? {});
  const partage = typeof navigator.share === 'function';
  return (
    <div className="admin-section admin-invitation" data-testid="admin-code-nouveau">
      <div className="admin-code">
        <span className="admin-date">{T.nouvelle}</span>
        <code className="admin-code-texte">{code}</code>
        <span className="admin-date">{remplir(T.duree, JOURS)}</span>
      </div>
      <h3 className="admin-sous-titre">{T.langue}</h3>
      <div className="admin-langues">
        <Choix
          nom={T.langue}
          valeur={l}
          options={LANGUES.map((v) => ({ v, texte: NOMS_LANGUES[v] }))}
          onChoisir={(v) => {
            setL(v);
            setCopie(false);
          }}
        />
      </div>
      <h3 className="admin-sous-titre">{T.apercu}</h3>
      <p className="lettre-bulle lettre-admin admin-message" lang={l} aria-busy={!pret}>
        {pret ? message : ''}
      </p>
      {partage && (
        <button
          ref={bouton}
          type="button"
          className="bouton dialogue-bouton principal admin-principal"
          disabled={!pret}
          onClick={() => {
            // Fermer le menu du téléphone sans envoyer n'est pas une erreur.
            navigator.share({ text: message }).catch(() => undefined);
          }}
        >
          <IconeCommune nom="partager" classe="reglage-icone" />
          {T.partager}
        </button>
      )}
      <button
        ref={partage ? undefined : bouton}
        type="button"
        className={`bouton dialogue-bouton admin-principal ${partage ? 'secondaire' : 'principal'}`}
        disabled={!pret}
        onClick={() => void copier(message).then(setCopie)}
      >
        {T.copier}
      </button>
      <p className="champ-aide" role="status">
        {copie ? T.copie : T.maintenant}
      </p>
    </div>
  );
}
