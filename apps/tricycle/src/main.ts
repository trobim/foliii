import {
  Fenetre,
  garderAJour,
  garderHorsLigne,
  Nouveautes,
  pageNouveautes,
} from '@foliii/navigateur';
import { ANCRES_NOTIFICATIONS } from '@foliii/content/notifications';
import { nouveauDe, TEXTES_NOUVEAUTES } from '@foliii/content/jeux';
import { TEXTES_DEFIS } from '@foliii/content/defis';
import { Defis, type PartieDefi } from '@foliii/navigateur/defis';
import { CarnetParties } from '@foliii/navigateur/parties';
import { Carte, preparerCarte } from './carte';
import { prendreCadeau } from './cadeau';
import { Classement } from './classement';
import { Compte } from './compte';
import { adresse, charger, type NomImage, type Planche } from './images';
import { Scene } from './jeu/scene';
import {
  creerNiveau,
  etoiles,
  niveauEnCours,
  POPCORN,
  TRICYCLE,
  TURBO,
  servis,
  type Partie,
  type Progression,
} from './regles';
import { Sons } from './sons';
import { remplir } from '@foliii/langues';
import { stockage } from '@foliii/navigateur/stockage';
import { suivreTemps } from '@foliii/navigateur/temps';
import { MOTS, NEUF, NOUVEAUTES, VICTOIRES } from './textes';
import { feterAutocollants } from '@foliii/navigateur/autocollants';
import { mesuresEtoiles } from '@foliii/protocol';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
/** Essais : ?niveau=4 ouvre ce niveau tout de suite, sans rien sauvegarder ; &robot le joue.
 * ?carte=5 montre la carte comme si on en était là. */
const adresseEssai = new URLSearchParams(location.search);
const nombreEssai = (nom: string): number =>
  Math.min(9999, Math.trunc(Math.max(0, Number(adresseEssai.get(nom)) || 0)));
const essai = nombreEssai('niveau');
const carteEssai = nombreEssai('carte');

const compte = new Compte(stockage, (...a) => fetch(...a));
const nouveautes = new Nouveautes(stockage, 'tricycle', nouveauDe('tricycle'));
const carnet = new CarnetParties(stockage, (...a) => fetch(...a), 'tricycle');
const carteDEssai: Progression | null = carteEssai
  ? { version: 1, etoiles: Array.from({ length: carteEssai - 1 }, (_, i) => 3 - (i % 3)) }
  : null;
const progression = (): Progression => carteDEssai ?? compte.progression;

const sons = new Sons();
/** Une seule fenêtre à la fois, le jeu se fige derrière. */
const fenetre = new Fenetre($<HTMLDialogElement>('#fenetre'), {
  mots: MOTS,
  volumes: sons.volumes,
  figer(fige) {
    scene.gele = fige;
    if (!fige && numero) $('#toile').focus({ preventScroll: true });
  },
  regle(quoi, fini) {
    sons.reveiller();
    // Un petit bruit pour entendre la force choisie.
    if (quoi === 'son' && fini) sons.servi(2);
  },
  tout: () => (finie ? voirCarte : fenetre.fermer)(),
  autre(cible) {
    const sujet = cible.closest<HTMLElement>('[data-aide]');
    if (sujet) aide(Number(sujet.dataset.aide));
  },
});
const ecrans = ['chargement', 'carte', 'classement', 'jeu'] as const;
/** Le niveau en cours ; 0 sur la carte. */
let numero = 0;
/** Le défi en cours : le même niveau pour les deux, sans cadeau, et rien ne compte dans la progression. */
let defi: PartieDefi<'tricycle'> | null = null;
/** Le cadeau du jour a servi dans cette partie. */
let aidee = false;
/** La partie est finie : fermer une fenêtre ramène à la carte. */
let finie = false;

if (import.meta.env.PROD) garderHorsLigne();
/** Nouvelle version du jeu : jamais pendant un niveau, seulement au chargement ou sur la carte. */
const rienEnCours = () => !fenetre.ouverte && $('#jeu').hidden === true;
const version = garderAJour({
  calme: rienEnCours,
  avant: () => compte.synchroniser(),
});
/** Le temps joué, et les limites de ses parents. */
const temps = suivreTemps({
  jeu: 'tricycle',
  calme: rienEnCours,
  pause: () => numero && !fenetre.ouverte && pause(numero),
});

/** Une image perdue en route : on propose de réessayer, au lieu de rester bloqué. */
async function chargerOuReessayer(): Promise<Planche> {
  const barre = $<HTMLProgressElement>('#avance');
  try {
    return await charger((part) => (barre.value = part));
  } catch {
    const encore = $<HTMLButtonElement>('#encore');
    encore.hidden = false;
    barre.hidden = true;
    await new Promise((fait) => encore.addEventListener('click', fait, { once: true }));
    encore.hidden = true;
    barre.hidden = false;
    return chargerOuReessayer();
  }
}
const [images] = await Promise.all([
  chargerOuReessayer(),
  essai ? undefined : preparerCarte(niveauEnCours(progression())),
  document.fonts.load("900 20px 'Nunito Variable'", 'Aşğ').catch(() => undefined),
]);

function montrer(ecran: (typeof ecrans)[number]): void {
  for (const e of ecrans) $(`#${e}`).hidden = e !== ecran;
}
const image = (nom: NomImage, classe = ''): string =>
  `<img src="${adresse(nom)}" alt="" class="${classe}" />`;

/** Les chutes encore permises, et où en est la série qui donne le turbo. */
function montrerEtat(p: Partie): void {
  const serie = p.turbo > 0 ? TURBO.suite : p.suite;
  const e = $('#etat');
  const phrase = MOTS.etat(p.coeurs, serie, TURBO.suite);
  e.classList.toggle('turbo', p.turbo > 0);
  if (e.getAttribute('aria-label') === phrase) return;
  const rang = (nom: NomImage, n: number, total: number): string =>
    Array.from({ length: total }, (_, i) => image(nom, i < n ? '' : 'loin')).join('');
  e.innerHTML = `${rang('coeur', p.coeurs, TRICYCLE.coeurs)}<span class="serie"></span>${rang('popcorn-3', serie, TURBO.suite)}`;
  e.setAttribute('aria-label', phrase);
}

/** Un compteur : une image, un nombre, et la phrase complète pour qui l'écoute. */
function compter(ou: string, nom: NomImage, nombre: string, phrase: string): void {
  const p = $(ou);
  if (p.getAttribute('aria-label') === phrase) return;
  p.innerHTML = `${image(nom)}<b>${nombre}</b>`;
  p.setAttribute('aria-label', phrase);
}
$('#lancer').innerHTML = image('cornet');
const scene = new Scene($<HTMLCanvasElement>('#toile'), $('#manette'), images, sons, {
  compteurs(p) {
    const n = servis(p);
    const total = p.niveau.clients.length;
    compter('#reserve', 'popcorn-1', String(p.popcorn), MOTS.reserve(p.popcorn));
    for (const ou of ['#reserve', '#lancer'])
      $(ou).classList.toggle('vide', p.popcorn < POPCORN.cornet);
    montrerEtat(p);
    compter('#servis', 'cornet', `${n}/${total}`, MOTS.servis(n, total));
    defis.compter($('#contre'), defi, n, scene.servisRival);
  },
  conclu(p) {
    if (essai || carteEssai || defi) return;
    compte.noter(p.niveau.numero, etoiles(p));
    // Tout de suite : la page peut se fermer pendant la fête.
    if (etoiles(p)) carnet.noter(p.niveau.numero, true);
  },
  fini,
});
scene.robot = adresseEssai.has('robot');
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const reglerCalme = (): void => void (scene.calme = calme.matches);
reglerCalme();
calme.addEventListener('change', reglerCalme);

const carte = new Carte($('#chemin'), $('#etages'), lancer);

// --- Défis entre amis -----------------------------------------------------------------------------

const defis = new Defis('tricycle', stockage, (...a) => fetch(...a), {
  fenetre: fenetre.dialog,
  // Une fenêtre qui a quelque part où revenir a aussi la flèche.
  ouvrir: (html, boutons, quitter, croix = false) =>
    fenetre.ouvrir(html, boutons, quitter, { croix, retour: croix && !!quitter }),
  jouer: lancerDefi,
  // Le dernier niveau gagné : on le connaît, il est à la bonne hauteur.
  niveau: () => Math.max(1, progression().etoiles.length),
  carte: voirCarte,
  attendent(n) {
    const p = $('#defis-neufs');
    p.hidden = n === 0;
    p.textContent = String(n);
    p.setAttribute('aria-label', remplir(TEXTES_DEFIS.nouveaux, { n }));
  },
});
let apprise = false;
function lancerDefi(d: PartieDefi<'tricycle'>): void {
  if (temps.fini(voirCarte)) return;
  defi = d;
  numero = d.niveau;
  aidee = finie = false;
  sons.reveiller();
  montrer('jeu');
  scene.ouvrir(
    creerNiveau(d.niveau),
    0,
    d.contre && { pseudo: d.ami.pseudo, trace: d.contre.trace },
  );
  const { titre, texte } = defis.but(d);
  // Qui n'a encore jamais roulé apprend d'abord à rouler, une fois.
  const debut = apprise || progression().etoiles.length ? [] : (NOUVEAUTES[1] ?? []);
  apprise = true;
  expliquer([...debut, { image: 'avant', titre, texte }]);
}
/** Depuis une notification ou la page des jeux. */
function suivreAncre(): void {
  if (location.hash !== ANCRES_NOTIFICATIONS.defis || numero || carteEssai) return;
  history.replaceState(null, '', location.pathname + location.search);
  defis.voir();
}
window.addEventListener('hashchange', suivreAncre);

// --- Écrans ---------------------------------------------------------------------------------------

function voirCarte(): void {
  numero = 0;
  defi = null;
  finie = false;
  fenetre.fermer();
  scene.fermer();
  montrer('carte');
  peindreCarte();
  version.arrivee();
  // Après ce qui s'ouvre à l'arrivée (« Du nouveau ! », un défi) : une fenêtre à la fois.
  setTimeout(feter);
}
/** L'album d'autocollants : un niveau gagné ou la carte ouverte peut en donner. */
function feter(parDessus = false): void {
  if (essai || carteEssai) return;
  feterAutocollants(
    stockage,
    compte.joueurId,
    'tricycle',
    mesuresEtoiles(compte.progression),
    parDessus,
  );
}
function peindreCarte(): void {
  carte.montrer(progression());
  const total = progression().etoiles.reduce((a, b) => a + b, 0);
  compter('#points', 'etoile', String(total), MOTS.etoiles(total));
}
// Un autre appareil est allé plus loin.
compte.change = () => {
  if ($('#carte').hidden) return;
  peindreCarte();
  direLesNouveautes();
  feter();
};

const classement = new Classement($('#classement'));
function voirClassement(): void {
  fenetre.fermer();
  montrer('classement');
  void classement.montrer(() => compte.classement());
}

/** Sur la carte, une seule fois, à qui a déjà gagné un niveau. */
function direLesNouveautes(): void {
  if (carteEssai || fenetre.ouverte || !nouveautes.aMontrer(progression().etoiles.length > 0))
    return;
  nouveautes.noter();
  fenetre.ouvrir(
    pageNouveautes(
      TEXTES_NOUVEAUTES.titre,
      NEUF.images.map((n) => ({ image: image(n.image), titre: n.titre })),
      NEUF.texte,
    ),
    [{ mot: TEXTES_NOUVEAUTES.essayer, icone: 'jouer', gros: true, fait: () => defis.voir() }],
    fenetre.fermer,
    { croix: true },
  );
}

function lancer(n: number): void {
  if (temps.fini(voirCarte)) return;
  numero = n;
  defi = null;
  sons.reveiller();
  montrer('jeu');
  // Le premier niveau apprend à ramasser : le cadeau attend le suivant.
  const cadeau = essai || carteEssai || n === 1 ? 0 : prendreCadeau(stockage, compte.joueurId);
  aidee = cadeau > 0;
  finie = false;
  // Qui découvre le jeu n'a pas de nouveautés à rattraper.
  if (!essai && !carteEssai && !progression().etoiles.length) nouveautes.noter();
  scene.ouvrir(creerNiveau(n), cadeau);
  // On n'explique qu'au premier passage ; toujours sur un lien d'essai.
  const neuf = essai || n > progression().etoiles.length;
  expliquer([
    ...(cadeau
      ? [{ image: 'popcorn-1', titre: MOTS.cadeau, texte: MOTS.cadeauTexte(cadeau) } as const]
      : []),
    ...(neuf ? (NOUVEAUTES[n] ?? []) : []),
  ]);
}
function expliquer(reste: { image: NomImage; titre: string; texte: string }[]): void {
  const n = reste.shift();
  if (!n) {
    fenetre.fermer();
    return;
  }
  fenetre.ouvrir(
    `${image(n.image, 'vedette')}<h2>${n.titre}</h2><p>${n.texte}</p>`,
    [{ mot: MOTS.ok, gros: true, fait: () => expliquer(reste) }],
    () => expliquer(reste),
  );
}

function fini(p: Partie): void {
  finie = true;
  if (defi) {
    if (etoiles(p)) sons.gagne();
    defis.finir(defi, scene.trajet);
    return;
  }
  const e = etoiles(p);
  const n = servis(p);
  if (!e && !essai && !carteEssai) carnet.noter(p.niveau.numero, false);
  if (e) {
    sons.gagne();
    const partage = { niveau: p.niveau.numero, resultat: aidee ? null : scene.trajet };
    const resultat = (): void =>
      fenetre.ouvrir(
        `<div class="moisson" role="img" aria-label="${MOTS.sur(e, 3)}">${[1, 2, 3]
          .map((k) => image(k > e ? 'etoile-vide' : 'etoile'))
          .join('')}</div>
       <h2>${VICTOIRES[p.niveau.numero % VICTOIRES.length]}</h2>
       <p class="score livres" role="img" aria-label="${MOTS.servis(n, p.niveau.clients.length)}">${image('cornet')}${n} / ${p.niveau.clients.length}</p>`,
        [
          { mot: TEXTES_DEFIS.defier, gros: true, fait: () => defis.voir(partage, resultat) },
          { mot: MOTS.ok, fait: voirCarte },
        ],
        voirCarte,
      );
    resultat();
    feter(true);
    return;
  }
  sons.perdu();
  fenetre.ouvrir(
    `${image('chute', 'vedette')}<h2>${p.etat === 'panne' ? MOTS.panne : MOTS.presque}</h2><p>${p.etat === 'panne' ? MOTS.panneTexte : MOTS.presqueTexte(p.niveau.but - n)}</p>`,
    [
      {
        mot: MOTS.rejouer,
        icone: 'recommencer',
        gros: true,
        fait: () => lancer(p.niveau.numero),
      },
      { mot: MOTS.carte, icone: 'carte', fait: voirCarte },
    ],
    voirCarte,
  );
}

/** Pause : ce qu'il faut faire dans ce niveau, puis reprendre, recommencer ou partir. */
function pause(n: number): void {
  if (defi) {
    const { titre: but, texte } = defis.but(defi);
    fenetre.ouvrir(
      `<h2>${remplir(TEXTES_DEFIS.contre, { pseudo: defi.ami.pseudo })}</h2>${fenetre.rappel({ image: image('cornet'), but, texte })}${fenetre.reglages()}`,
      [
        fenetre.reprendre,
        { mot: TEXTES_DEFIS.arreter, icone: 'carte', fait: voirCarte },
        fenetre.changer,
      ],
    );
    return;
  }
  const { but, clients } = creerNiveau(n);
  fenetre.pause({
    titre: MOTS.niveau(n),
    image: image('cornet'),
    but: MOTS.but,
    texte: MOTS.butTexte(but, clients.length),
    rejouer: () => lancer(n),
    carte: voirCarte,
  });
}
/** Menu de la carte. La croix le ferme ; une seule sortie du jeu. */
function menu(): void {
  fenetre.menu([
    { mot: TEXTES_DEFIS.titre, icone: 'joueurs', fait: () => defis.voir(null, menu) },
    { mot: MOTS.classement, icone: 'copains', fait: voirClassement },
    { mot: MOTS.aide, icone: 'aide', fait: () => aide(0) },
  ]);
}
/** L'aide : toutes les consignes du jeu, une image à toucher pour chacune. */
const AIDE = Object.values(NOUVEAUTES).flat();
function aide(k: number): void {
  const { image: dessin, titre, texte } = AIDE[k]!;
  fenetre.ouvrir(
    `<div class="aide"><div class="lecon">${image(dessin, 'vedette')}<h2>${titre}</h2><p>${texte}</p></div>
     <div class="sujets">${AIDE.map(
       (a, i) =>
         `<button type="button" data-aide="${i}" aria-label="${a.titre}" aria-pressed="${i === k}">${image(a.image)}</button>`,
     ).join('')}</div></div>`,
    [],
    menu,
    { retour: true },
  );
  fenetre.dialog.querySelector<HTMLElement>(`[data-aide="${k}"]`)?.focus();
}

document.addEventListener('click', (e) => {
  const fait = (e.target as Element).closest<HTMLElement>('[data-fait]')?.dataset.fait;
  if (!fait) return;
  sons.reveiller();
  if (fait === 'jouer') lancer(niveauEnCours(progression()));
  else if (fait === 'classement') voirClassement();
  else if (fait === 'carte') voirCarte();
  else if (fait === 'pause') pause(numero);
  else menu();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && numero && !fenetre.ouverte) pause(numero);
  if (!document.hidden) void compte.synchroniser();
});
window.addEventListener('online', () => void compte.synchroniser());
void compte.synchroniser();

if (essai) lancer(essai);
else voirCarte();
if (!essai && !carteEssai) defis.veiller();
suivreAncre();
if (!essai) direLesNouveautes();

// Les essais automatiques lisent l'état de la partie au lieu de deviner les images.
if (essai) Object.assign(window, { popcornTricycle: scene });
