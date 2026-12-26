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
import { creerNiveau, niveauEnCours, prix, type Partie, type Progression } from './regles';
import { Sons } from './sons';
import { stockage } from './stockage';
import { LECONS, MOTS } from './textes';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
/** Essais, sans rien sauvegarder : ?niveau=7 ouvre ce niveau, ?robot le joue tout seul,
 * ?rouages=200 remplit la poche au départ, ?carte=12 montre la carte comme si on en était là. */
const essai = new URLSearchParams(location.search);
const nombreEssai = (nom: string, max = 9999): number =>
  Math.min(max, Math.trunc(Math.max(0, Number(essai.get(nom)) || 0)));
const niveauEssai = nombreEssai('niveau') || Number(essai.has('robot') || essai.has('rouages'));
const carteEssai = nombreEssai('carte');

const compte = new Compte(stockage, (...a) => fetch(...a));
const carnet = new CarnetParties(stockage, (...a) => fetch(...a), 'steam');
const carteDEssai: Progression | null = carteEssai
  ? { version: 1, etoiles: Array.from({ length: carteEssai - 1 }, (_, i) => 3 - (i % 3)) }
  : null;
const progression = (): Progression => carteDEssai ?? compte.progression;
/** Le niveau en cours ; 0 sur la carte. */
let numero = 0;

const sons = new Sons();
const fenetre = $<HTMLDialogElement>('#fenetre');

if (import.meta.env.PROD) garderHorsLigne();
/** Nouvelle version du jeu : jamais pendant un niveau. */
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
  niveauEssai ? undefined : preparerCarte(niveauEnCours(progression())),
  document.fonts.load("900 20px 'Nunito Variable'", '0123').catch(() => undefined),
]);
const image = (nom: NomImage, classe = ''): string =>
  `<img src="${adresse(nom)}" alt="" class="${classe}" />`;

const poche = $('#poche');
poche.innerHTML = `${image('rouage')}<b></b>`;
const nombre = poche.querySelector('b')!;
poche.addEventListener('animationend', () => poche.classList.remove('gagne'));
let avant = -1;

const scene = new Scene($<HTMLCanvasElement>('#toile'), images, sons, {
  compteur(n) {
    if (n === avant) return;
    if (n > avant) poche.classList.add('gagne');
    avant = n;
    nombre.textContent = String(n);
    poche.setAttribute('aria-label', MOTS.poche(n));
  },
  gagne(p) {
    if (niveauEssai || carteEssai) return;
    compte.noter(numero, prix(p));
    carnet.noter(numero, true);
  },
  fini,
});
scene.robot = essai.has('robot');
const carte = new Carte($('#chemin'), $('#etages'), lancer);
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const reglerCalme = (): void => void (scene.calme = calme.matches);
reglerCalme();
calme.addEventListener('change', reglerCalme);

// --- Fenêtre : une seule à la fois, le jeu se fige derrière ---------------------------------------

type Bouton = { mot: string; fait: () => void; gros?: boolean; icone?: Icone };
let actions: Bouton[] = [];
/** Ce que fait Échap ou le geste retour. */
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
  sons.reveiller();
  if (b) actions[Number(b.dataset.i)]?.fait();
  else if (sujet) aide(Number(sujet.dataset.aide));
  else if (cible.closest('[data-ferme]')) fermer();
  else if (cible.closest('[data-retour]')) echap();
});
fenetre.addEventListener('cancel', (e) => {
  e.preventDefault();
  echap();
});

const changer: Bouton = { mot: MOTS.changer, icone: 'jeux', fait: () => location.assign('/') };

// --- Écrans ---------------------------------------------------------------------------------------

function montrer(ecran: 'carte' | 'classement' | 'jeu'): void {
  for (const e of ['chargement', 'carte', 'classement', 'jeu']) $(`#${e}`).hidden = e !== ecran;
}
function voirCarte(): void {
  numero = 0;
  fermer();
  scene.fermer();
  montrer('carte');
  peindreCarte();
  version.arrivee();
}
function peindreCarte(): void {
  carte.montrer(progression());
  const total = progression().etoiles.reduce((a, b) => a + b, 0);
  $('#points').innerHTML = `${image('prix')}<b>${total}</b>`;
  $('#points').setAttribute('aria-label', MOTS.gagnes(total));
}
// Un autre appareil est allé plus loin.
compte.change = () => {
  if (!$('#carte').hidden) peindreCarte();
};

const classement = new Classement($('#classement'));
function voirClassement(): void {
  fermer();
  montrer('classement');
  void classement.montrer(() => compte.classement());
}
function lancer(n: number): void {
  numero = n;
  avant = -1;
  sons.reveiller();
  montrer('jeu');
  // Le premier niveau apprend à ramasser : le cadeau attend le suivant.
  const essaie = niveauEssai || carteEssai;
  const cadeau = essaie || n === 1 ? 0 : prendreCadeau(stockage, compte.joueurId);
  scene.ouvrir(creerNiveau(n), nombreEssai('rouages', 999) + cadeau);
  // On n'explique qu'au premier passage ; toujours sur un lien d'essai.
  const neuf = niveauEssai || n > progression().etoiles.length;
  expliquer([
    ...(cadeau
      ? [{ image: 'rouage', titre: MOTS.cadeau, texte: MOTS.cadeauTexte(cadeau) } as const]
      : []),
    ...(neuf && !scene.robot ? (LECONS[n] ?? []) : []),
  ]);
}
function expliquer(reste: (typeof LECONS)[number][number][]): void {
  const l = reste.shift();
  if (!l) {
    fermer();
    return;
  }
  const suite = (): void => expliquer(reste);
  ouvrir(
    `${image(l.image, 'vedette')}<h2>${l.titre}</h2><p>${l.texte}</p>`,
    [{ mot: MOTS.ok, gros: true, fait: suite }],
    suite,
  );
}

function fini(p: Partie): void {
  const n = prix(p);
  if (!n) {
    if (!niveauEssai && !carteEssai) carnet.noter(numero, false);
    sons.perdu();
    ouvrir(
      `${image('citrouille', 'vedette')}<h2>${MOTS.miam}</h2><p>${MOTS.miamTexte}</p>`,
      [
        { mot: MOTS.rejouer, icone: 'recommencer', gros: true, fait: () => lancer(numero) },
        { mot: MOTS.carte, icone: 'carte', fait: voirCarte },
      ],
      voirCarte,
    );
    return;
  }
  sons.gagne();
  ouvrir(
    `<div class="moisson" role="img" aria-label="${MOTS.sur(n, 3)}">${[1, 2, 3]
      .map((k) => image(k > n ? 'prix-vide' : 'prix'))
      .join('')}</div>${image('fete', 'fete')}<h2>${MOTS.bravo}</h2>`,
    [{ mot: MOTS.ok, gros: true, fait: voirCarte }],
    voirCarte,
  );
}

const reglages = (): string =>
  `<div class="reglages">${(['son', 'musique'] as const)
    .map(
      (quoi) =>
        `<div class="reglage">${icone(quoi)}<span>${MOTS[quoi]}</span><input type="range" min="0" max="100" step="10" data-volume="${quoi}" aria-label="${MOTS[quoi]}" value="${sons.volumes[quoi].niveau}" aria-valuetext="${sons.volumes[quoi].niveau} %" /><button type="button" role="switch" data-son="${quoi}" aria-label="${MOTS[quoi]}" aria-checked="${sons.volumes[quoi].allume}"><i></i></button></div>`,
    )
    .join('')}</div>`;
brancherVolumes(fenetre, sons.volumes, (quoi, fini) => {
  sons.reveiller();
  if (quoi === 'son' && fini) sons.rouage(2);
});

function pause(): void {
  ouvrir(
    `<h2>${MOTS.niveau(numero)}</h2>
     <div class="rappel">${image('usine')}<p><b>${MOTS.but}</b>${MOTS.butTexte}</p></div>
     ${reglages()}`,
    [
      { mot: MOTS.reprendre, icone: 'jouer', gros: true, fait: fermer },
      { mot: MOTS.rejouer, icone: 'recommencer', fait: () => lancer(numero) },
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
const AIDE = Object.values(LECONS).flat();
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
  else if (fait === 'pause') pause();
  else menu();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !fenetre.open && scene.partie?.etat === 'joue') pause();
  if (!document.hidden) void compte.synchroniser();
});
window.addEventListener('online', () => void compte.synchroniser());
void compte.synchroniser();

if (niveauEssai) lancer(niveauEssai);
else voirCarte();

// Les essais automatiques lisent l'état de la partie au lieu de deviner les images.
if (location.search) Object.assign(window, { popcornSteam: scene });
