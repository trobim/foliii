import {
  brancherVolumes,
  garderAJour,
  garderHorsLigne,
  icone,
  type Icone,
} from '@foliii/navigateur';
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
import { stockage } from '@foliii/navigateur/stockage';
import { MOTS, NOUVEAUTES, VICTOIRES } from './textes';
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
const carnet = new CarnetParties(stockage, (...a) => fetch(...a), 'tricycle');
const carteDEssai: Progression | null = carteEssai
  ? { version: 1, etoiles: Array.from({ length: carteEssai - 1 }, (_, i) => 3 - (i % 3)) }
  : null;
const progression = (): Progression => carteDEssai ?? compte.progression;

const sons = new Sons();
const fenetre = $<HTMLDialogElement>('#fenetre');
const ecrans = ['chargement', 'carte', 'classement', 'jeu'] as const;
/** Le niveau en cours ; 0 sur la carte. */
let numero = 0;

if (import.meta.env.PROD) garderHorsLigne();
/** Nouvelle version du jeu : jamais pendant un niveau, seulement au chargement ou sur la carte. */
const version = garderAJour({
  calme: () => !fenetre.open && $('#jeu').hidden === true,
  avant: () => compte.synchroniser(),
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
  },
  conclu(p) {
    if (essai || carteEssai) return;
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

// --- Fenêtre : une seule à la fois, le jeu se fige derrière ---------------------------------------

type Bouton = { mot: string; fait: () => void; gros?: boolean; icone?: Icone };
let actions: Bouton[] = [];
/** Ce que fait Échap, le geste retour ou la flèche. */
let echap: () => void = fermer;

/**
 * `croix` : une croix en haut à droite, qui ferme tout ; et, si `quitter` mène à une autre fenêtre,
 * une flèche en haut à gauche pour y revenir (même règle que les autres jeux).
 */
function ouvrir(
  html: string,
  boutons: Bouton[],
  quitter: () => void = fermer,
  croix = false,
): void {
  actions = boutons;
  echap = quitter;
  scene.gele = true;
  fenetre.innerHTML = `${croix ? `<button type="button" class="rond fermer" data-ferme aria-label="${MOTS.fermer}"><span class="croix"></span></button>` : ''}${croix && quitter !== fermer ? `<button type="button" class="rond retour" data-retour aria-label="${MOTS.retour}">${icone('retour')}</button>` : ''}${html}<div class="boutons">${boutons
    .map(
      (b, i) =>
        `<button type="button" class="${b.gros ? 'gros' : 'petit'}" data-i="${i}">${b.icone ? icone(b.icone) : ''}${b.mot}</button>`,
    )
    .join('')}</div>`;
  if (!fenetre.open) fenetre.showModal();
  (fenetre.querySelector<HTMLElement>('.gros') ?? fenetre.querySelector('button'))?.focus();
}
function fermer(): void {
  if (fenetre.open) fenetre.close();
  scene.gele = false;
  if (numero) $('#toile').focus({ preventScroll: true });
}
fenetre.addEventListener('click', (e) => {
  const cible = e.target as Element;
  const b = cible.closest<HTMLButtonElement>('[data-i]');
  const sujet = cible.closest<HTMLElement>('[data-aide]');
  if (b) actions[Number(b.dataset.i)]?.fait();
  else if (sujet) aide(Number(sujet.dataset.aide));
  else if (cible.closest('[data-ferme]')) fermer();
  else if (cible.closest('[data-retour]')) echap();
});
fenetre.addEventListener('cancel', (e) => {
  e.preventDefault();
  echap();
});

// --- Écrans ---------------------------------------------------------------------------------------

function voirCarte(): void {
  numero = 0;
  fermer();
  scene.fermer();
  montrer('carte');
  peindreCarte();
  version.arrivee();
  feter();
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
  feter();
};

const classement = new Classement($('#classement'));
function voirClassement(): void {
  fermer();
  montrer('classement');
  void classement.montrer(() => compte.classement());
}

function lancer(n: number): void {
  numero = n;
  sons.reveiller();
  montrer('jeu');
  // Le premier niveau apprend à ramasser : le cadeau attend le suivant.
  const cadeau = essai || carteEssai || n === 1 ? 0 : prendreCadeau(stockage, compte.joueurId);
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
    fermer();
    return;
  }
  ouvrir(
    `${image(n.image, 'vedette')}<h2>${n.titre}</h2><p>${n.texte}</p>`,
    [{ mot: MOTS.ok, gros: true, fait: () => expliquer(reste) }],
    () => expliquer(reste),
  );
}

function fini(p: Partie): void {
  const e = etoiles(p);
  const n = servis(p);
  if (!e && !essai && !carteEssai) carnet.noter(p.niveau.numero, false);
  if (e) {
    sons.gagne();
    ouvrir(
      `<div class="moisson" role="img" aria-label="${MOTS.sur(e, 3)}">${[1, 2, 3]
        .map((k) => image(k > e ? 'etoile-vide' : 'etoile'))
        .join('')}</div>
       <h2>${VICTOIRES[p.niveau.numero % VICTOIRES.length]}</h2>
       <p class="score livres" role="img" aria-label="${MOTS.servis(n, p.niveau.clients.length)}">${image('cornet')}${n} / ${p.niveau.clients.length}</p>`,
      [{ mot: MOTS.ok, gros: true, fait: voirCarte }],
      voirCarte,
    );
    feter(true);
    return;
  }
  sons.perdu();
  ouvrir(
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

/** Son et musique : un curseur et un interrupteur chacun, sans refermer la fenêtre. */
const reglages = (): string =>
  `<div class="reglages">${(['son', 'musique'] as const)
    .map(
      (quoi) =>
        `<div class="reglage">${icone(quoi)}<span>${MOTS[quoi]}</span><input type="range" min="0" max="100" step="10" data-volume="${quoi}" aria-label="${MOTS[quoi]}" value="${sons.volumes[quoi].niveau}" aria-valuetext="${sons.volumes[quoi].niveau} %" /><button type="button" role="switch" data-son="${quoi}" aria-label="${MOTS[quoi]}" aria-checked="${sons.volumes[quoi].allume}"><i></i></button></div>`,
    )
    .join('')}</div>`;
brancherVolumes(fenetre, sons.volumes, (quoi, fini) => {
  sons.reveiller();
  // Un petit bruit pour entendre la force choisie.
  if (quoi === 'son' && fini) sons.servi(2);
});

const changer: Bouton = {
  mot: MOTS.changer,
  icone: 'jeux',
  fait: () => location.assign('/'),
};
/** Pause : ce qu'il faut faire dans ce niveau, puis reprendre, recommencer ou partir. */
function pause(n: number): void {
  const { but, clients } = creerNiveau(n);
  ouvrir(
    `<h2>${MOTS.niveau(n)}</h2>
     <div class="rappel">${image('cornet')}<p><b>${MOTS.but}</b>${MOTS.butTexte(but, clients.length)}</p></div>
     ${reglages()}`,
    [
      { mot: MOTS.reprendre, icone: 'jouer', gros: true, fait: fermer },
      { mot: MOTS.rejouer, icone: 'recommencer', fait: () => lancer(n) },
      { mot: MOTS.carte, icone: 'carte', fait: voirCarte },
      changer,
    ],
  );
}
/** Menu de la carte. La croix le ferme ; une seule sortie du jeu. */
function menu(): void {
  ouvrir(
    `<h2>${MOTS.menu}</h2>${reglages()}`,
    [
      { mot: MOTS.classement, icone: 'copains', fait: voirClassement },
      { mot: MOTS.aide, icone: 'aide', fait: () => aide(0) },
      changer,
    ],
    fermer,
    true,
  );
}
/** L'aide : toutes les consignes du jeu, une image à toucher pour chacune. */
const AIDE = Object.values(NOUVEAUTES).flat();
function aide(k: number): void {
  const { image: dessin, titre, texte } = AIDE[k]!;
  ouvrir(
    `<div class="aide"><div class="lecon">${image(dessin, 'vedette')}<h2>${titre}</h2><p>${texte}</p></div>
     <div class="sujets">${AIDE.map(
       (a, i) =>
         `<button type="button" data-aide="${i}" aria-label="${a.titre}" aria-pressed="${i === k}">${image(a.image)}</button>`,
     ).join('')}</div></div>`,
    [],
    menu,
    true,
  );
  fenetre.querySelector<HTMLElement>(`[data-aide="${k}"]`)?.focus();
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
  if (document.hidden && numero && !fenetre.open) pause(numero);
  if (!document.hidden) void compte.synchroniser();
});
window.addEventListener('online', () => void compte.synchroniser());
void compte.synchroniser();

if (essai) lancer(essai);
else voirCarte();

// Les essais automatiques lisent l'état de la partie au lieu de deviner les images.
if (essai) Object.assign(window, { popcornTricycle: scene });
