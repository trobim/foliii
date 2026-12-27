import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import {
  COMPTE,
  MESSAGE_INVITATION,
  MESSAGE_INVITATION_GROUPE,
  TEXTES,
  TEXTES_INVITATION,
} from '@foliii/content';
import {
  langue,
  LANGUES,
  LOCALES,
  NOMS_LANGUES,
  type Dictionnaire,
  type Langue,
} from '@foliii/langues';
import { INVITATION_NOM_MAX, type ListeInvitations, type ListeJoueurs } from '@foliii/protocol';
import { Choix } from './AdminCadeaux';
import { MesGroupes, type Groupe } from './AdminGroupes';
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
  /** Pour combien de personnes. */
  places: number;
  /** Le groupe où il fait entrer. */
  groupe?: number | undefined;
}

/** Les textes communs des autres langues, chargés seulement si l'admin les choisit. */
const DICTIONNAIRES = import.meta.glob<Dictionnaire>(
  '../../../../packages/langues/src/textes/*/commun.json',
  { import: 'default' },
);

/** Le jour où elle s'arrête, écrit dans la langue de celui qui le lit. */
const jourDeFin = (expireLe: string, l: Langue) =>
  new Date(expireLe).toLocaleDateString(LOCALES[l], { day: 'numeric', month: 'long' });

export function messageInvitation(
  lien: string,
  date: string,
  places: number,
  d: Dictionnaire,
): string {
  const lignes: string[] = [...MESSAGE_INVITATION];
  if (places > 1) lignes[lignes.length - 1] = MESSAGE_INVITATION_GROUPE;
  return lignes.map((l) => remplir(d[l] ?? l, { date, lien, n: places })).join('\n');
}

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
  onGroupe,
}: {
  api: Pick<Api, 'listerInvitations' | 'effacerInvitation' | 'listerGroupes' | 'creerInvitation'>;
  attente: ReactNode;
  onNouvelle: () => void;
  onPartager: (invitation: APartager) => void;
  /** Change un groupe, ou en fait un (null). */
  onGroupe: (groupe: Groupe | null) => void;
}) {
  const [liste, setListe] = useState<Invitation[] | null>(null);
  const [mesGroupes, setMesGroupes] = useState<Groupe[] | null>(null);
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
    void api.listerGroupes().then((r) => {
      if (!actif) return;
      if (r.ok) setMesGroupes(r.donnees.groupes);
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
  // Un groupe au complet : chacun de ses joueurs a déjà sa ligne.
  const visibles = liste?.filter((i) => i.places === 1 || i.etat !== 'utilisee');
  const groupes = [
    { titre: T.attente, etat: 'libre' },
    { titre: T.expirees, etat: 'expiree' },
    { titre: T.arrives, etat: 'utilisee' },
  ] as const;

  return (
    <div className="admin-section" data-testid="admin-invitations">
      {mesGroupes && liste && (
        <MesGroupes
          api={api}
          groupes={mesGroupes}
          invitations={liste}
          onPartager={onPartager}
          onChanger={onGroupe}
          onErreur={setErreur}
        />
      )}
      <h3 className="admin-sous-titre">{T.groupes.sansGroupe}</h3>
      <button
        type="button"
        className="bouton dialogue-bouton secondaire admin-principal"
        onClick={onNouvelle}
      >
        {T.nouvelle}
      </button>
      <Erreur erreur={erreur} />
      {!liste && !erreur && attente}
      {liste?.length === 0 && <p className="admin-vide">{A.aucuneInvitation}</p>}
      {groupes.map(({ titre, etat }) => {
        const lignes = visibles?.filter((i) => i.etat === etat) ?? [];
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
                      {i.places > 1 && (
                        <span className="admin-date">
                          {remplir(T.arrivesSur, { n: i.arrives, total: i.places })}
                        </span>
                      )}
                      {(etat !== 'expiree' || i.arrives === 0) && (
                        <span className="admin-date">
                          {etat === 'utilisee' ? arrivee(i) : quand(i)}
                        </span>
                      )}
                    </span>
                    {code !== undefined && sur !== i.id && (
                      <button
                        type="button"
                        className="bouton rond admin-rond"
                        aria-label={`${T.renvoyer} ${nomDe(i)}`}
                        onClick={() =>
                          onPartager({
                            code,
                            nom: i.nom,
                            expireLe: i.expireLe,
                            places: i.places,
                            groupe: i.groupe,
                          })
                        }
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

/** Une nouvelle invitation : pour qui, combien, combien de temps, et ce qui attend à l'arrivée. */
export function NouvelleInvitation({
  api,
  joueurs,
  pret,
  groupe,
  onCreee,
}: {
  api: Pick<Api, 'creerInvitation'>;
  /** Les amis possibles ; null : pas encore lus. */
  joueurs: ListeJoueurs['joueurs'] | null;
  /** La liste des joueurs est lue, ou ne viendra pas : sinon, l'ami du départ manquerait. */
  pret: boolean;
  /** Un lien pour ce groupe : son nom et ses amis sont déjà là. */
  groupe: { id: number; nom: string } | null;
  onCreee: (invitation: APartager) => void;
}) {
  const [nom, setNom] = useState('');
  const [places, setPlaces] = useState<number>(groupe ? COMPTE.invitationPlacesGroupe : 1);
  const [jours, setJours] = useState<number>(COMPTE.invitationJours);
  const [pieces, setPieces] = useState(0);
  /** null : pas touché, l'admin seul. */
  const [choisis, setChoisis] = useState<readonly string[] | null>(null);
  // L'admin d'abord, puis les autres par ordre alphabétique.
  const possibles = [...(joueurs ?? [])].sort(
    (a, b) => Number(b.admin) - Number(a.admin) || a.pseudo.localeCompare(b.pseudo),
  );
  const amis = choisis ?? possibles.filter((j) => j.admin).map((j) => j.id);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  const creer = async () => {
    setEnvoi(true);
    setErreur(null);
    const nomFinal = groupe?.nom ?? nom.trim();
    const r = await api.creerInvitation({
      nom: nomFinal,
      places,
      jours,
      pieces: pieces || null,
      amis: groupe ? [] : [...amis],
      groupe: groupe?.id ?? null,
    });
    setEnvoi(false);
    if (r.ok) onCreee({ ...r.donnees, nom: nomFinal, places, groupe: groupe?.id });
    else setErreur(r.erreur);
  };
  return (
    <form
      className="admin-section"
      data-testid="admin-invitation-nouvelle"
      onSubmit={(e) => {
        e.preventDefault();
        if (!envoi && pret) void creer();
      }}
    >
      {!groupe && (
        <>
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
        </>
      )}
      <h3 className="admin-sous-titre">{T.combien}</h3>
      <Choix
        nom={T.combien}
        valeur={places}
        options={COMPTE.invitationPlaces.map((v) => ({ v, texte: v }))}
        onChoisir={setPlaces}
      />
      <h3 className="admin-sous-titre">{T.tempsVoulu}</h3>
      <Choix
        nom={T.tempsVoulu}
        valeur={jours}
        options={COMPTE.invitationDurees.map((v) => ({ v, texte: remplir(T.jours, { n: v }) }))}
        onChoisir={setJours}
      />
      <h3 className="admin-sous-titre">{T.cadeau}</h3>
      <Choix
        nom={T.cadeau}
        valeur={pieces}
        options={[0, ...COMPTE.invitationPieces].map((v) => ({
          v,
          texte: v === 0 ? T.aucun : remplir(T.pieces, { n: v }),
        }))}
        onChoisir={setPieces}
      />
      {!groupe && possibles.length > 0 && (
        <>
          <h3 className="admin-sous-titre">{T.amis}</h3>
          <div className="admin-choix admin-amis-depart" role="group" aria-label={T.amis}>
            {possibles.map((j) => {
              const la = amis.includes(j.id);
              return (
                <button
                  key={j.id}
                  type="button"
                  className="bouton"
                  aria-pressed={la}
                  disabled={!la && amis.length >= COMPTE.invitationAmisMax}
                  onClick={() => setChoisis(la ? amis.filter((a) => a !== j.id) : [...amis, j.id])}
                >
                  {j.pseudo}
                </button>
              );
            })}
          </div>
          <p className="champ-aide">{T.amisAide}</p>
        </>
      )}
      <button
        type="submit"
        className="bouton dialogue-bouton principal admin-principal"
        disabled={envoi || !pret}
        aria-busy={envoi}
      >
        {T.creer}
      </button>
      <Erreur erreur={erreur} />
    </form>
  );
}

/** L'écran d'avant était peut-être descendu : le code à scanner se montre en premier. */
const enHaut = (e: HTMLElement | null) => e?.closest('.admin-panneau')?.scrollTo(0, 0);

/** Envoyer une invitation : à scanner, ou un message dans la langue de l'invité. */
export function PartagerInvitation({
  invitation,
  onAutreLien,
}: {
  invitation: APartager;
  /** Pour un groupe : un lien avec d'autres choix. */
  onAutreLien: () => void;
}) {
  const { code, expireLe, places, groupe } = invitation;
  /** Un groupe va droit au but : la langue et le reste attendent derrière « Autres choix ». */
  const [choix, setChoix] = useState(groupe === undefined);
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
  const message = messageInvitation(lien, fin(l), places, textes?.d ?? {});
  const partage = typeof navigator.share === 'function';
  const duree = remplir(places > 1 ? T.dureeGroupe : T.duree, {
    date: fin(langue()),
    n: places,
  });
  const boutons = (
    <>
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
          {groupe === undefined ? T.partager : T.groupes.envoyer}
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
      <p className="champ-aide admin-centre" role="status">
        {copie ? T.copie : ''}
      </p>
    </>
  );
  return (
    <div className="admin-section admin-invitation" data-testid="admin-code-nouveau">
      <div className="admin-code" ref={enHaut}>
        <Suspense fallback={<span className="admin-qr" />}>
          <CodeQr texte={lien} nom={T.qr} />
        </Suspense>
        <span className="admin-date">{T.scanner}</span>
        <code className="admin-code-texte">{code}</code>
        {choix && <span className="admin-date">{duree}</span>}
      </div>
      {groupe !== undefined && boutons}
      {!choix && (
        <button
          type="button"
          className="bouton admin-joueur admin-autres-choix"
          onClick={() => setChoix(true)}
        >
          <span className="admin-joueur-nom">
            {T.groupes.choix}
            <span className="admin-date">
              {duree} {NOMS_LANGUES[l]}
            </span>
          </span>
          <IconeCommune nom="crayon" />
        </button>
      )}
      {choix && (
        <>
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
          {groupe === undefined ? (
            boutons
          ) : (
            <button
              type="button"
              className="bouton dialogue-bouton secondaire admin-principal"
              onClick={onAutreLien}
            >
              {T.groupes.autreLien}
            </button>
          )}
        </>
      )}
    </div>
  );
}
