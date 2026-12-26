import { langue, LOCALES } from '@foliii/langues';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { JEUX, TEXTES } from '@foliii/content';
import type { ListeAvis, ListeInvitations } from '@foliii/protocol';
import type { Api } from './api';
import { texteErreur, type ErreurCompte } from './Compte';
import { EnTete } from './Fenetre';
import { IconeHumeur } from './Icones';
import { remplir } from './textes';

const T = TEXTES.compte;
const A = T.admin;

type Onglet = 'invitations' | 'avis' | 'joueurs';
const ONGLETS: readonly Onglet[] = ['invitations', 'avis', 'joueurs'];

export type ApiAdmin = Pick<
  Api,
  'creerInvitation' | 'listerInvitations' | 'listerAvis' | 'marquerLu' | 'redonnerCode'
>;

/** Date courte d'une ligne (jour et mois), lue dans le fuseau de l'appareil. */
const dateCourte = (iso: string) =>
  new Date(iso).toLocaleDateString(LOCALES[langue()], { day: 'numeric', month: 'short' });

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

function Invitations({ api }: { api: ApiAdmin }) {
  const [liste, setListe] = useState<Invitation[] | null>(null);
  const [nouveau, setNouveau] = useState<string | null>(null);
  const [copie, setCopie] = useState(false);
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
    setCopie(false);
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
      <button
        type="button"
        className="bouton dialogue-bouton principal admin-principal"
        disabled={envoi}
        aria-busy={envoi}
        onClick={() => void generer()}
      >
        {/* Nom accessible : « Générer Nouveau code » (le mot visible d'abord). */}
        {T.boutons.generer}
        <span className="masque"> {A.nouveauCode}</span>
      </button>
      {nouveau && (
        <div className="admin-code" data-testid="admin-code-nouveau">
          <p className="admin-code-ligne">
            <code className="admin-code-texte">{nouveau}</code>
            <button
              type="button"
              className="bouton dialogue-bouton secondaire admin-copier"
              onClick={() => void copier(nouveau).then(setCopie)}
            >
              {T.boutons.copier}
            </button>
          </p>
          <p className="champ-aide" role="status">
            {copie ? A.copie : A.codeUneFois}
          </p>
        </div>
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

function ListeDesAvis({ api }: { api: ApiAdmin }) {
  const [liste, setListe] = useState<AvisRecu[] | null>(null);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  /** Avis en train d'être marqué lu (son bouton est grisé). */
  const [enCours, setEnCours] = useState<AvisRecu['id'] | null>(null);

  useEffect(() => {
    let actif = true;
    void api.listerAvis().then((r) => {
      if (!actif) return;
      if (r.ok) setListe(r.donnees.avis);
      else setErreur(r.erreur);
    });
    return () => {
      actif = false;
    };
  }, [api]);

  const lu = async (id: AvisRecu['id']) => {
    setEnCours(id);
    const r = await api.marquerLu(id);
    setEnCours(null);
    if (r.ok) setListe((l) => l?.map((a) => (a.id === id ? { ...a, lu: true } : a)) ?? null);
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

function Joueurs({ api }: { api: ApiAdmin }) {
  const [pseudo, setPseudo] = useState('');
  const [resultat, setResultat] = useState<{ pseudo: string; code: string } | null>(null);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const idChamp = useId();
  const nom = pseudo.trim();

  const redonner = async (e: FormEvent) => {
    e.preventDefault();
    if (!nom || envoi) return;
    setEnvoi(true);
    setErreur(null);
    setResultat(null);
    const r = await api.redonnerCode(nom);
    setEnvoi(false);
    if (r.ok) setResultat({ pseudo: nom, code: r.donnees.codeTemporaire });
    else setErreur(r.erreur);
  };

  return (
    <form className="admin-section" onSubmit={(e) => void redonner(e)} noValidate>
      <div className="champ">
        <label className="champ-label" htmlFor={idChamp}>
          {T.champs.pseudo}
        </label>
        <div className="admin-joueur-ligne">
          <input
            id={idChamp}
            className="champ-saisie"
            value={pseudo}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            onChange={(e) => setPseudo(e.target.value)}
          />
          <button
            type="submit"
            className="bouton dialogue-bouton principal admin-redonner"
            disabled={!nom || envoi}
            aria-busy={envoi}
          >
            {T.boutons.redonner}
            <span className="masque"> {remplir(A.redonnerCode, { pseudo: nom })}</span>
          </button>
        </div>
      </div>
      <Erreur erreur={erreur} />
      {resultat && (
        <div className="admin-code" data-testid="admin-code-temporaire">
          <p className="admin-code-phrase">
            {remplir(A.codeTemporaire, { pseudo: resultat.pseudo, code: '' })}
            <code className="admin-code-texte">{resultat.code}</code>
          </p>
          <p className="champ-aide">{remplir(A.codeTemporaireAide, { pseudo: resultat.pseudo })}</p>
        </div>
      )}
    </form>
  );
}

interface Props {
  api: ApiAdmin;
  onFermer: () => void;
}

/**
 * Page d'administration (compte admin seulement), ouverte depuis le menu de la page des jeux,
 * plein écran comme le carnet : Invitations
 * (Générer → code montré une fois, Copier ; liste des codes), Avis (liste, Lu), Joueurs
 * (pseudo → Redonner → code temporaire). Le serveur refuse tout à un compte qui n'est pas admin.
 */
export function Admin({ api, onFermer }: Props) {
  const [onglet, setOnglet] = useState<Onglet>('invitations');
  const carte = useRef<HTMLDivElement>(null);
  const idPanneau = useId();
  useEffect(() => {
    carte.current?.focus();
  }, []);
  const noms: Record<Onglet, string> = {
    invitations: A.invitations,
    avis: A.avis,
    joueurs: A.joueurs,
  };
  return (
    <div className="voile voile-carnet">
      <div
        ref={carte}
        className="carnet admin"
        role="dialog"
        aria-modal="true"
        aria-label={A.titre}
        tabIndex={-1}
        data-testid="admin"
      >
        <EnTete titre={A.titre} nomFermer={T.boutons.fermer} onFermer={onFermer} />
        <div className="carnet-onglets" role="tablist" aria-label={A.titre}>
          {ONGLETS.map((o) => (
            <button
              key={o}
              type="button"
              role="tab"
              id={`${idPanneau}-${o}`}
              className="bouton carnet-onglet"
              aria-selected={onglet === o}
              aria-controls={idPanneau}
              onClick={() => setOnglet(o)}
            >
              {noms[o]}
            </button>
          ))}
        </div>
        <div
          id={idPanneau}
          className="carnet-panneau admin-panneau"
          role="tabpanel"
          aria-labelledby={`${idPanneau}-${onglet}`}
        >
          {onglet === 'invitations' && <Invitations api={api} />}
          {onglet === 'avis' && <ListeDesAvis api={api} />}
          {onglet === 'joueurs' && <Joueurs api={api} />}
        </div>
      </div>
    </div>
  );
}
