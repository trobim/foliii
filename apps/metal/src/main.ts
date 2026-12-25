import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/latin-ext-400.css';
import './style.css';
import { Clavier } from './entrees/clavier';
import { boutonPause, lireManette, manettes } from './entrees/manette';
import { Tactile } from './entrees/tactile';
import type { Commande, Heros, Monde } from './regles';
import {
  avancer,
  borner,
  creerMonde,
  HAUTEUR_VUE,
  JARDIN,
  LARGEUR_VUE,
  RAGE,
  reprendre,
  RIEN,
  robot,
} from './regles';
import { Peintre } from './rendu/peintre';
import { chargerPlanches } from './rendu/sprites';
import { Sons } from './sons';

type Ecran = 'chargement' | 'titre' | 'heros' | 'jeu' | 'pause' | 'perdu' | 'gagne';
const PAS_MS = 1000 / 60;
/** Adresses d'essai : ?reprise=4 commence au tank, ?robot laisse le robot jouer. */
const essai = new URLSearchParams(location.search);

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
const toile = $<HTMLCanvasElement>('#toile');
const zoneTactile = $('#tactile');
const boutonSolo = $('.bouton-jeu.solo');
const pauseBouton = $('#bouton-pause');

let ecran: Ecran = 'chargement';
let monde: Monde = creerMonde('popcorn');
/** La démonstration (robot) qui tourne derrière le titre. */
let demo = true;
let auDoigt = matchMedia('(pointer: coarse)').matches;

const sons = new Sons();
const clavier = new Clavier(() => ecran === 'jeu');
const tactile = new Tactile(zoneTactile, $('#stick'), $('#pouce'));
const peintre = new Peintre(toile, await chargerPlanches());
const mouvementReduit = matchMedia('(prefers-reduced-motion: reduce)');
peintre.calme = mouvementReduit.matches;
mouvementReduit.addEventListener('change', (e) => (peintre.calme = e.matches));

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
// La même règle que #tourner dans style.css : téléphone debout, le jeu est caché, donc en pause.
const debout = matchMedia('(orientation: portrait) and (max-width: 600px)');
debout.addEventListener('change', () => debout.matches && pause());

// --- Écrans ---------------------------------------------------------------------------------------

function aller(vers: Ecran): void {
  ecran = vers;
  document.documentElement.dataset.ecran = vers;
  for (const s of document.querySelectorAll<HTMLElement>('.ecran'))
    s.hidden = s.dataset.ecran !== vers;
  clavier.relacher();
  tactile.relacher();
  pauseBouton.hidden = vers !== 'jeu';
  montrerTactile();
  if (vers === 'titre' && !demo) lancerDemo();
  if (vers === 'heros') $('#aide').textContent = aide();
  if (vers === 'gagne') bilan();
  if (vers !== 'jeu') sons.jouerMusique(vers === 'titre' || vers === 'heros' ? 'jardin' : null);
  // Clavier et manette : le premier bouton est prêt, on valide tout de suite.
  boutons()[0]?.focus({ preventScroll: true });
}

function boutons(): HTMLElement[] {
  const liste = document.querySelectorAll<HTMLElement>('.ecran:not([hidden]) :is(button, a)');
  // La flèche de retour passe en dernier.
  return [...liste].sort(
    (a, b) => Number(a.classList.contains('retour')) - Number(b.classList.contains('retour')),
  );
}

function montrerTactile(): void {
  zoneTactile.hidden = ecran !== 'jeu' || !auDoigt;
}

function aide(): string {
  if (manettes().length > 0) return 'Manette : B saute, Y tire, A lance le solo.';
  if (auDoigt) return 'Pouce gauche : courir, viser. Droit : tirer, sauter.';
  return 'Flèches : courir et viser. Espace : saut. F : tir. G : solo.';
}

function bilan(): void {
  const s = Math.round(monde.t / 60);
  const lignes: [string, string][] = [
    ['Score', String(monde.score)],
    ['Légumes', String(monde.legumes)],
    ['Temps', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`],
  ];
  $('#bilan').replaceChildren(
    ...lignes.map(([nom, valeur]) => {
      const bloc = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = nom;
      dd.textContent = valeur;
      bloc.append(dt, dd);
      return bloc;
    }),
  );
}

function lancerDemo(): void {
  demo = true;
  monde = creerMonde(Math.random() < 0.5 ? 'popcorn' : 'chocolat', {
    graine: Math.floor(Math.random() * 1e9),
  });
  peintre.vider();
  ajuster();
}

function jouer(heros: Heros): void {
  demo = false;
  monde = creerMonde(heros, {
    graine: Math.floor(Math.random() * 1e9),
    reprise: borner(Number(essai.get('reprise')) || 0, 0, JARDIN.reprises.length - 1),
  });
  peintre.vider();
  ajuster();
  if (auDoigt) pleinEcran();
  aller('jeu');
}

/** Sur téléphone, on gagne la barre du navigateur. Safari sur iPhone refuse : tant pis. */
function pleinEcran(): void {
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => undefined);
}

const FAIT: Record<string, (b: HTMLElement) => void> = {
  reprendre: () => aller('jeu'),
  son: () => {
    sons.basculer();
    montrerSon();
  },
  rejouer: () => {
    monde = reprendre(monde);
    peintre.vider();
    ajuster();
    aller('jeu');
  },
};
function montrerSon(): void {
  $('[data-fait=son]').textContent = `SON : ${sons.muet ? 'NON' : 'OUI'}`;
}

$('#ecrans').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-va], [data-fait], [data-heros]');
  if (!b) return;
  sons.reveiller();
  if (b.dataset.va) aller(b.dataset.va as Ecran);
  else if (b.dataset.heros) jouer(b.dataset.heros as Heros);
  else FAIT[b.dataset.fait!]?.(b);
});
pauseBouton.addEventListener('click', () => pause());

function pause(): void {
  if (ecran === 'jeu') aller('pause');
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    sons.dormir();
  } else if (navigator.userActivation?.hasBeenActive) sons.reveiller();
});
window.addEventListener('blur', pause);
window.addEventListener('gamepaddisconnected', pause);
window.addEventListener('gamepadconnected', () => {
  if (ecran === 'heros') $('#aide').textContent = aide();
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
window.addEventListener('keydown', (e) => {
  sons.reveiller();
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (ecran === 'pause') aller('jeu');
    else pause();
  } else if (ecran !== 'jeu' && e.code.startsWith('Arrow')) {
    deplacerChoix(e.code === 'ArrowDown' || e.code === 'ArrowRight' ? 1 : -1);
    e.preventDefault();
  }
});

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
  const neuf = (b: keyof typeof c): boolean => c[b] && !avantManette[b];
  if (neuf('pause') && ecran === 'pause') aller('jeu');
  else if (neuf('pause')) pause();
  else if (ecran !== 'jeu') {
    if (neuf('droite') || neuf('bas')) deplacerChoix(1);
    else if (neuf('gauche') || neuf('haut')) deplacerChoix(-1);
    else if (neuf('saut') || neuf('solo')) (document.activeElement as HTMLElement | null)?.click();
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
/** Arrêt sur image très court lors des gros chocs : on « sent » l'impact. */
let arret = 0;

function pas(c: Commande): void {
  avancer(monde, demo || essai.has('robot') ? robot(monde) : c);
  peintre.avancer(monde);
  if (demo) {
    if (monde.phase !== 'jeu') lancerDemo();
    return;
  }
  for (const e of monde.evenements) {
    sons.evenement(e);
    if (e.type === 'solo' || e.type === 'victoire') arret = 7;
    else if (e.type === 'aie' || (e.type === 'explosion' && e.rayon > 40)) arret = 2;
  }
  if (monde.phase !== 'jeu') aller(monde.phase);
}

function image(maintenant: number): void {
  requestAnimationFrame(image);
  retard = Math.min(retard + maintenant - avant, 100);
  avant = maintenant;
  const c = manette();
  const actif = ecran === 'jeu' || (demo && ecran !== 'chargement');
  if (!actif) retard = 0;
  if (ecran === 'jeu') {
    clavier.lire(c);
    tactile.lire(c);
    boutonSolo.hidden = monde.joueur.rage < RAGE.max;
    const boss = monde.ennemis.some((e) => e.type === 'tank');
    sons.jouerMusique(monde.fin > 0 ? null : boss ? 'tank' : 'jardin');
  }
  // Un écran à 59 ou 61 Hz ne doit pas sauter ou doubler une image de temps en temps.
  while (retard >= PAS_MS - 0.5) {
    retard = Math.max(0, retard - PAS_MS);
    if (arret > 0) arret--;
    else pas(c);
  }
  peintre.dessiner(monde, !demo);
}

montrerSon();
lancerDemo();
aller('titre');
// La police sert aussi dans l'image du jeu : on la demande avant le premier message.
void document.fonts.load('8px "Press Start 2P"');
requestAnimationFrame(image);
