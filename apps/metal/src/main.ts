import { TEXTES_DEFIS } from '@foliii/content/defis';
import { nouveauDe, TEXTES_NOUVEAUTES } from '@foliii/content/jeux';
import { ANCRES_NOTIFICATIONS } from '@foliii/content/notifications';
import { remplir, t } from '@foliii/langues';
import { charger } from './chargement';
import { Clavier } from './entrees/clavier';
import { boutonPause, lireManette, manettes } from './entrees/manette';
import { Tactile } from './entrees/tactile';
import {
  A_GAGNER,
  ARMES,
  htmlBilan,
  htmlDifficulte,
  htmlDifficultes,
  htmlForces,
  htmlHeros,
  htmlMedailles,
  htmlMondes,
  htmlNiveaux,
  htmlParties,
  htmlRappel,
  image as imageMenu,
  LIEUX,
  NOMS,
  FINS,
  phraseArme,
  phraseCarte,
} from './menus';
import { astuce, htmlOnglets, remplirClassement, type Onglet } from './menus/classement';
import { htmlBilanDefi, htmlBut, IMAGES_NEUF, NEUF, TEXTES_SCENE } from './menus/defis';
import { htmlArme, htmlMission, MISSION_REUSSIE } from './menus/jour';
import { Parties } from './parties';
import type { Commande, Heros, Monde } from './regles';
import {
  avancer,
  borner,
  bossBattu,
  commence,
  creerDefi,
  creerMonde,
  difficulteDe,
  donnerMission,
  Enregistreur,
  estOuvert,
  finir,
  finirMission,
  forceArme,
  HAUTEUR_VUE,
  HEROS_A_GAGNER,
  herosOuvert,
  jourA,
  jourDe,
  LARGEUR_VUE,
  medaillesGagnees,
  MONDES,
  ORDRE,
  mondeDe,
  NIVEAUX,
  niveauActuel,
  niveauApres,
  niveauDefi,
  noter,
  oublier,
  noteGagnee,
  nouvellePartie,
  ouvrir,
  prendreCaisse,
  prochaineArme,
  RAGE,
  recevoirCadeaux,
  Rediffusion,
  reprendre,
  RIEN,
  robot,
  trouverBoss,
} from './regles';
import fondTitre from './menus/images/fond-titre.webp';
import piedsPopcorn from './rendu/images/popcorn.png';
import piedsChocolat from './rendu/images/chocolat.png';
import piedsMimou from './rendu/images/mimou.png';
import piedsPoupi from './rendu/images/poupi.png';
import { Peintre } from './rendu/peintre';
import type { Bouton } from './regles';
import { chargerImage, chargerPlanches } from './rendu/sprites';
import { musiqueDe, Sons } from './sons';
import {
  brancherVolumes,
  Fenetre,
  garderAJour,
  garderHorsLigne,
  icone,
  montrerVolumes,
  Nouveautes,
  pageNouveautes,
  type Icone,
} from '@foliii/navigateur';
import { Defis, type PartieDefi } from '@foliii/navigateur/defis';
import { CarnetParties } from '@foliii/navigateur/parties';
import { suivreTemps } from '@foliii/navigateur/temps';
import {
  DifficulteMetalSchema,
  NIVEAUX_METAL,
  type DifficulteMetal,
  type LigneClassementMetal,
  type NiveauMetal,
  type PartieMetal,
} from '@foliii/protocol';
import { feterAutocollants, okAutocollants } from '@foliii/navigateur/autocollants';
import { mesuresMetal } from '@foliii/protocol';

type Ecran =
  | 'chargement'
  | 'titre'
  | 'parties'
  | 'effacer'
  | 'heros'
  | 'carte'
  | 'records'
  | 'options'
  | 'jeu'
  | 'pause'
  | 'perdu'
  | 'gagne';
const PAS_MS = 1000 / 60;
/** Adresses d'essai : ?niveau=serre&reprise=5 commence au boss, ?robot laisse le robot jouer, ?heros ouvre tous les héros, ?difficulte=difficile la choisit. */
const essai = new URLSearchParams(location.search);
/** Une partie d'essai ne s'enregistre pas. */
const BROUILLON = ['niveau', 'reprise', 'robot', 'heros', 'difficulte'].some((e) => essai.has(e));
const niveauEssai = NIVEAUX_METAL.find((n) => n === essai.get('niveau') && n in NIVEAUX);

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
const PIEDS: Record<Heros, string> = {
  popcorn: piedsPopcorn,
  chocolat: piedsChocolat,
  mimou: piedsMimou,
  poupi: piedsPoupi,
};
const toile = $<HTMLCanvasElement>('#toile');
const zoneTactile = $('#tactile');
const boutonSolo = $('.bouton-jeu.solo');
const pauseBouton = $('#bouton-pause');

let ecran: Ecran = 'chargement';
let monde: Monde = creerMonde('popcorn');
/** La démonstration (robot) qui tourne derrière le titre. */
let demo = true;
let auDoigt = matchMedia('(pointer: coarse)').matches;

/** Stockage du navigateur ; en navigation privée stricte, la mémoire de la page. */
function ouvrirStockage(): Pick<Storage, 'getItem' | 'setItem'> {
  try {
    window.localStorage.getItem('popcorn-metal');
    return window.localStorage;
  } catch {
    const memoire = new Map<string, string>();
    return {
      getItem: (c) => memoire.get(c) ?? null,
      setItem: (c, v) => void memoire.set(c, v),
    };
  }
}
/** À l'essai, on lit les vraies parties mais rien ne s'écrit, ni sur l'appareil ni dans le compte. */
function pourEssayer(vrai: ReturnType<typeof ouvrirStockage>): typeof vrai {
  const memoire = new Map<string, string>();
  return {
    getItem: (c) => memoire.get(c) ?? vrai.getItem(c),
    setItem: (c, v) => void memoire.set(c, v),
  };
}
const stockage = BROUILLON ? pourEssayer(ouvrirStockage()) : ouvrirStockage();
const leFetch: typeof fetch = (quoi, o) =>
  BROUILLON && (o?.method ?? 'GET') !== 'GET'
    ? Promise.reject(new TypeError('essai'))
    : fetch(quoi, o);
const parties = new Parties(stockage, leFetch, Date.now);
const carnet = new CarnetParties(stockage, leFetch, 'metal');
/** La partie choisie, celle que le jeu fait avancer. */
let courante: string | null = parties.recente?.id ?? null;
/** Place demandée pour une partie neuve ; null : la page des héros change la partie choisie. */
let creation: { place: number | undefined } | null = null;
if (import.meta.env.PROD) garderHorsLigne();
const nouveautes = new Nouveautes(stockage, 'metal', nouveauDe('metal'));
/** Le défi en cours : ce qu'on y joue, ce qu'on en retient, et l'ami revu à côté. */
let defi: {
  partie: PartieDefi<'metal'>;
  moi: Enregistreur;
  lui: Rediffusion | null;
} | null = null;
/** Depuis une notification ou la page des jeux. */
const versDefis = (): boolean => location.hash === ANCRES_NOTIFICATIONS.defis;
/** Nouvelle version du jeu : jamais pendant un niveau, ni la pause. */
const rienEnCours = () =>
  !$<HTMLDialogElement>('#fenetre').open &&
  ['chargement', 'titre', 'parties', 'carte'].includes(ecran);
const version = garderAJour({
  calme: rienEnCours,
  avant: () => parties.envoyer(),
});
/** Le temps joué, et les limites de ses parents. */
const temps = suivreTemps({ jeu: 'metal', calme: rienEnCours, pause: () => pause() });
let herosVu: Heros = 'popcorn';
const CLE_HEROS = 'popcorn-metal.heros';
/** Mimou et Poupi se gagnent ; une fois gagnés, ils servent dans toutes les parties. */
function ouvertAuJoueur(h: Heros): boolean {
  if (essai.has('heros')) return true;
  const gagnes = (stockage.getItem(CLE_HEROS) ?? '').split(' ');
  if (!herosOuvert(h, parties.liste, gagnes)) return false;
  if (HEROS_A_GAGNER[h] && !gagnes.includes(h))
    try {
      stockage.setItem(CLE_HEROS, [...gagnes, h].join(' ').trim());
    } catch {
      // Stockage plein : les parties s'en souviennent.
    }
  return true;
}
/** À la victoire et avant d'effacer une partie : ce qui est gagné le reste. */
const retenirHeros = (): void =>
  (Object.keys(PIEDS) as Heros[]).forEach((h) => void ouvertAuJoueur(h));
let niveauVu: NiveauMetal = 'potager';
/** La page de la carte : on peut regarder un monde encore fermé. */
let mondeVu = 0;
/** Le niveau gagné à l'instant : sa note se tamponne sur la carte. */
let neuf: NiveauMetal | null = null;
const CLE_DIFFICULTE = 'popcorn-metal.difficulte';
/** Celle de la partie choisie ; avant toute partie, le dernier choix fait sur cet appareil. */
function difficulte(): DifficulteMetal {
  const p = partie();
  return p ? difficulteDe(p) : dernierChoix();
}
const dernierChoix = (): DifficulteMetal =>
  DifficulteMetalSchema.catch('moyen').parse(
    essai.get('difficulte') ?? stockage.getItem(CLE_DIFFICULTE),
  );
function choisirDifficulte(d: DifficulteMetal): void {
  try {
    stockage.setItem(CLE_DIFFICULTE, d);
  } catch {
    // Stockage plein : la partie s'en souvient.
  }
  if (courante) parties.modifier(courante, (p) => ({ ...p, difficulte: d }));
}
/** L'onglet ouvert dans les records, et le dernier classement reçu du serveur. */
let onglet: Onglet = 'total';
let classement: LigneClassementMetal[] | 'attente' | 'panne' = 'attente';
/** Cadeaux du jour ouverts sur la page des jeux, selon le serveur. */
let cadeaux = 0;
/** Pas de jeu pas encore ajoutés au temps de la partie. */
let pasJoues = 0;
/** D'où l'on est entré dans chaque page, pour sa flèche de retour ou sa croix. */
const origines: Partial<Record<Ecran, Ecran>> = {};

// Les mêmes petits dessins que dans les menus des autres jeux.
for (const e of document.querySelectorAll<HTMLElement>('[data-icone]'))
  e.innerHTML = icone(e.dataset.icone as Icone);

const sons = new Sons();
// La même règle que #tourner dans style.css : téléphone debout, le jeu est caché, donc en pause.
const debout = matchMedia('(orientation: portrait) and (max-width: 600px)');
/** Une fenêtre par-dessus l'écran : le jeu se fige derrière. */
const fenetre = new Fenetre($<HTMLDialogElement>('#fenetre'), {
  mots: {
    menu: t('MENU'),
    fermer: t('Fermer'),
    retour: t('Retour'),
    reprendre: t('REPRENDRE'),
    rejouer: t('REJOUER'),
    carte: t('CARTE'),
    changer: t('CHANGER DE JEU'),
    son: t('SON'),
    musique: t('MUSIQUE'),
  },
  figer: () => {
    clavier.relacher();
    tactile.relacher();
  },
  touche: () => sons.reveiller(),
  tout: () => sortir(),
  debout,
});
/** Ferme la fenêtre ; derrière, un défi déjà fini n'a plus rien à montrer : on retourne à la carte. */
function sortir(): void {
  fenetre.fermer();
  if (ecran === 'jeu' && monde.phase !== 'jeu') aller(partie() ? 'carte' : 'titre');
}
const clavier = new Clavier(() => ecran === 'jeu' && !fenetre.ouverte);
const tactile = new Tactile(zoneTactile, $('#stick'), $('#pouce'));
const planches = await charger(chargerPlanches(), [
  chargerImage(fondTitre),
  ...[...document.querySelectorAll<HTMLImageElement>('.titre img')].map((i) => i.decode()),
  // La police sert aussi dans l'image du jeu.
  document.fonts.load('8px "Press Start 2P"'),
]);
const peintre = new Peintre(toile, planches);
const mouvementReduit = matchMedia('(prefers-reduced-motion: reduce)');
const CLE_CALME = 'popcorn-metal.calme';
/** Le choix du joueur dans OPTIONS, sinon celui de son appareil. */
const reglerCalme = (): void => {
  const choix = stockage.getItem(CLE_CALME);
  peintre.calme = choix === null ? mouvementReduit.matches : choix === '1';
};
reglerCalme();
mouvementReduit.addEventListener('change', reglerCalme);

// --- Taille : 360 de haut, la largeur suit l'écran ----------------------------------------------

function ajuster(): void {
  const { innerWidth: l, innerHeight: h } = window;
  const largeur = Math.round(borner((l / h) * HAUTEUR_VUE, LARGEUR_VUE.min, LARGEUR_VUE.max));
  const echelle = Math.min(l / largeur, h / HAUTEUR_VUE);
  toile.style.width = `${Math.floor(largeur * echelle)}px`;
  toile.style.height = `${Math.floor(HAUTEUR_VUE * echelle)}px`;
  monde.largeurVue = largeur;
  if (toile.width !== largeur || toile.height !== HAUTEUR_VUE) peintre.taille(largeur);
}
window.addEventListener('resize', ajuster);
/** « Changer de jeu » n'y apparaît qu'une fois le jeu vu couché : en arrivant, on demande juste de tourner. */
const montrerSortie = (): void => {
  if (!debout.matches) $('#tourner a').hidden = false;
};
montrerSortie();
debout.addEventListener('change', montrerSortie);
debout.addEventListener('change', () => {
  if (debout.matches) pause();
  fenetre.reposer();
});

// --- Écrans ---------------------------------------------------------------------------------------

function aller(vers: Ecran, enArriere = false): void {
  // Depuis la pause, on peut quitter : le temps de jeu est rangé d'abord.
  if (ecran === 'jeu' || ecran === 'pause') rangerTemps();
  if (vers !== 'jeu' && vers !== 'pause') defi = null;
  if (!enArriere) origines[vers] = ecran;
  if (vers === 'heros' && ecran === 'titre' && !creation && !partie())
    creation = { place: undefined };
  if (vers === 'titre' || vers === 'parties') creation = null;
  if (vers === 'titre' || (vers === 'parties' && !partie())) courante = parties.recente?.id ?? null;
  // La note ne se tamponne qu'une fois, en arrivant de la victoire.
  if (vers !== 'carte' || ecran !== 'gagne') neuf = null;
  const depuisUneFenetre = ecran === 'records' || ecran === 'options';
  ecran = vers;
  document.documentElement.dataset.ecran = vers;
  for (const s of document.querySelectorAll<HTMLElement>('.ecran'))
    s.hidden = s.dataset.ecran !== vers;
  clavier.relacher();
  tactile.relacher();
  pauseBouton.hidden = vers !== 'jeu';
  montrerTactile();
  if (vers === 'titre' && !demo) lancerDemo();
  if (vers === 'heros') herosVu = (creation ? null : partie()?.heros) ?? herosVu;
  if (vers === 'carte') {
    voirLeJour();
    const p = partie();
    if (!p) return aller('titre');
    // Au retour des records ou du menu, le niveau regardé reste choisi.
    if (!depuisUneFenetre)
      niveauVu = niveauEssai ?? (neuf ? niveauApres(p, neuf) : niveauActuel(p));
    mondeVu = mondeDe(niveauVu);
  }
  montrer();
  if (vers !== 'jeu')
    sons.jouerMusique(['pause', 'perdu', 'gagne'].includes(vers) ? null : 'potager');
  // Clavier et manette : le premier bouton est prêt, on valide tout de suite.
  const choisi = document.querySelector<HTMLElement>(
    ':is(.carte, .records):not([hidden]) :is(.niveaux, .onglets) [aria-pressed=true]:enabled, .victoire:not([hidden]) .principal, .ecran:not([hidden]) [data-fait=reprendre]',
  );
  (choisi ?? boutons()[0])?.focus({ preventScroll: true });
  if (vers === 'titre' || vers === 'carte') version.arrivee();
  if (vers === 'carte') direLesNouveautes();
  if (vers === 'carte' || vers === 'gagne') feter(vers === 'gagne');
}
/** Sur la carte, une seule fois, à qui a déjà gagné un niveau. */
function direLesNouveautes(): void {
  // La liste des défis va s'ouvrir par-dessus : les nouveautés attendent la prochaine fois.
  if (BROUILLON || versDefis() || fenetre.ouverte) return;
  const joue = parties.liste.some((p) => p && Object.keys(p.niveaux).length > 0);
  if (!nouveautes.aMontrer(joue)) return;
  nouveautes.noter();
  fenetre.ouvrir(
    pageNouveautes(TEXTES_NOUVEAUTES.titre, IMAGES_NEUF, NEUF.texte),
    [
      {
        mot: TEXTES_NOUVEAUTES.essayer,
        icone: 'jouer',
        gros: true,
        fait: () => {
          fenetre.fermer();
          voirMonde(mondeDe('grange'));
        },
      },
    ],
    fenetre.fermer,
    { croix: true },
  );
}
/** L'album d'autocollants : un niveau gagné ou la carte ouverte peut en donner. */
function feter(parDessus: boolean): void {
  if (BROUILLON) return;
  feterAutocollants(stockage, parties.joueurId, 'metal', mesuresMetal(parties.liste), parDessus);
}

function partie(): PartieMetal | null {
  const p = parties.trouver(courante);
  if (!p || !niveauEssai) return p;
  // Adresse d'essai : la carte montre ouvert tout ce qui mène au niveau à essayer.
  const avant = ORDRE.slice(0, ORDRE.indexOf(niveauEssai));
  const finis = Object.fromEntries(avant.map((n) => [n, { medailles: [], score: 0, boss: true }]));
  return { ...p, enCours: null, enPause: undefined, niveaux: { ...finis, ...p.niveaux } };
}

/** La partie choisie reçoit ses cadeaux et la mission d'aujourd'hui, s'il y a du nouveau. */
function voirLeJour(): void {
  if (!courante || BROUILLON) return;
  parties.completer(courante, (p) => donnerMission(recevoirCadeaux(p, cadeaux), jourA(Date.now())));
}
async function releverCadeaux(): Promise<void> {
  cadeaux = (await parties.cadeaux()) ?? cadeaux;
  if (ecran !== 'carte') return;
  voirLeJour();
  rafraichir();
}

/** Remplit l'écran affiché. */
function montrer(): void {
  const p = partie();
  if (ecran === 'titre') {
    $('[data-fait=continuer]').hidden = !parties.recente;
    $('[data-fait=nouvelle]').classList.toggle('feu', !parties.recente);
  } else if (ecran === 'parties') {
    $('#parties').innerHTML = htmlParties(parties.liste, courante);
    $('[data-fait=ouvrir]').hidden = !p;
    $('#garde').textContent = phraseGarde();
  } else if (ecran === 'effacer') {
    $('#question').textContent = t('La partie de {nom} partira pour de bon.', {
      nom: p ? NOMS[p.heros] : '',
    });
  } else if (ecran === 'heros') {
    const ouvert = ouvertAuJoueur(herosVu);
    $('#heros').innerHTML = htmlHeros(herosVu, ouvertAuJoueur);
    $('.heros').classList.toggle('a-gagner', !ouvert);
    $<HTMLButtonElement>('[data-fait=choisir]').disabled = !ouvert;
    $('#forces').innerHTML = htmlForces(herosVu);
    $('#arme').textContent = (ouvert ? undefined : A_GAGNER[herosVu]) ?? ARMES[herosVu];
    $<HTMLImageElement>('#vedette').src = PIEDS[herosVu];
  } else if (ecran === 'carte' && p) {
    const ouvert = estOuvert(p, niveauVu);
    $('.carte').dataset.page = String(mondeVu + 1);
    $('#mondes').innerHTML = htmlMondes(p, mondeVu);
    $('#mission').innerHTML = htmlMission(p);
    $('#niveaux').innerHTML = htmlNiveaux(p, niveauVu, mondeVu, neuf);
    $('#caisse').innerHTML = ouvert ? htmlArme(p) : '';
    $('#difficulte').innerHTML = ouvert ? htmlDifficulte(difficulteDe(p)) : '';
    $('.carte [data-fait=jouer]').hidden = !ouvert;
    $('#lieu').textContent = panne ?? phraseCarte(p, niveauVu);
    $('.carte [data-fait=recommencer]').hidden = !commence(p, niveauVu);
    // On prend de l'avance : les dessins du niveau arrivent pendant qu'on regarde la carte.
    if (ouvert) peintre.preparer(niveauVu).catch(() => undefined);
  } else if (ecran === 'records') {
    $('#onglets').innerHTML = htmlOnglets(onglet);
    remplirClassement($('#classement'), Array.isArray(classement) ? classement : [], onglet);
    $('#astuce').textContent = !parties.dansLeCompte
      ? t('Connecte-toi sur la page des jeux pour défier tes copains.')
      : parties.sessionFinie
        ? t('Reconnecte-toi sur la page des jeux pour voir les scores.')
        : astuce(classement, onglet);
  } else if (ecran === 'options' || ecran === 'pause') {
    montrerOptions();
  } else if (ecran === 'gagne') {
    $('#medailles').innerHTML = htmlMedailles(monde, medaillesGagnees(monde));
    $('#butin').textContent = mission
      ? MISSION_REUSSIE
      : !butin || !p
        ? ''
        : (FINS[niveauVu] ?? phraseArme(p.heros, forceArme(p)));
    $('#bilan').innerHTML = htmlBilan(monde, noteGagnee(monde));
    $<HTMLImageElement>('#vainqueur').src = imageMenu(`${monde.joueur.heros}-victoire`);
  }
}

/** Le contenu a changé sous le joueur : on redessine sans perdre le bouton choisi. */
function rafraichir(): void {
  const i = boutons().indexOf(document.activeElement as HTMLElement);
  montrer();
  if (i >= 0) (boutons()[i] ?? boutons()[0])?.focus({ preventScroll: true });
}
parties.change = () => {
  // Une partie peut disparaître (effacée sur un autre appareil) : on ne passe jamais à une autre
  // sous les doigts du joueur, il revient à la liste. En jeu, il finit son niveau pour le plaisir.
  const disparue = !partie();
  if (disparue && (ecran === 'effacer' || ecran === 'carte' || (ecran === 'heros' && !creation)))
    aller('parties');
  else if (ecran === 'titre' || ecran === 'parties') {
    if (disparue) courante = parties.recente?.id ?? null;
    rafraichir();
  } else if (ecran === 'carte') {
    rafraichir();
    feter(false);
  }
};

/** Les records s'ouvrent tout de suite ; les scores des amis arrivent après. */
async function ouvrirRecords(): Promise<void> {
  onglet = ecran === 'carte' ? niveauVu : 'total';
  if (!Array.isArray(classement)) classement = 'attente';
  aller('records');
  const recu = await parties.classement();
  // Sans réseau, le dernier classement vu reste affiché.
  if (recu) classement = recu;
  else if (!Array.isArray(classement)) classement = 'panne';
  if (ecran === 'records') rafraichir();
}

function phraseGarde(): string {
  if (manquePlace) return t('Tes 3 places sont prises. Efface une partie pour en commencer une.');
  if (parties.enAttente > 0)
    return t('Une autre partie attend une place : efface-en une pour la voir.');
  if (!parties.dansLeCompte) return t('Parties gardées sur cet appareil seulement.');
  if (parties.sessionFinie) return t('Reconnecte-toi sur la page des jeux pour tout garder.');
  if (!parties.aJour) return t('Hors ligne : tout partira dans ton compte au retour du réseau.');
  return t('Parties gardées dans ton compte.');
}

function boutons(): HTMLElement[] {
  if (fenetre.ouverte) return [...fenetre.dialog.querySelectorAll<HTMLElement>('button:enabled')];
  const liste = document.querySelectorAll<HTMLElement>(
    '.ecran:not([hidden]) :is(button:not([disabled]), a, input):not([hidden])',
  );
  // La flèche de retour, la croix et le menu passent en dernier.
  const apres = (b: HTMLElement) => Number(b.matches('.retour, .fermer, .menu'));
  return [...liste].sort((a, b) => apres(a) - apres(b));
}

function montrerTactile(): void {
  zoneTactile.hidden = ecran !== 'jeu' || !auDoigt;
}

function aide(): string {
  if (manettes().length > 0) return t('Manette : B saute, Y tire, A lance le solo.');
  if (auDoigt) return t('Pouce gauche : courir, viser. Droit : tirer, sauter.');
  return t('Flèches : courir et viser. Espace : saut. F : tir. G : solo.');
}

function lancerDemo(): void {
  demo = true;
  monde = creerMonde(Math.random() < 0.5 ? 'popcorn' : 'chocolat', {
    graine: Math.floor(Math.random() * 1e9),
  });
  peintre.vider();
  ajuster();
}

/** Pourquoi le niveau choisi ne s'est pas ouvert ; oublié au toucher suivant. */
let panne: string | null = null;

/** `debut` : on oublie le point de reprise, une fois sûr que le niveau est là. */
async function jouer(niveau = niveauVu, debut = false): Promise<void> {
  const p0 = partie();
  if (!p0) return aller('titre');
  if (temps.fini(() => aller('carte'))) return;
  const [depuis, choisi, id] = [ecran, niveauVu, courante];
  // Pendant le chargement, le joueur a pu partir ailleurs ou choisir autre chose.
  const ailleurs = (): boolean => ecran !== depuis || niveauVu !== choisi || courante !== id;
  if (depuis === 'carte') $('#lieu').textContent = t('Ça chauffe…');
  voirLeJour();
  const arme = () => (BROUILLON ? null : prochaineArme(partie() ?? p0)?.fusil);
  try {
    let prete;
    // Un cadeau peut arriver pendant le chargement : son arme se charge aussi.
    do await peintre.preparer(niveau, (prete = arme()));
    while (prete !== arme());
  } catch {
    if (ailleurs()) return;
    // Plus de réseau : la carte reste là, on peut réessayer.
    if (ecran !== 'carte') aller('carte');
    panne = t('Ce niveau n’arrive pas. Vérifie ta connexion et réessaie.');
    $('#lieu').textContent = panne;
    return;
  }
  if (ailleurs()) return;
  niveauVu = niveau;
  if (debut && courante && !BROUILLON) parties.modifier(courante, (p) => oublier(p, niveau));
  const p = partie();
  if (!p) return;
  // Pour un nouveau joueur, rien n'est nouveau : il découvre tout en jouant.
  if (!BROUILLON && Object.keys(p.niveaux).length === 0) nouveautes.noter();
  demo = false;
  pasJoues = 0;
  const graine = Math.floor(Math.random() * 1e9);
  const reprise = niveauEssai && niveau !== niveauEssai ? 0 : Number(essai.get('reprise'));
  monde = BROUILLON
    ? creerMonde(p.heros, {
        niveau: NIVEAUX[niveauVu]!,
        graine,
        difficulte: difficulteDe(p),
        // Comme si les niveaux d'avant étaient finis.
        arme: ORDRE.indexOf(niveauVu),
        reprise: borner(reprise, 0, NIVEAUX[niveauVu]!.reprises.length - 1),
      })
    : ouvrir(p, niveauVu, graine);
  if (courante && !BROUILLON) parties.modifier(courante, prendreCaisse);
  peintre.vider();
  ajuster();
  aller('jeu');
}

// --- Défis entre amis -----------------------------------------------------------------------------

/** D'où viennent mes points, à la fin d'un défi. */
let bilan = '';
const defis = new Defis('metal', stockage, (...a) => fetch(...a), {
  fenetre: fenetre.dialog,
  // Une fenêtre qui a quelque part où revenir a aussi la flèche.
  ouvrir: (html, choix, quitter, croix = false) =>
    fenetre.ouvrir(html, choix, quitter, { croix, retour: croix && !!quitter }),
  jouer: (d) => void lancerDefi(d),
  // Le plus loin des niveaux gagnés : on le connaît.
  niveau: () => {
    const loin = ORDRE.findLast((n) => partie()?.niveaux[n]);
    return loin ? 1 + NIVEAUX_METAL.indexOf(loin) : 1;
  },
  carte: () => {
    fenetre.fermer();
    aller(partie() ? 'carte' : 'titre');
  },
  bilan: () => bilan,
  attendent(n) {
    for (const p of document.querySelectorAll<HTMLElement>('.pastille-defis')) {
      p.hidden = n === 0;
      p.textContent = String(n);
      p.setAttribute('aria-label', remplir(TEXTES_DEFIS.nouveaux, { n }));
    }
  },
});
async function lancerDefi(d: PartieDefi<'metal'>): Promise<void> {
  const carte = (): void => aller(partie() ? 'carte' : 'titre');
  if (temps.fini(carte)) return;
  const niveau = niveauDefi(d.niveau);
  fenetre.bloquer();
  try {
    await peintre.preparer(niveau);
  } catch {
    fenetre.ouvrir(
      `<h2>${TEXTES_DEFIS.titre}</h2><p>${t('Ce niveau n’arrive pas. Vérifie ta connexion et réessaie.')}</p>`,
      [
        { mot: TEXTES_DEFIS.reessayer, gros: true, fait: () => void lancerDefi(d) },
        { mot: TEXTES_DEFIS.ok, fait: sortir },
      ],
      sortir,
    );
    return;
  }
  demo = false;
  pasJoues = 0;
  niveauVu = niveau;
  monde = creerDefi(partie()?.heros ?? 'popcorn', d.niveau);
  const lui = d.contre && new Rediffusion(d.contre.trace);
  defi = { partie: d, moi: new Enregistreur(), lui };
  peintre.vider();
  ajuster();
  aller('jeu');
  fenetre.ouvrir(`<div class="rappel">${htmlBut(niveau, defis.but(d), TEXTES_SCENE.bonus)}</div>`, [
    { mot: t('JOUER'), icone: 'jouer', gros: true, fait: fenetre.fermer },
  ]);
}
function suivreAncre(): void {
  if (!versDefis() || ecran === 'jeu' || ecran === 'pause') return;
  history.replaceState(null, '', location.pathname + location.search);
  defis.voir();
}
window.addEventListener('hashchange', suivreAncre);

/** Le niveau commencé tout de suite, sinon la carte. */
function ouvrirPartie(): void {
  const p = partie();
  if (!p?.enCours || !commence(p, p.enCours.niveau) || !estOuvert(p, p.enCours.niveau))
    return aller('carte');
  niveauVu = p.enCours.niveau;
  void jouer();
}

/** Tourne la page de la carte ; le niveau choisi est celui à jouer dans ce monde. */
function voirMonde(vers: number): void {
  const p = partie();
  const niveaux = MONDES[vers];
  if (!p || !niveaux) return;
  mondeVu = vers;
  const actuel = niveauActuel(p);
  const ouverts = niveaux.filter((n) => estOuvert(p, n));
  niveauVu = niveaux.includes(actuel) ? actuel : (ouverts.at(-1) ?? niveaux[0]!);
  rafraichir();
}

function rangerTemps(): void {
  const secondes = Math.floor(pasJoues / 60);
  if (demo || BROUILLON || !courante || secondes === 0) return;
  pasJoues -= secondes * 60;
  parties.modifier(courante, (p) => ({ ...p, joue: p.joue + secondes }));
}

/**
 * Au doigt, le premier toucher cache la barre du navigateur, dès le titre : un navigateur n'accepte
 * le plein écran qu'après un toucher. Safari sur iPhone refuse : tant pis.
 */
function pleinEcran(e: PointerEvent): void {
  if (e.pointerType !== 'touch' || document.fullscreenElement || debout.matches) return;
  // On quitte le jeu : inutile de faire clignoter l'écran.
  if ((e.target as Element).closest('[data-fait=partir]')) return;
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => undefined);
}

/** Toutes les places sont prises : la page des parties l'explique. */
let manquePlace = false;

const FAIT: Record<string, (b: HTMLElement) => void> = {
  continuer: () => {
    courante = parties.recente?.id ?? null;
    ouvrirPartie();
  },
  nouvelle: (b) => {
    manquePlace = parties.liste.every(Boolean);
    if (manquePlace) return aller('parties');
    creation = { place: b.dataset.place ? Number(b.dataset.place) : undefined };
    aller('heros');
  },
  ouvrir: ouvrirPartie,
  effacer: () => {
    retenirHeros();
    if (courante) parties.effacer(courante);
    courante = parties.recente?.id ?? null;
    aller('parties');
  },
  choisir: () => {
    if (!ouvertAuJoueur(herosVu)) return;
    if (creation) {
      const neuve = { ...nouvellePartie(crypto.randomUUID(), herosVu), difficulte: dernierChoix() };
      // La place a pu être prise entre-temps par un autre appareil : la première libre ira bien.
      if (!parties.ajouter(neuve, creation.place) && !parties.ajouter(neuve)) {
        manquePlace = true;
        return aller('parties');
      }
      courante = neuve.id;
      creation = null;
      return aller('carte');
    }
    if (courante) parties.modifier(courante, (p) => ({ ...p, heros: herosVu }));
    aller(origines.heros ?? 'titre', true);
  },
  jouer: () => void jouer(),
  recommencer: () => void jouer(niveauVu, true),
  retour: () => aller(ecran === 'parties' ? 'titre' : (origines[ecran] ?? 'titre'), true),
  /** La croix ferme tout : une page ouverte depuis le menu ne repasse pas par lui. */
  fermer: () => {
    const avant = origines[ecran] ?? 'titre';
    aller(avant === 'options' ? (origines.options ?? 'titre') : avant, true);
  },
  partir: () => {
    // On laisse une seconde à la dernière sauvegarde pour partir ; sinon elle attendra ici.
    const attente = new Promise((fini) => setTimeout(fini, 1000));
    void Promise.race([parties.envoyer(), attente]).then(() => location.assign('/'));
  },
  reprendre: () => aller('jeu'),
  arreter: () => aller(partie() ? 'carte' : 'titre'),
  defis: () => defis.voir(),
  /** Le niveau qu'on vient de gagner, à rejouer avec une seule vie. */
  defier: () => defis.voir({ niveau: 1 + NIVEAUX_METAL.indexOf(niveauVu), resultat: null }),
  records: () => void ouvrirRecords(),
  onglet: (b) => {
    onglet = b.dataset.onglet as Onglet;
    rafraichir();
  },
  secousses: () => {
    peintre.calme = !peintre.calme;
    try {
      stockage.setItem(CLE_CALME, peintre.calme ? '1' : '0');
    } catch {
      // Stockage plein : le choix vaut pour cette visite.
    }
    montrerOptions();
  },
  rejouer: () => {
    monde = reprendre(monde);
    peintre.vider();
    ajuster();
    aller('jeu');
  },
};
function montrerOptions(): void {
  // Les mêmes interrupteurs servent dans les options et dans la pause.
  montrerVolumes(document, sons.volumes);
  for (const b of document.querySelectorAll('[data-fait=secousses]'))
    b.setAttribute('aria-checked', String(!peintre.calme));
  for (const p of document.querySelectorAll('.commandes')) p.textContent = aide();
  $('#difficultes').innerHTML = htmlDifficultes(difficulte());
  if (ecran === 'pause') {
    const contre = defi && remplir(TEXTES_DEFIS.contre, { pseudo: defi.partie.ami.pseudo });
    $('#titre-pause').textContent = contre ?? LIEUX[niveauVu];
    $('#rappel').innerHTML = defi
      ? htmlBut(niveauVu, defis.but(defi.partie))
      : htmlRappel(niveauVu, monde.difficulte);
    // Un défi s'arrête, il ne se met pas de côté.
    $('.suite [data-va=carte]').hidden = !!defi;
    $('.suite [data-fait=arreter]').hidden = !defi;
  }
}

brancherVolumes($('#ecrans'), sons.volumes, (quoi, fini) => {
  sons.reveiller();
  sons.suivre();
  // Un coup de feu pour entendre la force choisie.
  if (quoi === 'son' && fini) sons.essai();
});
$('#ecrans').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('button, a');
  if (!b || b.dataset.son) return;
  sons.reveiller();
  const { va, fait, heros, niveau, monde: page, partie: id, jeter, difficulte: dur } = b.dataset;
  manquePlace = false;
  panne = null;
  if (jeter) {
    courante = jeter;
    aller('effacer');
  } else if (dur) {
    choisirDifficulte(dur as DifficulteMetal);
    rafraichir();
  } else if (page) voirMonde(Number(page));
  else if (va) aller(va as Ecran);
  else if (fait) {
    e.preventDefault();
    FAIT[fait]?.(b);
  } else {
    // Un choix dans une page : on le montre, puis JOUER ou CHOISIR le valide.
    if (heros) herosVu = heros as Heros;
    if (niveau) {
      niveauVu = niveau as NiveauMetal;
      // La mission peut être dans l'autre monde.
      mondeVu = mondeDe(niveauVu);
    }
    if (id) courante = id;
    rafraichir();
    // Clavier ou manette (aucun clic de souris) : le bouton qui valide est prêt.
    if (e.detail === 0) $('.ecran:not([hidden]) .principal').focus({ preventScroll: true });
  }
});
pauseBouton.addEventListener('click', () => pause());

function pause(): void {
  if (ecran === 'jeu' && !fenetre.ouverte) aller('pause');
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    sons.dormir();
    rangerTemps();
  } else {
    if (navigator.userActivation?.hasBeenActive) sons.reveiller();
    void parties.synchroniser();
    void releverCadeaux();
  }
});
window.addEventListener('online', () => void parties.synchroniser());
window.addEventListener('blur', pause);
window.addEventListener('gamepaddisconnected', pause);
window.addEventListener('gamepadconnected', () => {
  if (ecran === 'options' || ecran === 'pause') montrerOptions();
});

// Le dernier appareil touché décide des commandes affichées.
window.addEventListener(
  'pointerdown',
  (e) => {
    sons.reveiller();
    const doigt = e.pointerType === 'touch';
    if (doigt !== auDoigt && e.pointerType !== 'pen') {
      auDoigt = doigt;
      montrerTactile();
    }
  },
  { capture: true },
);
window.addEventListener('pointerup', pleinEcran, { capture: true });
/** Le geste retour du téléphone sort du plein écran : on montre alors par où partir. */
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement || document.hidden || debout.matches || fenetre.ouverte) return;
  if (ecran === 'jeu') pause();
  else document.querySelector<HTMLElement>('.ecran:not([hidden]) .menu')?.click();
});
$('#tourner a').addEventListener('click', (e) => {
  e.preventDefault();
  FAIT.partir!(e.currentTarget as HTMLElement);
});
window.addEventListener('keydown', (e) => {
  sons.reveiller();
  // Échap ferme la fenêtre sans nous.
  if (fenetre.ouverte && !e.code.startsWith('Arrow')) return;
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (ecran === 'pause') aller('jeu');
    else if (ecran === 'jeu') pause();
    else flecheRetour();
  } else if ((ecran !== 'jeu' || fenetre.ouverte) && e.code.startsWith('Arrow')) {
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') monter(e.code === 'ArrowDown' ? 1 : -1);
    else versLeCote(e.code === 'ArrowRight' ? 1 : -1);
    e.preventDefault();
  }
});

function flecheRetour(): void {
  if (fenetre.ouverte) {
    fenetre.dialog.querySelector<HTMLElement>('[data-retour], [data-ferme]')?.click();
    return;
  }
  document
    .querySelector<HTMLElement>(
      '.ecran:not([hidden]) :is(.retour:not([data-fait=partir]), .fermer)',
    )
    ?.click();
}

/** Haut et bas : le bouton d'à côté, sauf dans les records où ils font défiler la liste. */
function monter(sens: 1 | -1): void {
  if (ecran === 'records' && !fenetre.ouverte) $('#classement').scrollBy({ top: sens * 92 });
  else deplacerChoix(sens);
}

/** Gauche et droite : la force sur un curseur, le bouton d'à côté ailleurs. */
function versLeCote(sens: 1 | -1): void {
  const c = document.activeElement;
  if (!(c instanceof HTMLInputElement)) return deplacerChoix(sens);
  if (sens > 0) c.stepUp();
  else c.stepDown();
  for (const genre of ['input', 'change']) c.dispatchEvent(new Event(genre, { bubbles: true }));
}

function deplacerChoix(sens: 1 | -1): void {
  const liste = boutons();
  const i = liste.indexOf(document.activeElement as HTMLElement);
  liste[(i + sens + liste.length) % liste.length]?.focus();
}

// --- Manette ------------------------------------------------------------------------------------

let avantManette: Commande & { pause: boolean } = { ...RIEN, pause: false };

/** Lit la manette une fois par image ; dans les menus, elle déplace le choix et valide. */
function manette(): Commande {
  const c = { ...RIEN, pause: false };
  for (const g of manettes()) {
    lireManette(g, c);
    c.pause ||= boutonPause(g);
  }
  const neuf = (b: Bouton | 'pause'): boolean => c[b] && !avantManette[b];
  const ok = okAutocollants();
  if (ok) {
    if (neuf('saut') || neuf('solo') || neuf('tir')) ok.click();
  } else if (neuf('pause') && ecran === 'pause' && !fenetre.ouverte) aller('jeu');
  else if (neuf('pause')) pause();
  else if (ecran !== 'jeu' || fenetre.ouverte) {
    if (neuf('droite')) versLeCote(1);
    else if (neuf('gauche')) versLeCote(-1);
    else if (neuf('bas')) monter(1);
    else if (neuf('haut')) monter(-1);
    else if (neuf('saut') || neuf('solo')) (document.activeElement as HTMLElement | null)?.click();
    else if (neuf('tir')) flecheRetour();
  }
  if (auDoigt && ecran === 'jeu' && Object.values(c).some(Boolean)) {
    auDoigt = false;
    montrerTactile();
  }
  avantManette = c;
  return c;
}

// --- La boucle ----------------------------------------------------------------------------------

let avant = performance.now();
let retard = 0;
/** Ce boss vient d'être battu pour la première fois : l'arme s'améliore. */
let butin = false;
/** La mission du jour vient d'être réussie. */
let mission = false;
/** Arrêt sur image très court lors des gros chocs : on « sent » l'impact. */
let arret = 0;
/** Avec ?robot, les tests accélèrent la partie. */
const allure = { vitesse: 1 };
if (essai.has('robot')) Object.assign(window, { popcornMetal: allure });

function pas(c: Commande): void {
  // Une image lente fait plusieurs pas d'un coup : la fin d'un niveau ne se compte qu'une fois.
  if (!demo && monde.phase !== 'jeu') return;
  avancer(monde, demo || essai.has('robot') ? robot(monde) : c);
  peintre.avancer(monde);
  defi?.moi.noter(monde);
  if (demo) {
    if (monde.phase !== 'jeu') lancerDemo();
    return;
  }
  if (!defi) pasJoues++;
  for (const e of monde.evenements) {
    if (e.type === 'reprise' && !defi) avancerPartie((p) => noter(p, niveauVu, monde));
    sons.evenement(e);
    if (e.type === 'solo' || e.type === 'victoire') arret = 7;
    else if (e.type === 'aie' || (e.type === 'explosion' && e.rayon > 40)) arret = 2;
  }
  if (monde.phase === 'jeu') return;
  if (defi) {
    bilan = htmlBilanDefi(monde);
    defis.finir(defi.partie, defi.moi.conclure(monde));
    return;
  }
  if (!BROUILLON) carnet.noter(niveauVu, monde.phase === 'gagne');
  if (monde.phase === 'gagne') {
    const avant = partie();
    butin = !BROUILLON && avant !== null && !bossBattu(avant, niveauVu);
    const reussies = avant ? jourDe(avant).reussies : 0;
    avancerPartie((p) => finirMission(finir(p, niveauVu, monde), niveauVu, monde));
    retenirHeros();
    const apres = partie();
    neuf = niveauVu;
    mission = apres !== null && jourDe(apres).reussies > reussies;
  }
  // Une chute compte pour la citrouille « zéro chute », même si on quitte ici.
  else if (partie()?.enCours) avancerPartie((p) => noter(p, niveauVu, monde));
  aller(monde.phase);
}

function avancerPartie(quoi: (p: PartieMetal) => PartieMetal): void {
  rangerTemps();
  if (courante && !BROUILLON) parties.modifier(courante, quoi);
}

function image(maintenant: number): void {
  requestAnimationFrame(image);
  retard = Math.min(retard + maintenant - avant, 100);
  avant = maintenant;
  const c = manette();
  const actif = !fenetre.ouverte && (ecran === 'jeu' || (demo && ecran !== 'chargement'));
  if (!actif) retard = 0;
  if (ecran === 'jeu') {
    clavier.lire(c);
    tactile.lire(c);
    boutonSolo.hidden = monde.joueur.rage < RAGE.max;
    const combat = trouverBoss(monde) ? 'boss' : musiqueDe(monde.niveau.id);
    sons.jouerMusique(monde.fin > 0 ? null : combat);
  }
  // Un écran à 59 ou 61 Hz ne doit pas sauter ou doubler une image de temps en temps.
  while (retard >= PAS_MS - 0.5) {
    retard = Math.max(0, retard - PAS_MS);
    if (arret > 0) arret--;
    else for (let i = 0; i < allure.vitesse; i++) pas(c);
  }
  const { contre, ami } = defi?.partie ?? {};
  peintre.ami =
    contre && ami && defi?.lui
      ? { heros: contre.trace.heros, pseudo: ami.pseudo, vue: defi.lui.voir(monde.t) }
      : null;
  peintre.dessiner(monde, !demo);
}

lancerDemo();
if (essai.has('difficulte')) choisirDifficulte(dernierChoix());
aller('titre');
void parties.synchroniser();
void releverCadeaux();
if (!BROUILLON) defis.veiller();
suivreAncre();
requestAnimationFrame(image);
