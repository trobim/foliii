import {
  brancherVolumes,
  garderAJour,
  garderHorsLigne,
  icone,
  type Icone,
} from '@foliii/navigateur';
import { adresse, charger, type NomImage, type Planche } from './images';
import { Scene } from './jeu/scene';
import { NIVEAUX, prix, type Partie } from './regles';
import { Sons } from './sons';
import { LECONS, MOTS } from './textes';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
/** Essais : ?robot joue tout seul, ?rouages=200 remplit la poche au départ. */
const essai = new URLSearchParams(location.search);

const sons = new Sons();
const fenetre = $<HTMLDialogElement>('#fenetre');

if (import.meta.env.PROD) garderHorsLigne();
/** Nouvelle version du jeu : jamais pendant un niveau. */
const version = garderAJour({ calme: () => $('#jeu').hidden === true });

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
  document.fonts.load("900 20px 'Nunito Variable'", '0123').catch(() => undefined),
]);
const image = (nom: NomImage, classe = ''): string =>
  `<img src="${adresse(nom)}" alt="" class="${classe}" />`;

const poche = $('#poche');
poche.innerHTML = `${image('rouage')}<b></b>`;
const nombre = poche.querySelector('b')!;
poche.addEventListener('animationend', () => poche.classList.remove('gagne'));
let avant = -1;

const scene = new Scene($<HTMLCanvasElement>('#toile'), $('#manette'), images, sons, {
  compteur(n) {
    if (n === avant) return;
    if (n > avant) poche.classList.add('gagne');
    avant = n;
    nombre.textContent = String(n);
    poche.setAttribute('aria-label', MOTS.poche(n));
  },
  fini,
});
scene.robot = essai.has('robot');
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const reglerCalme = (): void => void (scene.calme = calme.matches);
reglerCalme();
calme.addEventListener('change', reglerCalme);

// --- Fenêtre : une seule à la fois, le jeu se fige derrière ---------------------------------------

type Bouton = { mot: string; fait: () => void; gros?: boolean; icone?: Icone };
let actions: Bouton[] = [];
/** Ce que fait Échap ou le geste retour. */
let echap: () => void = fermer;

function ouvrir(html: string, boutons: Bouton[], quitter: () => void = fermer): void {
  actions = boutons;
  echap = quitter;
  scene.gele = true;
  fenetre.innerHTML = `${html}<div class="boutons">${boutons
    .map(
      (b, i) =>
        `<button type="button" class="${b.gros ? 'gros' : 'petit'}" data-i="${i}">${b.icone ? icone(b.icone) : ''}${b.mot}</button>`,
    )
    .join('')}</div>`;
  if (!fenetre.open) fenetre.showModal();
  fenetre.querySelector<HTMLElement>('.gros')?.focus();
}
function fermer(): void {
  if (fenetre.open) fenetre.close();
  scene.gele = false;
  $('#toile').focus({ preventScroll: true });
}
fenetre.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-i]');
  if (!b) return;
  sons.reveiller();
  actions[Number(b.dataset.i)]?.fait();
});
fenetre.addEventListener('cancel', (e) => {
  e.preventDefault();
  echap();
});

const changer: Bouton = { mot: MOTS.changer, icone: 'jeux', fait: () => location.assign('/') };

function lancer(): void {
  avant = -1;
  scene.ouvrir(NIVEAUX[0]!, Math.min(999, Math.max(0, Number(essai.get('rouages')) || 0)));
  fermer();
}
function expliquer(k = 0): void {
  const l = LECONS[k];
  if (!l) {
    fermer();
    return;
  }
  const suite = (): void => expliquer(k + 1);
  ouvrir(
    `${image(l.image, 'vedette')}<h2>${l.titre}</h2><p>${l.texte}</p>`,
    [{ mot: MOTS.ok, gros: true, fait: suite }],
    suite,
  );
}

function fini(p: Partie): void {
  const n = prix(p);
  if (!n) {
    sons.perdu();
    ouvrir(
      `${image('citrouille', 'vedette')}<h2>${MOTS.miam}</h2><p>${MOTS.miamTexte}</p>`,
      [{ mot: MOTS.rejouer, icone: 'recommencer', gros: true, fait: lancer }, changer],
      lancer,
    );
    return;
  }
  sons.gagne();
  ouvrir(
    `<div class="moisson" role="img" aria-label="${MOTS.sur(n, 3)}">${[1, 2, 3]
      .map((k) => image(k > n ? 'prix-vide' : 'prix'))
      .join('')}</div>${image('fete', 'fete')}<h2>${MOTS.bravo}</h2>`,
    // La carte n'existe pas encore : OK relance le même niveau.
    [{ mot: MOTS.ok, gros: true, fait: lancer }],
    lancer,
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
    `<h2>${MOTS.pause}</h2>
     <div class="rappel">${image('usine')}<p><b>${MOTS.but}</b>${MOTS.butTexte}</p></div>
     ${reglages()}`,
    [
      { mot: MOTS.reprendre, icone: 'jouer', gros: true, fait: fermer },
      { mot: MOTS.rejouer, icone: 'recommencer', fait: lancer },
      changer,
    ],
  );
}
$('#pause').addEventListener('click', () => {
  sons.reveiller();
  pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !fenetre.open && scene.partie?.etat === 'joue') pause();
});

version.arrivee();
$('#chargement').hidden = true;
$('#jeu').hidden = false;
lancer();
if (!scene.robot) expliquer();

// Les essais automatiques lisent l'état de la partie au lieu de deviner les images.
if (location.search) Object.assign(window, { popcornSteam: scene });
