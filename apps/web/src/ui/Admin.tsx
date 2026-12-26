import { deuxPoints, langue, LOCALES } from '@foliii/langues';
import { useEffect, useRef, useState } from 'react';
import { JEUX, TEXTES } from '@foliii/content';
import { clePseudo } from '@foliii/protocol';
import type { ListeAvis, ListeInvitations, ListeJoueurs } from '@foliii/protocol';
import type { Api } from './api';
import { texteErreur, type ErreurCompte } from './Compte';
import { EnTete } from './Fenetre';
import { AvatarCochon } from './DessinsCourrier';
import { IconeCommune, IconeHumeur } from './Icones';
import { IconeJeu } from './portail/IconeJeu';
import { niveauxDe } from './portail/niveaux';
import { remplir } from './textes';

const T = TEXTES.compte;
const A = T.admin;

export type ApiAdmin = Pick<
  Api,
  | 'creerInvitation'
  | 'listerInvitations'
  | 'listerJoueurs'
  | 'listerAvis'
  | 'marquerLu'
  | 'redonnerCode'
>;

/** Date courte d'une ligne (jour et mois, année si on la demande), dans le fuseau de l'appareil. */
const dateCourte = (iso: string, year?: 'numeric') =>
  new Date(iso).toLocaleDateString(LOCALES[langue()], { day: 'numeric', month: 'short', year });

const JOUR_MS = 24 * 60 * 60 * 1000;
const minuit = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** « aujourd'hui », « hier », « il y a 3 jours »… dans la langue du joueur. */
export function depuisQuand(iso: string, maintenant = new Date()): string {
  const jours = Math.max(0, Math.round((minuit(maintenant) - minuit(new Date(iso))) / JOUR_MS));
  return new Intl.RelativeTimeFormat(LOCALES[langue()], { numeric: 'auto' }).format(-jours, 'day');
}

type Invitation = ListeInvitations['invitations'][number];

export function etatInvitation(i: Invitation): string {
  if (i.etat === 'libre') return A.etats.libre;
  if (i.etat === 'expiree') return A.etats.expire;
  return remplir(A.etats.utilise, { pseudo: i.utiliseePar ?? '?' });
}

/** Copie dans le presse-papiers ; rend faux si le navigateur refuse. */
async function copier(texte: string): Promise<boolean> {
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

/** Liste en cours de lecture : petit texte gris (mot existant de la pastille de sauvegarde). */
function Chargement() {
  return (
    <p className="admin-vide admin-chargement" role="status" data-testid="admin-chargement">
      {T.sauvegarde.enAttente}
    </p>
  );
}

/** Un code tout neuf, montré une seule fois, avec « Copier ». */
function CodeNeuf({ code, aide, testId }: { code: string; aide: string; testId: string }) {
  const [copie, setCopie] = useState(false);
  // Le bouton qui a créé le code peut avoir disparu : « Copier » prend la suite.
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => bouton.current?.focus(), []);
  return (
    <div className="admin-code" data-testid={testId}>
      <p className="admin-code-ligne">
        <code className="admin-code-texte">{code}</code>
        <button
          ref={bouton}
          type="button"
          className="bouton dialogue-bouton secondaire admin-copier"
          onClick={() => void copier(code).then(setCopie)}
        >
          {T.boutons.copier}
        </button>
      </p>
      <p className="champ-aide" role="status">
        {copie ? A.copie : aide}
      </p>
    </div>
  );
}

function Invitations({ api }: { api: ApiAdmin }) {
  const [liste, setListe] = useState<Invitation[] | null>(null);
  const [nouveau, setNouveau] = useState<string | null>(null);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  const [envoi, setEnvoi] = useState(false);

  /** Relecture de la liste (au départ, puis après chaque code généré). */
  const [version, setVersion] = useState(0);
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

  const generer = async () => {
    setEnvoi(true);
    setErreur(null);
    const r = await api.creerInvitation();
    setEnvoi(false);
    if (!r.ok) {
      setErreur(r.erreur);
      return;
    }
    setNouveau(r.donnees.code);
    setVersion((v) => v + 1);
  };

  return (
    <div className="admin-section">
      <p className="admin-vide">{A.inviterAide}</p>
      <button
        type="button"
        className="bouton dialogue-bouton principal admin-principal"
        disabled={envoi}
        aria-busy={envoi}
        onClick={() => void generer()}
      >
        {A.nouveauCode}
      </button>
      {nouveau && (
        <CodeNeuf key={nouveau} code={nouveau} aide={A.codeUneFois} testId="admin-code-nouveau" />
      )}
      <Erreur erreur={erreur} />
      {!liste && !erreur && <Chargement />}
      {liste && liste.length === 0 && <p className="admin-vide">{A.aucuneInvitation}</p>}
      {liste && liste.length > 0 && (
        <ul className="admin-liste" data-testid="admin-invitations">
          {liste.map((i) => (
            <li key={String(i.id)} className={`admin-ligne invitation-${i.etat}`}>
              <code className="admin-apercu">{`${i.apercu}…`}</code>
              <span className="admin-etat">{etatInvitation(i)}</span>
              <span className="admin-date">{dateCourte(i.creeLe)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type AvisRecu = ListeAvis['avis'][number];

/** De quoi parle l'avis : un jeu, ou toute la collection (« accueil »). */
export const sujetAvis = (ecran: string | null) =>
  JEUX.find((j) => j.id === (ecran === 'ferme' ? 'farm' : ecran))?.nom ?? 'Foliii';

interface PropsAvis {
  api: ApiAdmin;
  liste: AvisRecu[] | null;
  panne: ErreurCompte | null;
  onLu: (id: AvisRecu['id']) => void;
}

function ListeDesAvis({ api, liste, panne, onLu }: PropsAvis) {
  const [refus, setErreur] = useState<ErreurCompte | null>(null);
  const erreur = refus ?? panne;
  /** Avis en train d'être marqué lu (son bouton est grisé). */
  const [enCours, setEnCours] = useState<AvisRecu['id'] | null>(null);

  const lu = async (id: AvisRecu['id']) => {
    setEnCours(id);
    const r = await api.marquerLu(id);
    setEnCours(null);
    if (r.ok) onLu(id);
    else setErreur(r.erreur);
  };

  return (
    <div className="admin-section">
      <Erreur erreur={erreur} />
      {!liste && !erreur && <Chargement />}
      {liste && liste.length === 0 && <p className="admin-vide">{A.aucunAvis}</p>}
      {liste && liste.length > 0 && (
        <ul className="admin-liste" data-testid="admin-avis">
          {liste.map((a) => (
            <li key={String(a.id)} className={`admin-avis${a.lu ? ' lu' : ''}`}>
              <IconeHumeur humeur={a.humeur} classe="admin-humeur" />
              <div className="admin-avis-corps">
                <p className="admin-avis-tete">
                  <strong>{a.pseudo}</strong>
                  <span className="admin-date">{dateCourte(a.creeLe)}</span>
                  {!a.lu && <span className="admin-nouveau">{A.nonLu}</span>}
                </p>
                <p className="admin-avis-humeur">
                  {T.avis.humeurs[a.humeur]} · {sujetAvis(a.ecran)}
                </p>
                {a.texte && <p className="admin-avis-texte">{a.texte}</p>}
              </div>
              {!a.lu && (
                <button
                  type="button"
                  className="bouton dialogue-bouton secondaire admin-lu"
                  aria-label={A.marquerLu}
                  disabled={enCours === a.id}
                  aria-busy={enCours === a.id}
                  onClick={() => void lu(a.id)}
                >
                  {T.boutons.lu}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type JoueurVu = ListeJoueurs['joueurs'][number];

interface PropsJoueurs {
  liste: JoueurVu[] | null;
  panne: ErreurCompte | null;
  cherche: string;
  onChercher: (texte: string) => void;
  onChoisir: (joueur: JoueurVu) => void;
  onInviter: () => void;
}

/** Seul sur sa ligne : avec une majuscule. */
function quandVu(j: JoueurVu): string {
  if (j.vuLe === null) return A.jamaisVu;
  const quand = depuisQuand(j.vuLe);
  return quand.charAt(0).toLocaleUpperCase(LOCALES[langue()]) + quand.slice(1);
}

function Joueurs({ liste, panne, cherche, onChercher, onChoisir, onInviter }: PropsJoueurs) {
  const trouves = liste?.filter((j) => clePseudo(j.pseudo).includes(clePseudo(cherche)));
  return (
    <div className="admin-section">
      <div className="admin-chercher">
        <input
          type="search"
          className="champ-saisie"
          aria-label={A.chercher}
          placeholder={A.chercher}
          value={cherche}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(e) => onChercher(e.target.value)}
        />
        <button
          type="button"
          className="bouton dialogue-bouton principal admin-inviter"
          onClick={onInviter}
        >
          {A.inviter}
        </button>
      </div>
      <Erreur erreur={panne} />
      {!liste && !panne && <Chargement />}
      {trouves?.length === 0 && <p className="admin-vide">{A.aucunJoueur}</p>}
      {trouves && trouves.length > 0 && (
        <ul className="admin-liste" data-testid="admin-joueurs">
          {trouves.map((j) => {
            const niveaux = niveauxDe(j.niveaux);
            return (
              <li key={j.id}>
                <button type="button" className="bouton admin-joueur" onClick={() => onChoisir(j)}>
                  <AvatarCochon cle={j.id} />
                  <span className="admin-joueur-nom">
                    {j.pseudo}
                    <span className="admin-date">{quandVu(j)}</span>
                  </span>
                  <span className="admin-jeux">
                    {JEUX.filter(({ id }) => niveaux[id]).map(({ id, nom }) => (
                      <IconeJeu key={id} jeu={id} classe="" nom={nom} />
                    ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Un joueur : sa dernière partie, son niveau dans chaque jeu, et un nouveau code secret s'il l'a perdu. */
function FicheJoueur({ api, joueur }: { api: ApiAdmin; joueur: JoueurVu }) {
  const [code, setCode] = useState<string | null>(null);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const niveaux = niveauxDe(joueur.niveaux);

  const redonner = async () => {
    setEnvoi(true);
    setErreur(null);
    const r = await api.redonnerCode(joueur.pseudo);
    setEnvoi(false);
    if (r.ok) setCode(r.donnees.codeTemporaire);
    else setErreur(r.erreur);
  };

  return (
    <div className="admin-section" data-testid="admin-fiche">
      <div className="admin-joueur">
        <AvatarCochon cle={joueur.id} />
        <span className="admin-joueur-nom">
          {joueur.vuLe === null ? A.jamaisVu : remplir(A.vu, { quand: depuisQuand(joueur.vuLe) })}
          <span className="admin-date">
            {remplir(A.depuis, { date: dateCourte(joueur.creeLe, 'numeric') })}
          </span>
        </span>
      </div>
      <h3 className="admin-sous-titre">{A.niveaux}</h3>
      <ul className="admin-niveaux">
        {JEUX.map(({ id, nom }) => (
          <li key={id}>
            <IconeJeu jeu={id} classe="" nom={nom} />
            {niveaux[id] ?? '–'}
          </li>
        ))}
      </ul>
      {/* Le serveur refuse pour un compte admin. Un seul code à la fois : un deuxième appui
          annulerait celui qu'on vient de copier. */}
      {!joueur.admin && !code && (
        <button
          type="button"
          className="bouton dialogue-bouton principal admin-principal"
          disabled={envoi}
          aria-busy={envoi}
          onClick={() => void redonner()}
        >
          {remplir(A.redonnerCode, { pseudo: joueur.pseudo })}
        </button>
      )}
      <Erreur erreur={erreur} />
      {code && (
        <CodeNeuf
          key={code}
          code={code}
          aide={remplir(A.codeTemporaireAide, { pseudo: joueur.pseudo })}
          testId="admin-code-temporaire"
        />
      )}
    </div>
  );
}

interface Props {
  api: ApiAdmin;
  onFermer: () => void;
}

type EcranAdmin = 'accueil' | 'joueurs' | 'inviter' | 'joueur' | 'avis';

/**
 * L'espace admin (compte admin seulement), ouvert depuis le menu de la page des jeux : l'accueil et
 * ses tuiles, puis les joueurs (inviter, fiche d'un joueur) et les avis. Sur une tablette, les
 * tuiles restent à gauche. Le serveur refuse tout à un compte qui n'est pas admin.
 */
export function Admin({ api, onFermer }: Props) {
  const [ecran, setEcran] = useState<EcranAdmin>('accueil');
  const [choisi, setChoisi] = useState<JoueurVu | null>(null);
  /** Gardé quand on revient d'une fiche. */
  const [cherche, setCherche] = useState('');
  const [joueurs, setJoueurs] = useState<JoueurVu[] | null>(null);
  const [panneJoueurs, setPanneJoueurs] = useState<ErreurCompte | null>(null);
  const [avis, setAvis] = useState<AvisRecu[] | null>(null);
  const [panneAvis, setPanneAvis] = useState<ErreurCompte | null>(null);
  const carte = useRef<HTMLDivElement>(null);
  // À chaque écran, le lecteur d'écran repart du haut de la carte.
  useEffect(() => {
    carte.current?.focus();
  }, [ecran]);
  useEffect(() => {
    let actif = true;
    void api.listerJoueurs().then((r) => {
      if (!actif) return;
      if (r.ok) setJoueurs(r.donnees.joueurs);
      else setPanneJoueurs(r.erreur);
    });
    void api.listerAvis().then((r) => {
      if (!actif) return;
      if (r.ok) setAvis(r.donnees.avis);
      else setPanneAvis(r.erreur);
    });
    return () => {
      actif = false;
    };
  }, [api]);

  const nonLus = avis?.filter((a) => !a.lu).length ?? 0;
  const titres: Record<EcranAdmin, string> = {
    accueil: A.titre,
    joueurs: A.joueurs,
    inviter: A.inviter,
    joueur: choisi?.pseudo ?? A.joueurs,
    avis: A.avis,
  };
  const dansJoueurs = ecran === 'inviter' || ecran === 'joueur';
  return (
    <div className="voile voile-carnet">
      <div
        ref={carte}
        className={`carnet admin${dansJoueurs ? '' : ' admin-racine'}`}
        role="dialog"
        aria-modal="true"
        aria-label={titres[ecran]}
        tabIndex={-1}
        data-testid="admin"
      >
        <EnTete
          titre={titres[ecran]}
          nomFermer={T.boutons.fermer}
          onFermer={onFermer}
          retour={
            ecran === 'accueil'
              ? undefined
              : { nom: A.retour, onRetour: () => setEcran(dansJoueurs ? 'joueurs' : 'accueil') }
          }
        />
        <div className="admin-corps" data-ecran={ecran}>
          <nav className="admin-accueil" aria-label={A.titre}>
            <button
              type="button"
              className="bouton reglage-jeux admin-tuile"
              aria-current={ecran !== 'avis' ? 'page' : undefined}
              onClick={() => setEcran('joueurs')}
            >
              <IconeCommune nom="joueurs" />
              {A.joueurs}
            </button>
            <button
              type="button"
              className="bouton reglage-jeux admin-tuile"
              aria-current={ecran === 'avis' ? 'page' : undefined}
              onClick={() => setEcran('avis')}
            >
              <IconeCommune nom="avis" />
              {A.avis}
              {nonLus > 0 && (
                <span className="admin-nouveau">
                  <span className="masque">{deuxPoints(A.nonLu, '')}</span>
                  {nonLus}
                </span>
              )}
            </button>
          </nav>
          <div className="carnet-panneau admin-panneau">
            {(ecran === 'accueil' || ecran === 'joueurs') && (
              <Joueurs
                liste={joueurs}
                panne={panneJoueurs}
                cherche={cherche}
                onChercher={setCherche}
                onChoisir={(j) => {
                  setChoisi(j);
                  setEcran('joueur');
                }}
                onInviter={() => setEcran('inviter')}
              />
            )}
            {ecran === 'inviter' && <Invitations api={api} />}
            {ecran === 'joueur' && choisi && <FicheJoueur api={api} joueur={choisi} />}
            {ecran === 'avis' && (
              <ListeDesAvis
                api={api}
                liste={avis}
                panne={panneAvis}
                onLu={(id) =>
                  setAvis((l) => l?.map((a) => (a.id === id ? { ...a, lu: true } : a)) ?? null)
                }
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
