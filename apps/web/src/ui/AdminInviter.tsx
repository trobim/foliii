import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { MESSAGE_INVITATION, TEXTES, TEXTES_INVITATION } from '@foliii/content';
import {
  langue,
  LANGUES,
  LOCALES,
  NOMS_LANGUES,
  type Dictionnaire,
  type Langue,
} from '@foliii/langues';
import { INVITATION_NOM_MAX, type ListeInvitations } from '@foliii/protocol';
import { Choix } from './AdminCadeaux';
import type { Api } from './api';
import { texteErreur, type ErreurCompte } from './Compte';
import { dateCourte } from './dates';
import { IconeCommune } from './Icones';
import { lienInvitation } from './portail/invitation';
import { remplir } from './textes';

const T = TEXTES_INVITATION;
const A = TEXTES.compte.admin;
const JOUR_MS = 24 * 60 * 60 * 1000;

/** Chargé avec l'écran de partage : personne d'autre que l'admin n'en a besoin. */
const CodeQr = lazy(() => import('./AdminQr').then((m) => ({ default: m.CodeQr })));

type Invitation = ListeInvitations['invitations'][number];
/** Ce qu'il faut pour envoyer une invitation, neuve ou d'hier. */
export interface APartager {
  code: string;
  nom: string;
  expireLe: string | null;
}

/** Les textes communs des autres langues, chargés seulement si l'admin les choisit. */
const DICTIONNAIRES = import.meta.glob<Dictionnaire>(
  '../../../../packages/langues/src/textes/*/commun.json',
  { import: 'default' },
);

/** Le jour où elle s'arrête, écrit dans la langue de celui qui le lit. */
const jourDeFin = (expireLe: string, l: Langue) =>
  new Date(expireLe).toLocaleDateString(LOCALES[l], { day: 'numeric', month: 'long' });

export const messageInvitation = (lien: string, date: string, d: Dictionnaire): string =>
  MESSAGE_INVITATION.map((l) => remplir(d[l] ?? l, { date, lien })).join('\n');

/** Copie dans le presse-papiers ; rend faux si le navigateur refuse. */
export async function copier(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    return false;
  }
}

function Erreur({ erreur }: { erreur: ErreurCompte | null }) {
  return (
    <p className="compte-erreur" role="alert">
      {erreur ? texteErreur(erreur) : ''}
    </p>
  );
}

/** Les invitations : celles qui attendent, celles qui ont expiré, et qui est arrivé. */
export function Invitations({
  api,
  attente,
  onNouvelle,
  onPartager,
}: {
  api: Pick<Api, 'listerInvitations' | 'effacerInvitation'>;
  attente: ReactNode;
  onNouvelle: () => void;
  onPartager: (invitation: APartager) => void;
}) {
  const [liste, setListe] = useState<Invitation[] | null>(null);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  const [envoi, setEnvoi] = useState(false);
  /** Effacer demande un deuxième appui sur le même bouton. */
  const [sur, setSur] = useState<Invitation['id'] | null>(null);
  const [version, setVersion] = useState(0);
  const [maintenant] = useState(() => Date.now());
  useEffect(() => {
    let actif = true;
    void api.listerInvitations().then((r) => {
      if (!actif) return;
      if (r.ok) setListe(r.donnees.invitations);
      else setErreur(r.erreur);
    });
    return () => {
      actif = false;
    };
  }, [api, version]);

  const effacer = async (id: Invitation['id']) => {
    setEnvoi(true);
    setErreur(null);
    const r = await api.effacerInvitation(id);
    setEnvoi(false);
    setSur(null);
    if (r.ok) setListe((l) => l?.filter((i) => i.id !== id) ?? null);
    else {
      // Quelqu'un vient peut-être de s'en servir : la liste le dira.
      setErreur(r.erreur);
      setVersion((v) => v + 1);
    }
  };

  const nomDe = (i: Invitation) => i.nom || `${i.apercu}…`;
  const quand = (i: Invitation) => {
    if (i.etat === 'expiree') return T.personne;
    if (i.expireLe === null) return T.toujours;
    const n = Math.max(1, Math.ceil((Date.parse(i.expireLe) - maintenant) / JOUR_MS));
    return remplir(T.reste, { n });
  };
  const arrivee = (i: Invitation) => {
    const date = dateCourte(i.utiliseeLe ?? i.creeLe);
    return i.nom && i.utiliseePar ? remplir(T.avec, { date, nom: i.nom }) : date;
  };
  const groupes = [
    { titre: T.attente, etat: 'libre' },
    { titre: T.expirees, etat: 'expiree' },
    { titre: T.arrives, etat: 'utilisee' },
  ] as const;

  return (
    <div className="admin-section" data-testid="admin-invitations">
      <button
        type="button"
        className="bouton dialogue-bouton principal admin-principal"
        onClick={onNouvelle}
      >
        {T.nouvelle}
      </button>
      <Erreur erreur={erreur} />
      {!liste && !erreur && attente}
      {liste?.length === 0 && <p className="admin-vide">{A.aucuneInvitation}</p>}
      {groupes.map(({ titre, etat }) => {
        const lignes = liste?.filter((i) => i.etat === etat) ?? [];
        if (lignes.length === 0) return null;
        return (
          <section key={etat} className="admin-section" aria-label={titre}>
            <h3 className="admin-sous-titre">{titre}</h3>
            <ul className="admin-liste">
              {lignes.map((i) => {
                const { code } = i;
                return (
                  <li key={String(i.id)} className={`admin-ligne invitation-${i.etat}`}>
                    <span className="admin-etat">
                      {etat === 'utilisee' ? (i.utiliseePar ?? T.utilisee) : nomDe(i)}
                      <span className="admin-date">
                        {etat === 'utilisee' ? arrivee(i) : quand(i)}
                      </span>
                    </span>
                    {code !== undefined && sur !== i.id && (
                      <button
                        type="button"
                        className="bouton rond admin-rond"
                        aria-label={`${T.renvoyer} ${nomDe(i)}`}
                        onClick={() => onPartager({ code, nom: i.nom, expireLe: i.expireLe })}
                      >
                        <IconeCommune nom="partager" />
                      </button>
                    )}
                    {etat !== 'utilisee' && (
                      <button
                        type="button"
                        className={
                          sur === i.id
                            ? 'bouton dialogue-bouton admin-effacer admin-sur'
                            : 'bouton rond admin-rond'
                        }
                        aria-label={sur === i.id ? undefined : `${T.effacer} ${nomDe(i)}`}
                        disabled={envoi}
                        onClick={(e) => {
                          if (sur !== i.id) setSur(i.id);
                          // Le deuxième clic d'un double-clic ne confirme rien.
                          else if (e.detail < 2) void effacer(i.id);
                        }}
                      >
                        {sur === i.id ? A.amis.sur : <IconeCommune nom="corbeille" />}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** Une nouvelle invitation : pour qui, puis Créer. */
export function NouvelleInvitation({
  api,
  onCreee,
}: {
  api: Pick<Api, 'creerInvitation'>;
  onCreee: (invitation: APartager) => void;
}) {
  const [nom, setNom] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  const creer = async () => {
    setEnvoi(true);
    setErreur(null);
    const r = await api.creerInvitation({ nom: nom.trim() });
    setEnvoi(false);
    if (r.ok) onCreee({ ...r.donnees, nom: nom.trim() });
    else setErreur(r.erreur);
  };
  return (
    <form
      className="admin-section"
      data-testid="admin-invitation-nouvelle"
      onSubmit={(e) => {
        e.preventDefault();
        if (!envoi) void creer();
      }}
    >
      <label className="admin-sous-titre" htmlFor="invitation-nom">
        {T.pourQui}
      </label>
      <input
        id="invitation-nom"
        className="champ-saisie"
        value={nom}
        maxLength={INVITATION_NOM_MAX}
        autoComplete="off"
        aria-describedby="invitation-nom-aide"
        onChange={(e) => setNom(e.target.value)}
      />
      <p className="champ-aide" id="invitation-nom-aide">
        {T.pourQuiAide}
      </p>
      <button
        type="submit"
        className="bouton dialogue-bouton principal admin-principal"
        disabled={envoi}
        aria-busy={envoi}
      >
        {T.creer}
      </button>
      <Erreur erreur={erreur} />
    </form>
  );
}

/** Envoyer une invitation : à scanner, ou un message dans la langue de l'invité. */
export function PartagerInvitation({ invitation }: { invitation: APartager }) {
  const { code, expireLe } = invitation;
  const [l, setL] = useState<Langue>(langue());
  const [textes, setTextes] = useState<{ l: Langue; d: Dictionnaire } | null>(null);
  const [copie, setCopie] = useState(false);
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
  const lien = lienInvitation(code, l);
  const fin = (pour: Langue) => (expireLe === null ? '' : jourDeFin(expireLe, pour));
  const message = messageInvitation(lien, fin(l), textes?.d ?? {});
  const partage = typeof navigator.share === 'function';
  return (
    <div className="admin-section admin-invitation" data-testid="admin-code-nouveau">
      <div className="admin-code">
        <Suspense fallback={<span className="admin-qr" />}>
          <CodeQr texte={lien} nom={T.qr} />
        </Suspense>
        <span className="admin-date">{T.scanner}</span>
        <code className="admin-code-texte">{code}</code>
        <span className="admin-date">{remplir(T.duree, { date: fin(langue()) })}</span>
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
        type="button"
        className={`bouton dialogue-bouton admin-principal ${partage ? 'secondaire' : 'principal'}`}
        disabled={!pret}
        onClick={() => void copier(message).then(setCopie)}
      >
        {T.copier}
      </button>
      <p className="champ-aide" role="status">
        {copie ? T.copie : ''}
      </p>
    </div>
  );
}
