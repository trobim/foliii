import { lazy, Suspense, useState } from 'react';
import { PARENTS, TEXTES_INVITATION, TEXTES_PARENTS } from '@foliii/content';
import { avatarDe, type Joueur } from '@foliii/protocol';
import { copier } from '../AdminInviter';
import type { Api } from '../api';
import { AvatarJoueur } from '../AvatarJoueur';
import { texteErreur } from '../Compte';
import { Dialogue } from '../Dialogues';
import { IconeCommune } from '../Icones';
import { ClavierCode } from '../parents/ClavierCode';
import { ouvrirIci } from '../parents/ici';
import { lienParents } from '../parents/lien';
import { remplir } from '../textes';
import { useEchap } from './useEchap';

const T = TEXTES_PARENTS;

const CodeQr = lazy(() => import('../AdminQr').then((m) => ({ default: m.CodeQr })));

/**
 * Le compte vient d'être créé, peut-être par un parent (rendu choisi par Fabio, 27 décembre 2026) :
 * son code pour le menu de l'enfant, puis le lien pour son propre téléphone.
 */
export function CreeParParent({
  api,
  joueur,
  onFini,
}: {
  api: Pick<Api, 'creerCodeParents'>;
  joueur: Joueur;
  /** `code` : le parent en a choisi un. */
  onFini: (code: boolean) => void;
}) {
  const [code, setCode] = useState(false);
  const [lien, setLien] = useState<string | null>(null);
  const { pseudo } = joueur;
  if (lien !== null) return <SurMonTelephone lien={lien} pseudo={pseudo} onFini={onFini} />;
  if (code) {
    return (
      <ClavierCode
        consigne={T.codeChoisir}
        aide={remplir(T.codeOuvre, { pseudo })}
        onRetour={() => setCode(false)}
        onFermer={() => onFini(false)}
        onCode={async (choisi) => {
          const r = await api.creerCodeParents(choisi);
          if (!r.ok) return texteErreur(r.erreur);
          setLien(lienParents(r.donnees.jeton!));
          return null;
        }}
      />
    );
  }
  return (
    // Toucher à côté ne répond pas à la question.
    <Dialogue
      classe="fenetre-parent"
      titre={remplir(T.pret, { pseudo })}
      onAnnuler={() => undefined}
    >
      <AvatarJoueur avatar={avatarDe(joueur)} classe="parents-avatar" />
      <p className="dialogue-texte parents-question">{remplir(T.parentDe, { pseudo })}</p>
      <p className="code-aide">{remplir(T.parentAide, { pseudo })}</p>
      <div className="dialogue-boutons parents-reponses">
        <button
          type="button"
          className="bouton dialogue-bouton principal"
          onClick={() => setCode(true)}
        >
          {T.oui}
        </button>
        <button
          type="button"
          className="bouton dialogue-bouton secondaire"
          onClick={() => onFini(false)}
        >
          {remplir(T.enfant, { pseudo })}
        </button>
      </div>
    </Dialogue>
  );
}

function SurMonTelephone({
  lien,
  pseudo,
  onFini,
}: {
  lien: string;
  pseudo: string;
  onFini: (code: boolean) => void;
}) {
  const [copie, setCopie] = useState(false);
  const fini = () => onFini(true);
  useEchap(fini);
  const envoyer = () => {
    const text = remplir(T.message, { pseudo, lien });
    // Fermer le menu du téléphone sans envoyer n'est pas une erreur.
    if (typeof navigator.share === 'function')
      void navigator.share({ text }).catch(() => undefined);
    else void copier(text).then(setCopie);
  };
  return (
    <Dialogue classe="fenetre-parent" titre={T.telephone} onAnnuler={() => undefined}>
      <div className="parents-qr">
        <Suspense fallback={<span className="admin-qr" />}>
          <CodeQr texte={lien} nom={T.lien} />
        </Suspense>
        <p className="code-aide">{T.telephoneScanner}</p>
      </div>
      <div className="dialogue-boutons parents-reponses">
        <button type="button" className="bouton dialogue-bouton secondaire" onClick={envoyer}>
          <IconeCommune nom="partager" classe="reglage-icone" />
          {copie ? TEXTES_INVITATION.copie : T.telephoneEnvoyer}
        </button>
        <p className="code-aide">{remplir(T.telephoneAide, { pseudo })}</p>
        <button type="button" className="bouton dialogue-bouton principal" onClick={fini}>
          {T.fini}
        </button>
      </div>
    </Dialogue>
  );
}

/** « Parents » dans le menu de l'enfant : le bon code ouvre leur page sur cet appareil. */
export function EntrerParents({
  api,
  onRetour,
  onFermer,
}: {
  api: Pick<Api, 'essayerCodeParents'>;
  onRetour: () => void;
  onFermer: () => void;
}) {
  return (
    <ClavierCode
      consigne={T.codeTaper}
      aide={T.codeOublie}
      onRetour={onRetour}
      onFermer={onFermer}
      onCode={async (code) => {
        const r = await api.essayerCodeParents(code);
        if (!r.ok) return texteErreur(r.erreur);
        const { jeton, bloque } = r.donnees;
        if (jeton === null)
          return bloque ? remplir(T.codeBloque, { n: PARENTS.code.pauseMinutes }) : T.codeFaux;
        ouvrirIci(jeton);
        return null;
      }}
    />
  );
}
