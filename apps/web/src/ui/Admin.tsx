import { deuxPoints } from '@foliii/langues';
import { useEffect, useRef, useState } from 'react';
import { JEUX, TEXTES, TEXTES_INVITATION, TEXTES_PARENTS } from '@foliii/content';
import { avatarDe, clePseudo, LETTRE_MAX_CARACTERES } from '@foliii/protocol';
import type { ListeAvis, ListeJoueurs, PlantageVu } from '@foliii/protocol';
import { AmisDe } from './AdminAmis';
import { Cadeaux, Choix } from './AdminCadeaux';
import { ReglerGroupe, type Groupe } from './AdminGroupes';
import { EffacerJoueur, RevenirEnArriere } from './AdminJoueur';
import { LienDesParents } from './AdminParents';
import { AccesDesJeux, Nouvelles } from './AdminPage';
import { nomPlantage, Plantages, UnPlantage } from './AdminPlantages';
import { VoirStatistiques } from './AdminStatistiques';
import {
  copier,
  Invitations,
  NouvelleInvitation,
  PartagerInvitation,
  type APartager,
} from './AdminInviter';
import type { Api } from './api';
import { dateCourte, depuisQuand, depuisQuandSeul } from './dates';
import { texteErreur, type ErreurCompte } from './Compte';
import { EnTete } from './Fenetre';
import { AvatarJoueur } from './AvatarJoueur';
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
  | 'effacerInvitation'
  | 'listerGroupes'
  | 'creerGroupe'
  | 'reglerGroupe'
  | 'effacerGroupe'
  | 'listerJoueurs'
  | 'listerAvis'
  | 'repondreAvis'
  | 'avisFait'
  | 'envoyerCadeau'
  | 'redonnerCode'
  | 'statistiques'
  | 'listerPlantages'
  | 'plantageRepare'
  | 'lireAnnonce'
  | 'publierAnnonce'
  | 'retirerAnnonce'
  | 'lireAccesJeux'
  | 'reglerAccesJeu'
  | 'reglerTesteur'
  | 'amisDuJoueur'
  | 'lierAmis'
  | 'delierAmis'
  | 'reglerPause'
  | 'effacerJoueur'
  | 'listerSauvegardes'
  | 'rendreSauvegarde'
  | 'lienParents'
  | 'creerLienParents'
  | 'couperLienParents'
>;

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

type AvisRecu = ListeAvis['avis'][number];

/** De quoi parle l'avis : un jeu, ou toute la collection (« accueil »). */
export const sujetAvis = (ecran: string | null) =>
  JEUX.find((j) => j.id === (ecran === 'ferme' ? 'farm' : ecran))?.nom ?? 'Foliii';

interface PropsAvis {
  api: ApiAdmin;
  liste: AvisRecu[] | null;
  panne: ErreurCompte | null;
  onChange: (id: AvisRecu['id'], suite: Partial<AvisRecu>) => void;
}

const ONGLETS = ['nouveaux', 'lus', 'faits'] as const;
type Onglet = (typeof ONGLETS)[number];
const ongletDe = (a: AvisRecu): Onglet => (a.fait ? 'faits' : a.lu ? 'lus' : 'nouveaux');

/** Un avis, la réponse envoyée ou à écrire, et « Fait ». */
function UnAvis({
  api,
  avis: a,
  onChange,
}: { avis: AvisRecu } & Pick<PropsAvis, 'api' | 'onChange'>) {
  /** Ce qu'on est en train d'écrire ; null : pas encore touché « Répondre ». */
  const [brouillon, setBrouillon] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);

  const faire = async (appel: Promise<{ ok: true } | { ok: false; erreur: ErreurCompte }>) => {
    setEnvoi(true);
    setErreur(null);
    const r = await appel;
    setEnvoi(false);
    if (!r.ok) setErreur(r.erreur);
    return r.ok;
  };
  const repondre = async () => {
    const texte = brouillon?.trim() ?? '';
    if (await faire(api.repondreAvis(a.id, texte))) onChange(a.id, { lu: true, reponse: texte });
  };
  const fait = async () => {
    if (await faire(api.avisFait(a.id))) onChange(a.id, { lu: true, fait: true });
  };

  return (
    <li className="admin-avis">
      <p className="admin-avis-tete">
        <IconeHumeur humeur={a.humeur} classe="admin-humeur" />
        <span className="admin-joueur-infos">
          <strong className="admin-joueur-pseudo">{a.pseudo}</strong>
          <span className="admin-date">{depuisQuandSeul(a.creeLe)}</span>
        </span>
      </p>
      <p className="admin-avis-humeur">
        {T.avis.humeurs[a.humeur]} · {sujetAvis(a.ecran)}
      </p>
      {a.texte && <p className="admin-avis-texte">{a.texte}</p>}
      {a.reponse !== null && (
        <p className="lettre-bulle lettre-admin">
          <span className="lettre-qui">{A.taReponse}</span>
          {a.reponse}
        </p>
      )}
      {a.reponse === null && brouillon !== null && (
        <textarea
          className="champ-saisie avis-texte"
          aria-label={A.taReponse}
          placeholder={A.taReponse}
          value={brouillon}
          maxLength={LETTRE_MAX_CARACTERES}
          rows={2}
          autoFocus
          onChange={(e) => setBrouillon(e.target.value)}
        />
      )}
      <Erreur erreur={erreur} />
      {!(a.fait && a.reponse !== null) && (
        <div className="admin-avis-boutons">
          {a.reponse === null &&
            (brouillon === null ? (
              <button
                type="button"
                className="bouton dialogue-bouton secondaire"
                onClick={() => setBrouillon('')}
              >
                {A.repondre}
              </button>
            ) : (
              <button
                type="button"
                className="bouton dialogue-bouton principal"
                disabled={envoi || brouillon.trim() === ''}
                aria-busy={envoi}
                onClick={() => void repondre()}
              >
                {T.boutons.envoyer}
              </button>
            ))}
          {!a.fait && (
            <button
              type="button"
              className="bouton dialogue-bouton secondaire admin-fait"
              disabled={envoi}
              onClick={() => void fait()}
            >
              {A.fait}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function ListeDesAvis({ api, liste, panne, onChange }: PropsAvis) {
  const [onglet, setOnglet] = useState<Onglet>('nouveaux');
  /** Répondu à l'instant : il reste sous les yeux jusqu'au prochain onglet. */
  const [reste, setReste] = useState<AvisRecu['id'] | null>(null);
  const montres = liste?.filter((a) => ongletDe(a) === onglet || (a.id === reste && !a.fait));

  return (
    <div className="admin-section">
      <Choix
        nom={A.avis}
        valeur={onglet}
        options={ONGLETS.map((v) => ({ v, texte: A.onglets[v] }))}
        onChoisir={(v) => {
          setOnglet(v);
          setReste(null);
        }}
      />
      <Erreur erreur={panne} />
      {!liste && !panne && <Chargement />}
      {montres?.length === 0 && <p className="admin-vide">{A.aucunAvis}</p>}
      {montres && montres.length > 0 && (
        <ul className="admin-liste" data-testid="admin-avis">
          {montres.map((a) => (
            <UnAvis
              key={String(a.id)}
              api={api}
              avis={a}
              onChange={(id, suite) => {
                setReste(id);
                onChange(id, suite);
              }}
            />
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

const quandVu = (j: JoueurVu) => (j.vuLe === null ? A.jamaisVu : depuisQuandSeul(j.vuLe));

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
                  <AvatarJoueur avatar={avatarDe(j)} />
                  <span className="admin-joueur-infos">
                    <span className="admin-joueur-pseudo">{j.pseudo}</span>
                    <span className="admin-date">{j.pause ? A.pause.enPause : quandVu(j)}</span>
                    <span className="admin-jeux">
                      {JEUX.filter(({ id }) => niveaux[id]).map(({ id, nom }) => (
                        <IconeJeu key={id} jeu={id} classe="" nom={nom} />
                      ))}
                    </span>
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
function FicheJoueur({
  api,
  joueur,
  onOffrir,
  onAmis,
  onParents,
  onRevenir,
  onEffacer,
  onChange,
}: {
  api: ApiAdmin;
  joueur: JoueurVu;
  onOffrir: () => void;
  onAmis: () => void;
  onParents: () => void;
  onRevenir: () => void;
  onEffacer: () => void;
  onChange: (suite: Partial<JoueurVu>) => void;
}) {
  const [code, setCode] = useState<string | null>(null);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const niveaux = niveauxDe(joueur.niveaux);
  const [sur, setSur] = useState<'code' | 'pause' | null>(null);

  const redonner = async () => {
    setSur(null);
    setEnvoi(true);
    setErreur(null);
    const r = await api.redonnerCode(joueur.pseudo);
    setEnvoi(false);
    if (r.ok) setCode(r.donnees.codeTemporaire);
    else setErreur(r.erreur);
  };

  const changerTesteur = async () => {
    setEnvoi(true);
    setErreur(null);
    const r = await api.reglerTesteur(joueur.id, !joueur.testeur);
    setEnvoi(false);
    if (r.ok) onChange({ testeur: !joueur.testeur });
    else setErreur(r.erreur);
  };
  const changerPause = async () => {
    setSur(null);
    setEnvoi(true);
    setErreur(null);
    const r = await api.reglerPause(joueur.id, !joueur.pause);
    setEnvoi(false);
    if (r.ok) onChange({ pause: !joueur.pause });
    else setErreur(r.erreur);
  };
  /** Un premier appui demande « Sûr ? », un deuxième (pas un double-clic) le fait. */
  const demander = (quoi: 'code' | 'pause', fait: () => Promise<void>) => (e: React.MouseEvent) => {
    if (sur !== quoi) setSur(quoi);
    else if (e.detail < 2) void fait();
  };

  return (
    <div className="admin-section" data-testid="admin-fiche">
      <div className="admin-joueur">
        <AvatarJoueur avatar={avatarDe(joueur)} />
        <span className="admin-joueur-nom">
          {joueur.pause && <strong className="admin-pause">{A.pause.enPause}</strong>}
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
      {/* L'admin voit déjà tous les jeux des testeurs. */}
      {!joueur.admin && (
        <button
          type="button"
          role="switch"
          className="bouton admin-testeur"
          aria-checked={joueur.testeur}
          disabled={envoi}
          onClick={() => void changerTesteur()}
        >
          <span className="admin-joueur-nom">
            {A.testeur}
            <span className="admin-date">{A.testeurAide}</span>
          </span>
          <span className="interrupteur-piste" aria-hidden="true">
            <span className="interrupteur-bouton" />
          </span>
        </button>
      )}
      <h3 className="admin-sous-titre">{A.faire}</h3>
      <div className="admin-actions">
        {/* Le serveur refuse pour un compte admin. Un seul code à la fois : un deuxième appui
            annulerait celui qu'on vient de copier. */}
        {!joueur.admin && (
          <button
            type="button"
            className="bouton reglage-jeux admin-tuile"
            disabled={envoi || code !== null}
            onClick={demander('code', redonner)}
          >
            <IconeCommune nom="cadenas" />
            {sur === 'code' ? A.amis.sur : A.nouveauCode}
          </button>
        )}
        <button type="button" className="bouton reglage-jeux admin-tuile" onClick={onOffrir}>
          <IconeCommune nom="cadeau" />
          {A.cadeau}
        </button>
        <button type="button" className="bouton reglage-jeux admin-tuile" onClick={onAmis}>
          <IconeCommune nom="joueurs" />
          {A.amis.bouton}
        </button>
        <button type="button" className="bouton reglage-jeux admin-tuile" onClick={onParents}>
          <IconeCommune nom="partager" />
          {TEXTES_PARENTS.lien}
        </button>
        <button type="button" className="bouton reglage-jeux admin-tuile" onClick={onRevenir}>
          <IconeCommune nom="remonter" />
          {A.retourArriere.bouton}
        </button>
        {!joueur.admin && (
          <>
            <button
              type="button"
              className="bouton reglage-jeux admin-tuile"
              disabled={envoi}
              onClick={joueur.pause ? () => void changerPause() : demander('pause', changerPause)}
            >
              <IconeCommune nom={joueur.pause ? 'jouer' : 'pause'} />
              {joueur.pause ? A.pause.reprendre : sur === 'pause' ? A.amis.sur : A.pause.bouton}
            </button>
            <button
              type="button"
              className="bouton reglage-jeux admin-tuile admin-danger"
              onClick={onEffacer}
            >
              <IconeCommune nom="corbeille" />
              {A.effacer.bouton}
            </button>
          </>
        )}
      </div>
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
  /** L'écran montré d'abord : une notification mène aux plantages. */
  depart?: 'accueil' | 'plantages';
  onFermer: () => void;
}

/** Les tuiles de l'accueil, dans l'ordre. */
const TUILES = [
  { ecran: 'joueurs', icone: 'joueurs', nom: A.joueurs },
  { ecran: 'avis', icone: 'avis', nom: A.avis },
  { ecran: 'cadeaux', icone: 'cadeau', nom: A.cadeaux },
  { ecran: 'nouvelles', icone: 'annonce', nom: A.nouvelles.titre },
  { ecran: 'statistiques', icone: 'statistiques', nom: A.statistiques.titre },
  { ecran: 'jeux', icone: 'jeux', nom: A.jeux.titre },
  { ecran: 'plantages', icone: 'alerte', nom: A.plantages.titre },
] as const;
type Tuile = (typeof TUILES)[number]['ecran'];
type EcranAdmin =
  | 'accueil'
  | Tuile
  | 'inviter'
  | 'groupe'
  | 'nouvelleInvitation'
  | 'autreLien'
  | 'partager'
  | 'joueur'
  | 'offrir'
  | 'amis'
  | 'parents'
  | 'revenir'
  | 'effacer'
  | 'plantage';

/**
 * L'espace admin (compte admin seulement), ouvert depuis le menu de la page des jeux : l'accueil et
 * ses tuiles, puis les joueurs (inviter, fiche d'un joueur), les avis, les cadeaux, les nouvelles, les
 * statistiques, l'ouverture des jeux et leurs plantages. Sur une tablette, les tuiles restent à gauche. Le serveur refuse tout à un compte qui n'est pas admin.
 */
export function Admin({ api, depart = 'accueil', onFermer }: Props) {
  const [ecran, setEcran] = useState<EcranAdmin>(depart);
  const [choisi, setChoisi] = useState<JoueurVu | null>(null);
  const [invitation, setInvitation] = useState<APartager | null>(null);
  /** Le groupe à changer ; null : un nouveau. */
  const [groupe, setGroupe] = useState<Groupe | null>(null);
  /** Gardé quand on revient d'une fiche. */
  const [cherche, setCherche] = useState('');
  const [joueurs, setJoueurs] = useState<JoueurVu[] | null>(null);
  const [panneJoueurs, setPanneJoueurs] = useState<ErreurCompte | null>(null);
  const [avis, setAvis] = useState<AvisRecu[] | null>(null);
  const [panneAvis, setPanneAvis] = useState<ErreurCompte | null>(null);
  const [plantages, setPlantages] = useState<PlantageVu[] | null>(null);
  const [pannePlantages, setPannePlantages] = useState<ErreurCompte | null>(null);
  const [plantage, setPlantage] = useState<PlantageVu | null>(null);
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
    void api.listerPlantages().then((r) => {
      if (!actif) return;
      if (r.ok) setPlantages(r.donnees.plantages);
      else setPannePlantages(r.erreur);
    });
    return () => {
      actif = false;
    };
  }, [api]);

  /** Le chiffre rouge d'une tuile. */
  const neufs: Partial<Record<Tuile, number>> = {
    avis: avis?.filter((a) => !a.lu).length ?? 0,
    plantages: plantages?.filter((p) => !p.repare).length ?? 0,
  };
  const titres: Record<EcranAdmin, string> = {
    accueil: A.titre,
    joueurs: A.joueurs,
    inviter: A.inviter,
    groupe: groupe?.nom ?? TEXTES_INVITATION.groupes.nouveau,
    nouvelleInvitation: TEXTES_INVITATION.nouvelle,
    autreLien: invitation?.nom || TEXTES_INVITATION.nouvelle,
    partager: invitation?.nom || TEXTES_INVITATION.nouvelle,
    joueur: choisi?.pseudo ?? A.joueurs,
    avis: A.avis,
    cadeaux: A.cadeaux,
    offrir: A.offrir,
    statistiques: A.statistiques.titre,
    nouvelles: A.nouvelles.titre,
    jeux: A.jeux.titre,
    plantages: A.plantages.titre,
    plantage: plantage ? nomPlantage(plantage) : A.plantages.titre,
    revenir: A.retourArriere.titre,
    effacer: remplir(A.effacer.titre, { pseudo: choisi?.pseudo ?? '' }),
    amis: remplir(A.amis.titre, { pseudo: choisi?.pseudo ?? '' }),
    parents: remplir(TEXTES_PARENTS.lienTitre, { pseudo: choisi?.pseudo ?? '' }),
  };
  /** L'écran d'avant, et la tuile dont on vient. */
  const avant: Record<EcranAdmin, EcranAdmin | null> = {
    accueil: null,
    joueurs: 'accueil',
    inviter: 'joueurs',
    groupe: 'inviter',
    nouvelleInvitation: 'inviter',
    autreLien: 'partager',
    partager: 'inviter',
    joueur: 'joueurs',
    offrir: 'joueur',
    avis: 'accueil',
    cadeaux: 'accueil',
    statistiques: 'accueil',
    nouvelles: 'accueil',
    jeux: 'accueil',
    plantages: 'accueil',
    plantage: 'plantages',
    amis: 'joueur',
    parents: 'joueur',
    revenir: 'joueur',
    effacer: 'joueur',
  };
  const retour = avant[ecran];
  const tuile =
    TUILES.find((t) => t.ecran === ecran || t.ecran === avant[ecran])?.ecran ?? 'joueurs';
  return (
    <div className="voile voile-carnet">
      <div
        ref={carte}
        className={`carnet admin${retour === null || retour === 'accueil' ? ' admin-racine' : ''}`}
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
          retour={retour === null ? undefined : { nom: A.retour, onRetour: () => setEcran(retour) }}
        />
        <div className="admin-corps" data-ecran={ecran}>
          <nav className="admin-accueil" aria-label={A.titre}>
            {TUILES.map((t) => (
              <button
                key={t.ecran}
                type="button"
                className="bouton reglage-jeux admin-tuile"
                aria-current={tuile === t.ecran ? 'page' : undefined}
                onClick={() => setEcran(t.ecran)}
              >
                <IconeCommune nom={t.icone} />
                {t.nom}
                {(neufs[t.ecran] ?? 0) > 0 && (
                  <span className="admin-nouveau">
                    <span className="masque">{deuxPoints(A.nonLu, '')}</span>
                    {neufs[t.ecran]}
                  </span>
                )}
              </button>
            ))}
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
            {ecran === 'inviter' && (
              <Invitations
                api={api}
                attente={<Chargement />}
                onNouvelle={() => setEcran('nouvelleInvitation')}
                onPartager={(i) => {
                  setInvitation(i);
                  setEcran('partager');
                }}
                onGroupe={(g) => {
                  setGroupe(g);
                  setEcran('groupe');
                }}
              />
            )}
            {ecran === 'groupe' &&
              (joueurs ? (
                <ReglerGroupe
                  key={groupe?.id ?? 'nouveau'}
                  api={api}
                  groupe={groupe}
                  joueurs={joueurs}
                  onFini={() => setEcran((e) => (e === 'groupe' ? 'inviter' : e))}
                />
              ) : panneJoueurs ? (
                <Erreur erreur={panneJoueurs} />
              ) : (
                <Chargement />
              ))}
            {(ecran === 'nouvelleInvitation' || ecran === 'autreLien') && (
              <NouvelleInvitation
                key={ecran}
                groupe={
                  ecran === 'autreLien' && invitation?.groupe !== undefined
                    ? { id: invitation.groupe, nom: invitation.nom }
                    : null
                }
                api={api}
                joueurs={joueurs}
                pret={joueurs !== null || panneJoueurs !== null}
                onCreee={(i) => {
                  setInvitation(i);
                  // Réponse lente : l'admin est peut-être parti ailleurs, la liste la lui montrera.
                  setEcran((e) =>
                    e === 'nouvelleInvitation' || e === 'autreLien' ? 'partager' : e,
                  );
                }}
              />
            )}
            {ecran === 'partager' && invitation && (
              <PartagerInvitation
                key={invitation.code}
                invitation={invitation}
                onAutreLien={() => setEcran('autreLien')}
              />
            )}
            {ecran === 'joueur' && choisi && (
              <FicheJoueur
                key={choisi.id}
                api={api}
                joueur={choisi}
                onOffrir={() => setEcran('offrir')}
                onAmis={() => setEcran('amis')}
                onParents={() => setEcran('parents')}
                onRevenir={() => setEcran('revenir')}
                onEffacer={() => setEcran('effacer')}
                onChange={(suite) => {
                  // Réponse lente : une autre fiche est peut-être ouverte.
                  setChoisi((c) => (c?.id === choisi.id ? { ...c, ...suite } : c));
                  setJoueurs(
                    (l) => l?.map((j) => (j.id === choisi.id ? { ...j, ...suite } : j)) ?? null,
                  );
                }}
              />
            )}
            {ecran === 'cadeaux' && (
              <Cadeaux key="tous" api={api} joueurs={joueurs} panneJoueurs={panneJoueurs} pour="" />
            )}
            {ecran === 'offrir' && choisi && (
              <Cadeaux
                key={choisi.id}
                api={api}
                joueurs={joueurs}
                panneJoueurs={panneJoueurs}
                pour={choisi.id}
              />
            )}
            {ecran === 'amis' && choisi && (
              <AmisDe api={api} joueur={choisi} joueurs={joueurs} attente={<Chargement />} />
            )}
            {ecran === 'parents' && choisi && (
              <LienDesParents key={choisi.id} api={api} joueur={choisi} attente={<Chargement />} />
            )}
            {ecran === 'revenir' && choisi && (
              <RevenirEnArriere api={api} joueur={choisi} attente={<Chargement />} />
            )}
            {ecran === 'effacer' && choisi && (
              <EffacerJoueur
                api={api}
                joueur={choisi}
                onAnnuler={() => setEcran('joueur')}
                onEfface={() => {
                  setJoueurs((l) => l?.filter((j) => j.id !== choisi.id) ?? null);
                  // Ses avis sont partis avec lui.
                  setAvis((l) => l?.filter((a) => a.pseudo !== choisi.pseudo) ?? null);
                  setCherche('');
                  // Réponse lente : l'admin a pu quitter la fiche de ce joueur, il reste où il est.
                  setEcran((e) =>
                    ['joueur', 'offrir', 'amis', 'parents', 'revenir', 'effacer'].includes(e)
                      ? 'joueurs'
                      : e,
                  );
                }}
              />
            )}
            {ecran === 'nouvelles' && <Nouvelles api={api} />}
            {ecran === 'jeux' && <AccesDesJeux api={api} attente={<Chargement />} />}
            {ecran === 'plantages' && (
              <Plantages
                liste={plantages}
                panne={pannePlantages}
                attente={<Chargement />}
                onChoisir={(p) => {
                  setPlantage(p);
                  setEcran('plantage');
                }}
              />
            )}
            {ecran === 'plantage' && plantage && (
              <UnPlantage
                key={plantage.id}
                api={api}
                plantage={plantage}
                onRepare={() => {
                  setPlantages(
                    (l) =>
                      l?.map((p) =>
                        p.id === plantage.id ? { ...p, repare: true, revenu: false } : p,
                      ) ?? null,
                  );
                  // Réponse lente : l'admin est peut-être parti ailleurs.
                  setEcran((e) => (e === 'plantage' ? 'plantages' : e));
                }}
              />
            )}
            {ecran === 'statistiques' && <VoirStatistiques api={api} attente={<Chargement />} />}
            {ecran === 'avis' && (
              <ListeDesAvis
                api={api}
                liste={avis}
                panne={panneAvis}
                onChange={(id, suite) =>
                  setAvis((l) => l?.map((a) => (a.id === id ? { ...a, ...suite } : a)) ?? null)
                }
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
