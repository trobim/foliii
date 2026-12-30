import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  ANCRES_NOTIFICATIONS,
  JEUX,
  TEXTES,
  TEXTES_AMIS_PORTAIL,
  TEXTES_CHAMPIONS,
  TEXTES_LETTRES,
  TEXTES_PARENTS,
  TEXTES_NOTIFICATIONS,
  TEXTES_PORTAIL,
  type Jeu,
  type JeuId,
} from '@foliii/content';
import { deuxPoints } from '@foliii/langues';
import { Admin, type ApiAdmin } from '../Admin';
import { BulleAvis, Trophee } from '../DessinsCourrier';
import { Dialogue } from '../Dialogues';
import { IconeCommune, IconeReglages } from '../Icones';
import type { Api } from '../api';
import type { Stockage } from '../sauvegarde';
import { remplir, TI } from '../textes';
import { useAncre } from '../useAncre';
import { useTemps } from '../useTemps';
import type { AttenteDefi, JeuFerme, Joueur } from '@foliii/protocol';
import cannonCarre from '../images/jeu-cannon-carre.webp';
import cannonLarge from '../images/jeu-cannon-large.webp';
import farmCarre from '../images/jeu-farm-carre.webp';
import farmLarge from '../images/jeu-farm-large.webp';
import logo from '../images/logo.webp';
import guardCarre from '../images/jeu-guard-carre.webp';
import guardLarge from '../images/jeu-guard-large.webp';
import machineCarre from '../images/jeu-machine-carre.webp';
import machineLarge from '../images/jeu-machine-large.webp';
import metalCarre from '../images/jeu-metal-carre.webp';
import metalLarge from '../images/jeu-metal-large.webp';
import popCarre from '../images/jeu-pop-carre.webp';
import popLarge from '../images/jeu-pop-large.webp';
import steamCarre from '../images/jeu-steam-carre.webp';
import steamLarge from '../images/jeu-steam-large.webp';
import tricycleCarre from '../images/jeu-tricycle-carre.webp';
import tricycleLarge from '../images/jeu-tricycle-large.webp';
import { Album, AlbumPose } from './Album';
import { Amis } from './Amis';
import { Annonce } from './Annonce';
import { CadeauJour } from './CadeauJour';
import { BadgeDefi, BanniereDefi, motDefi, versDefis } from './Defis';
import { Champions } from './Champions';
import { EntrerParents } from './CreeParParent';
import type { ProfilJoueur } from '../synchro';
import { LigneJoueur, MonProfil } from './MonProfil';
import { Installer } from './Installer';
import { appareilAEquiper } from './installer';
import { Messages } from './Messages';
import { banniereFermee, fermerBanniere, noterNouveauteVue, nouveautesVues } from './niveaux';
import { ProposerNotifications, ReglerNotifications } from './Notifications';
import { Decor, Prairie } from './Prairie';
import { ChoixLangue, NoteHorsLigne } from './Profil';
import { useListeAmis, type ApiAmisPortail } from './useListeAmis';
import { useAlbum } from './useAlbum';
import { useAccueil } from './useAccueil';
import { useDefis } from './useDefis';
import { useAdminNeufs } from './useAdminNeufs';
import { useHorsLigne } from './useHorsLigne';
import { useLettres, type ApiLettres } from './useLettres';
import { useNiveaux } from './useNiveaux';
import { useNotifications, type ApiNotifications } from './useNotifications';

const T = TEXTES_PORTAIL;

/** Une scène carrée, et une large pour le téléphone couché, titre compris. */
const SCENES: Readonly<Record<JeuId, { carre: string; large: string }>> = {
  farm: { carre: farmCarre, large: farmLarge },
  metal: { carre: metalCarre, large: metalLarge },
  pop: { carre: popCarre, large: popLarge },
  guard: { carre: guardCarre, large: guardLarge },
  tricycle: { carre: tricycleCarre, large: tricycleLarge },
  machine: { carre: machineCarre, large: machineLarge },
  steam: { carre: steamCarre, large: steamLarge },
  cannon: { carre: cannonCarre, large: cannonLarge },
};

/** Même condition que dans portail.css : pas assez de hauteur pour des scènes carrées. */
const COUCHE = '(min-aspect-ratio: 1/1) and (max-height: 599.98px)';

interface SceneProps {
  jeu: Jeu;
  joignable: boolean;
  /** Le niveau où en est le joueur : il remplit le coin de la carte et en suit l'arrondi (Fabio, 25 décembre 2026). */
  niveau: number | undefined;
  /** L'admin l'a fermé à ce joueur. */
  ferme: JeuFerme | 'pause' | undefined;
  /** Un ami y attend sa réponse. */
  defi: AttenteDefi | undefined;
  stockage: Stockage;
  /** Le temps donné par ses parents est fini : le jeu ne s'ouvre pas, une fenêtre le dit. */
  fini: () => boolean;
}

/** Une scène de jeu : toute l'image se touche, le bouton dit « Jouer » (ou « Bientôt », « En travaux », « Avec Internet »). */
function SceneJeu({ jeu, joignable, niveau, ferme, defi, stockage, fini }: SceneProps) {
  const neuf =
    !ferme && jeu.nouveau !== undefined && nouveautesVues(stockage)[jeu.id] !== jeu.nouveau;
  const jouable = jeu.ouvert && joignable && !ferme;
  const attente = ferme
    ? ferme === 'pause'
      ? TEXTES.compte.admin.pause.enPause
      : T[ferme]
    : jeu.ouvert
      ? T.internet
      : T.bientot;
  const image = (
    <>
      <picture>
        <source media={COUCHE} srcSet={SCENES[jeu.id].large} />
        <img className="jeu-image" src={SCENES[jeu.id].carre} alt="" />
      </picture>
      <span className="jeu-bouton" aria-hidden="true">
        {jouable ? T.jouer : attente}
      </span>
    </>
  );
  const carte = jouable ? (
    // Les réglages d'essai de l'adresse (?fps, ?qualite=…) suivent dans le jeu.
    <a
      className={`jeu jeu-${jeu.id}`}
      href={defi ? versDefis(jeu) : `${jeu.adresse}${window.location.search}`}
      aria-label={[
        deuxPoints(T.jouer, jeu.nom),
        ...(niveau === undefined ? [] : [remplir(T.niveau, { n: niveau })]),
        ...(neuf ? [T.nouveau] : []),
        ...(defi ? [motDefi(defi)] : []),
      ].join(', ')}
      onClick={(e) => {
        if (fini()) e.preventDefault();
        else if (jeu.nouveau !== undefined) noterNouveauteVue(stockage, jeu.id, jeu.nouveau);
      }}
    >
      {image}
    </a>
  ) : (
    <div
      className={`jeu jeu-${jeu.id} jeu-ferme`}
      role="img"
      aria-label={deuxPoints(jeu.nom, attente)}
    >
      {image}
    </div>
  );
  // Posés sur la carte, pas dedans : le lien les dit déjà dans son nom.
  return (
    <div className="jeu-place">
      {carte}
      {niveau !== undefined && (
        <span className="jeu-niveau" aria-hidden="true">
          {niveau}
        </span>
      )}
      {jouable && defi && <BadgeDefi defi={defi} />}
      {neuf && !(jouable && defi) && (
        <span className="jeu-nouveau" aria-hidden="true">
          {T.nouveau}
        </span>
      )}
    </div>
  );
}

interface Props {
  /** Le joueur connecté (null : parcours automatiques sans compte). */
  joueur: Joueur | null;
  api: Pick<
    Api,
    | 'cadeauJour'
    | 'ouvrirCadeauJour'
    | 'champions'
    | 'autocollants'
    | 'choisirAvatar'
    | 'changerPseudo'
    | 'accueil'
    | 'envoyerAvis'
    | 'noterTemps'
    | 'demanderPlus'
    | 'essayerCodeParents'
    | 'defis'
  > &
    ApiAdmin &
    ApiAmisPortail &
    ApiLettres &
    ApiNotifications;
  stockage: Stockage;
  /** Rien d'autre ne s'ouvre à l'arrivée : on peut proposer les notifications. */
  proposer: boolean;
  /** Un parent vient de choisir son code, avant que le serveur le redise. */
  codeParents: boolean;
  /** Pseudo ou avatar changé ; `avant` : le joueur quand la question est partie. */
  onProfil: (profil: ProfilJoueur, avant?: ProfilJoueur) => void;
  onDeconnecter: () => void;
}

/**
 * Choix du jeu (rendus choisis par Fabio le 25 décembre 2026). Tout en haut, sur une ligne, le logo
 * et des icônes : le cadeau s'il attend, les messages, les champions, le menu. Les jeux défilent
 * dessous, autant qu'il y en a, et Popcorn et Chocolat se promènent en bas de la page. Pas de titre écrit.
 */
export function ChoixJeu({
  joueur,
  api,
  stockage,
  proposer,
  codeParents,
  onProfil,
  onDeconnecter,
}: Props) {
  const [compteOuvert, setCompteOuvert] = useState(false);
  /** Déconnexion en cours : la ferme finit d'être envoyée. */
  const [depart, setDepart] = useState(false);
  const compte = useRef<HTMLButtonElement>(null);
  const horsLigne = useHorsLigne();
  const { fini, aCode } = useTemps(null, joueur?.id ?? null, api, () => false);
  const niveaux = useNiveaux(api, stockage, joueur, onProfil);
  const [course, setCourse] = useState(false);
  const trophee = useRef<HTMLButtonElement>(null);
  /** Le menu « Messages » : les lettres de l'admin et l'avis. */
  const [messages, setMessages] = useState(false);
  const { lettres, marquerLue } = useLettres(api, stockage, joueur?.id ?? null);
  const nouvelles = lettres.filter((l) => !l.lue).length;
  const bulle = useRef<HTMLButtonElement>(null);
  const fermerMessages = () => {
    flushSync(() => setMessages(false));
    bulle.current?.focus();
  };
  /** Les amis : un seul endroit pour tous les jeux, dans le menu (Fabio, 27 décembre 2026). */
  const [amis, setAmis] = useState(false);
  const { liste: listeAmis, relire: relireAmis } = useListeAmis(api, joueur?.id ?? null);
  const demandes = listeAmis?.demandesRecues.length ?? 0;
  /** L'album d'autocollants, commun à tous les jeux. */
  const [albumOuvert, setAlbumOuvert] = useState(false);
  const album = useAlbum(api, stockage, joueur?.id ?? null);
  /** Les outils de Fabio (invitations, avis, joueurs), ouverts depuis le menu. */
  const [admin, setAdmin] = useState<false | 'accueil' | 'plantages'>(false);
  /** Une alerte touchée rouvre l'espace admin, déjà ouvert ou pas, avec une liste fraîche. */
  const [alertes, setAlertes] = useState(0);
  const estAdmin = joueur?.admin === true;
  const lus = useAdminNeufs(api, estAdmin && !admin);
  const { annonce, fermes, enPause, fermerAnnonce } = useAccueil(
    api,
    stockage,
    joueur?.id ?? null,
    !admin,
  );
  /** Un défi dans un jeu fermé, ou inconnu de cette page, ne se montre pas. */
  const defis = useDefis(api, joueur?.id ?? null).flatMap((defi) => {
    const jeu = JEUX.find((j) => j.id === defi.jeu);
    return jeu?.ouvert && !fermes[jeu.id] ? [{ defi, jeu }] : [];
  });
  /** Fermée, la bannière ne revient que pour un défi arrivé ensuite ; les cartes gardent les leurs. */
  const [fermee, setFermee] = useState({ joueurId: '', depuis: -1 });
  const vueJusqua = Math.max(
    joueur ? banniereFermee(stockage, joueur.id) : -1,
    joueur?.id === fermee.joueurId ? fermee.depuis : -1,
  );
  const aAnnoncer = defis.find(({ defi }) => defi.depuis > vueJusqua);
  const fermerDefis = () => {
    if (!joueur) return;
    const depuis = Math.max(...defis.map(({ defi }) => defi.depuis));
    fermerBanniere(stockage, joueur.id, depuis);
    flushSync(() => setFermee({ joueurId: joueur.id, depuis }));
    compte.current?.focus({ preventScroll: true });
  };
  /** Sur la carte d'un jeu : à moi de jouer d'abord, sinon un résultat à voir. */
  const defiDe = (jeu: Jeu) => {
    const siens = defis.filter((d) => d.jeu === jeu).map((d) => d.defi);
    return siens.find((d) => d.etat === 'moi') ?? siens[0];
  };
  const adminNeufs = estAdmin ? lus.avis + lus.plantages : 0;
  const { avis: motAvis, plantages: motPlantages } = TEXTES.compte.admin;
  const nomAdminNeufs = [[motAvis, lus.avis] as const, [motPlantages.titre, lus.plantages] as const]
    .filter(([, n]) => n > 0)
    .map(([mot, n]) => deuxPoints(mot, String(n)))
    .join(', ');
  const nomDemandes = remplir(TEXTES_AMIS_PORTAIL.demandes, { n: demandes });
  /** Le chiffre sur la roue : ce qui attend dans le menu. */
  const enAttente = demandes + adminNeufs;
  const notifications = useNotifications(api, stockage, joueur?.id ?? null);
  const [aEquiper] = useState(appareilAEquiper);
  /** Sur iPhone et iPad, elles n'arrivent que dans Foliii posé sur l'écran d'accueil. */
  const installerDAbord =
    !notifications.possible && (aEquiper === 'iphone' || aEquiper === 'ipad') ? aEquiper : null;
  const [reglesNotifications, setReglesNotifications] = useState(false);
  const fermerNotifications = () => {
    flushSync(() => setReglesNotifications(false));
    compte.current?.focus();
  };
  const [profil, setProfil] = useState(false);
  const [parents, setParents] = useState(false);
  const revenirAuMenu = () => {
    setReglesNotifications(false);
    setProfil(false);
    setAmis(false);
    setParents(false);
    setCompteOuvert(true);
  };
  /** Ouvert depuis l'icône de l'écran d'accueil, et rien d'autre à l'écran : on propose, une fois. */
  const [accueilli, setAccueilli] = useState(false);
  const proposition =
    proposer &&
    !accueilli &&
    aEquiper === null &&
    notifications.aProposer &&
    !(
      course ||
      compteOuvert ||
      messages ||
      amis ||
      albumOuvert ||
      admin ||
      enPause ||
      depart ||
      reglesNotifications ||
      profil ||
      parents
    );
  const finirProposition = () => {
    notifications.dejaPropose();
    setAccueilli(true);
  };
  const {
    messages: versMessages,
    champions: versChampions,
    amis: versAmis,
    plantages: versPlantages,
  } = ANCRES_NOTIFICATIONS;
  const versUneFenetre = [versMessages, versChampions, versAmis, versPlantages];
  useAncre(versUneFenetre, joueur !== null, (ancre) => {
    setCompteOuvert(false);
    setReglesNotifications(false);
    setProfil(false);
    setParents(false);
    setAlbumOuvert(false);
    // L'alerte d'avant, touchée par un autre joueur de la tablette : rien à ouvrir.
    setAdmin(estAdmin && ancre === versPlantages && 'plantages');
    setAlertes((n) => n + 1);
    setMessages(ancre === versMessages);
    setAmis(ancre === versAmis);
    setCourse(ancre === versChampions);
  });
  const partir = () => {
    setDepart(true);
    void notifications.quitter().then(onDeconnecter);
  };
  const fermerAdmin = () => {
    flushSync(() => setAdmin(false));
    compte.current?.focus();
  };
  const fermerCompte = () => {
    // La page n'est plus inerte seulement après le rendu : le focus revient ensuite.
    flushSync(() => setCompteOuvert(false));
    compte.current?.focus();
  };
  useEffect(() => {
    if (!(compteOuvert || admin) || depart) return;
    const echap = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (admin) fermerAdmin();
      else fermerCompte();
    };
    document.addEventListener('keydown', echap);
    return () => document.removeEventListener('keydown', echap);
  }, [compteOuvert, admin, depart]);

  return (
    <>
      <main
        className="portail"
        data-testid="choix-jeu"
        inert={
          course ||
          compteOuvert ||
          messages ||
          amis ||
          albumOuvert ||
          admin !== false ||
          enPause ||
          reglesNotifications ||
          profil ||
          parents ||
          proposition
        }
      >
        <Decor />
        <header className="portail-haut">
          <h1 className="portail-titre">
            <img className="portail-logo" src={logo} alt={T.titre} />
          </h1>
          {joueur !== null && (
            <div className="portail-droite">
              <CadeauJour key={joueur.id} api={api} stockage={stockage} joueurId={joueur.id} />
              <button
                ref={bulle}
                type="button"
                className="bouton rond portail-messages"
                aria-label={
                  nouvelles > 0
                    ? remplir(TEXTES_LETTRES.nouvelles, { n: nouvelles })
                    : TEXTES_LETTRES.titre
                }
                aria-haspopup="dialog"
                disabled={depart}
                onClick={() => setMessages(true)}
              >
                <BulleAvis classe="portail-bulle" />
                {nouvelles > 0 && (
                  <span className="portail-pastille" aria-hidden="true">
                    {nouvelles}
                  </span>
                )}
              </button>
              <button
                ref={trophee}
                type="button"
                className="bouton rond"
                aria-label={TEXTES_CHAMPIONS.titre}
                aria-haspopup="dialog"
                disabled={depart}
                onClick={() => setCourse(true)}
              >
                <Trophee classe="portail-trophee" />
              </button>
              <button
                ref={compte}
                type="button"
                className="bouton rond portail-messages"
                aria-label={[
                  remplir(T.compte, { pseudo: joueur.pseudo }),
                  ...(demandes > 0 ? [nomDemandes] : []),
                  ...(adminNeufs > 0 ? [nomAdminNeufs] : []),
                ].join(', ')}
                aria-haspopup="dialog"
                aria-expanded={compteOuvert}
                onClick={() => setCompteOuvert(true)}
              >
                <IconeReglages classe="portail-roue" />
                {enAttente > 0 && (
                  <span className="portail-pastille" aria-hidden="true">
                    {enAttente}
                  </span>
                )}
              </button>
            </div>
          )}
        </header>
        <div className="portail-defile">
          <div className="portail-page">
            {annonce && <Annonce texte={annonce.texte} onOk={fermerAnnonce} />}
            {aAnnoncer && <BanniereDefi {...aAnnoncer} onFermer={fermerDefis} />}
            <div className="portail-jeux" inert={depart}>
              {JEUX.map((jeu) => (
                <SceneJeu
                  key={jeu.id}
                  jeu={jeu}
                  joignable={horsLigne.joignable(jeu)}
                  niveau={niveaux[jeu.id]}
                  ferme={fermes[jeu.id]}
                  defi={defiDe(jeu)}
                  stockage={stockage}
                  fini={fini}
                />
              ))}
            </div>
            <Prairie>
              {joueur !== null && (
                <AlbumPose neufs={album.neufs.size} onOuvrir={() => setAlbumOuvert(true)} />
              )}
            </Prairie>
          </div>
        </div>
      </main>
      {enPause && (
        <Dialogue titre={T.pause.titre} onAnnuler={() => undefined}>
          <p className="dialogue-texte">{T.pause.texte}</p>
          <p className="dialogue-texte">{T.pause.aide}</p>
          <div className="dialogue-boutons">
            <button
              type="button"
              className="bouton dialogue-bouton secondaire"
              disabled={depart}
              onClick={partir}
            >
              {T.deconnecter}
            </button>
          </div>
        </Dialogue>
      )}
      {compteOuvert && joueur !== null && (
        <Dialogue
          titre={T.menu}
          classe="fenetre-reglages fenetre-compte"
          fermer={TI.fermer}
          onAnnuler={() => {
            if (!depart) fermerCompte();
          }}
        >
          <LigneJoueur
            joueur={joueur}
            nom={TEXTES.compte.profil.titre}
            inactif={depart}
            onClick={() => {
              setCompteOuvert(false);
              setProfil(true);
            }}
          />
          <ChoixLangue inactif={depart} />
          <button
            type="button"
            className="bouton reglage-jeux"
            disabled={depart}
            onClick={() => {
              setCompteOuvert(false);
              setAmis(true);
            }}
          >
            <IconeCommune nom="joueurs" classe="reglage-icone" />
            {TEXTES_AMIS_PORTAIL.titre}
            {demandes > 0 && (
              <span className="admin-nouveau" role="img" aria-label={nomDemandes}>
                {demandes}
              </span>
            )}
          </button>
          {(notifications.possible || installerDAbord) && (
            <button
              type="button"
              className="bouton reglage-jeux"
              disabled={depart}
              onClick={() => {
                setCompteOuvert(false);
                setReglesNotifications(true);
              }}
            >
              <IconeCommune nom="cloche" classe="reglage-icone" />
              {TEXTES_NOTIFICATIONS.titre}
            </button>
          )}
          {(codeParents || aCode()) && (
            <button
              type="button"
              className="bouton reglage-jeux"
              disabled={depart}
              onClick={() => {
                setCompteOuvert(false);
                setParents(true);
              }}
            >
              <IconeCommune nom="parents" classe="reglage-icone" />
              {TEXTES_PARENTS.parents}
            </button>
          )}
          {joueur.admin && (
            <button
              type="button"
              className="bouton reglage-jeux"
              disabled={depart}
              onClick={() => {
                setCompteOuvert(false);
                setAdmin('accueil');
              }}
            >
              <IconeCommune nom="cadenas" classe="reglage-icone" />
              {TEXTES.compte.boutons.admin}
              {adminNeufs > 0 && (
                <span className="admin-nouveau" role="img" aria-label={nomAdminNeufs}>
                  {adminNeufs}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            className="bouton reglage-jeux"
            disabled={depart}
            aria-busy={depart}
            onClick={partir}
          >
            <IconeCommune nom="sortir" classe="reglage-icone" />
            {T.deconnecter}
          </button>
          <NoteHorsLigne etat={horsLigne.etat} />
        </Dialogue>
      )}
      {proposition && (
        <ProposerNotifications
          etat={notifications}
          onRate={() => {
            finirProposition();
            setReglesNotifications(true);
          }}
          onFermer={finirProposition}
        />
      )}
      {reglesNotifications &&
        joueur !== null &&
        (installerDAbord ? (
          <Installer
            appareil={installerDAbord}
            raison={TEXTES_NOTIFICATIONS.installer}
            pseudo={joueur.pseudo}
            onFermer={fermerNotifications}
          />
        ) : (
          <ReglerNotifications
            etat={notifications}
            onRetour={revenirAuMenu}
            onFermer={fermerNotifications}
          />
        ))}
      {profil && joueur !== null && (
        <MonProfil
          joueur={joueur}
          api={api}
          onChange={(j) => onProfil(j)}
          onRetour={revenirAuMenu}
          onFermer={() => {
            flushSync(() => setProfil(false));
            compte.current?.focus();
          }}
        />
      )}
      {parents && joueur !== null && (
        <EntrerParents
          api={api}
          onRetour={revenirAuMenu}
          onFermer={() => {
            flushSync(() => setParents(false));
            compte.current?.focus();
          }}
        />
      )}
      {admin && joueur?.admin && (
        <Admin key={alertes} api={api} depart={admin} onFermer={fermerAdmin} />
      )}
      {messages && joueur !== null && (
        <Messages api={api} lettres={lettres} onLue={marquerLue} onFermer={fermerMessages} />
      )}
      {amis && joueur !== null && (
        <Amis
          api={api}
          joueur={joueur}
          liste={listeAmis}
          relire={relireAmis}
          onRetour={revenirAuMenu}
          onFermer={() => {
            flushSync(() => setAmis(false));
            compte.current?.focus();
          }}
        />
      )}
      {albumOuvert && <Album album={album} onFermer={() => setAlbumOuvert(false)} />}
      {course && joueur !== null && (
        <Champions
          api={api}
          onFermer={() => {
            // La page n'est plus inerte seulement après le rendu : le focus revient ensuite.
            flushSync(() => setCourse(false));
            trophee.current?.focus();
          }}
        />
      )}
    </>
  );
}
