import {
  brancherVolumes,
  garderAJour,
  garderHorsLigne,
  icone,
  montrerVolumes,
} from '@foliii/navigateur';
import { charger, type Images } from './images';
import {
  avancer,
  commencer,
  etoilesDe,
  neuve,
  OBJETS,
  PAS,
  poser,
  SEAU_PENDU,
  touche,
  tourner,
  type Essai,
  type Objet,
  type Piece,
  type Point,
} from './regles';
import { BOUTON, Scene } from './scene';
import { Sons } from './sons';
import { CAUSES, MOTS } from './textes';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
/** `?robot` : la machine se monte toute seule. */
const robot = new URLSearchParams(location.search).has('robot');

if (import.meta.env.PROD) garderHorsLigne();
async function chargerOuReessayer(): Promise<Images> {
  try {
    return await charger();
  } catch {
    const b = $<HTMLButtonElement>('#recharger');
    b.hidden = false;
    await new Promise((fait) => b.addEventListener('click', fait, { once: true }));
    b.hidden = true;
    return chargerOuReessayer();
  }
}

let pieces: Piece[] = [];
let essai: Essai | null = null;
/** L'objet tenu ; `depuis` : où le doigt s'est posé, pour distinguer un toucher d'un glissé. */
let tenu: { piece: Piece; depuis: Point; ecart: Point; bouge: boolean; id: number } | null = null;
let essais = 0;

const fenetre = $<HTMLDialogElement>('#fenetre');
const version = garderAJour({ calme: () => !essai && pieces.length === 0 && !fenetre.open });

const images = await chargerOuReessayer();
await document.fonts.load("800 18px 'Nunito Variable'", 'Aşğ').catch(() => undefined);
const sons = new Sons();
const toile = $<HTMLCanvasElement>('#toile');
const scene = new Scene(toile, images, matchMedia('(prefers-reduced-motion: reduce)').matches);
const mot = $('#mot');
const bouton = $<HTMLButtonElement>('#lancer');

const ROUE =
  '<svg class="roue" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.19 4.94L9.81 2.04L14.19 2.04L14.81 4.94L15 5.02L17.49 3.41L20.59 6.51L18.98 9L19.06 9.19L21.96 9.81L21.96 14.19L19.06 14.81L18.98 15L20.59 17.49L17.49 20.59L15 18.98L14.81 19.06L14.19 21.96L9.81 21.96L9.19 19.06L9 18.98L6.51 20.59L3.41 17.49L5.02 15L4.94 14.81L2.04 14.19L2.04 9.81L4.94 9.19L5.02 9L3.41 6.51L6.51 3.41L9 5.02ZM12 8.6a3.4 3.4 0 1 0 0 6.8a3.4 3.4 0 1 0 0-6.8Z"/></svg>';
$('#retour').innerHTML = icone('retour');
$('#roue').innerHTML = ROUE;

const tiroir = (): Objet[] =>
  OBJETS.filter((o) => tenu?.piece.objet !== o && !pieces.some((p) => p.objet === o));

function dire(texte: string): void {
  if (mot.textContent !== texte) mot.textContent = texte;
}
/** Boutons et messages suivent la salle, dont la taille dépend de l'écran. */
function placer(): void {
  scene.mesurer();
  const b = scene.versEcran(BOUTON);
  const taille = Math.max(48, 88 * scene.echelle);
  Object.assign(bouton.style, {
    left: `${b.x}px`,
    top: `${b.y}px`,
    width: `${taille}px`,
    height: `${taille}px`,
  });
  // Le message se pose sur le mur nu, en haut à droite, jamais sur la machine.
  const m = scene.versEcran({ x: 1070, y: 62 });
  Object.assign(mot.style, {
    left: `${m.x}px`,
    top: `${m.y}px`,
    width: `${Math.min(340, 440 * scene.echelle)}px`,
  });
}
function rafraichir(): void {
  bouton.innerHTML = icone(essai ? 'recommencer' : 'jouer');
  bouton.classList.toggle('retour', essai !== null);
  bouton.classList.toggle('pret', !essai && pieces.length > 1);
  bouton.setAttribute('aria-label', essai ? MOTS.revenir : MOTS.lancer);
  if (essai) return;
  const tournables = pieces.some((p) => p.objet !== 'loupe' && p.objet !== 'seau');
  dire(essais > 0 ? '' : pieces.length === 0 ? MOTS.debut : tournables ? MOTS.tourne : '');
}

function lancer(): void {
  essai = commencer(pieces);
  sons.lance();
  dire('');
  rafraichir();
}
function revenir(): void {
  essai = null;
  essais++;
  scene.eteindre();
  rafraichir();
  version.arrivee();
}
// Au doigt, on agit dès qu'il se lève : juste après un glissement, le navigateur
// n'envoie pas toujours le « click » du premier toucher.
let leveA = -1000;
const actionner = (): void => (essai ? revenir() : lancer());
bouton.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'mouse') return;
  const r = bouton.getBoundingClientRect();
  const dedans =
    e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  if (!dedans) return;
  leveA = performance.now();
  actionner();
});
bouton.addEventListener('click', () => {
  if (performance.now() - leveA > 700) actionner();
});

// --- Les doigts ------------------------------------------------------------------------------------

const ici = (e: PointerEvent): Point => scene.versSalle({ x: e.offsetX, y: e.offsetY });
/** Sous le bord du tiroir, l'objet se range. */
const auTiroir = (p: Point): boolean => p.y > 640;

toile.addEventListener('pointerdown', (e) => {
  if (tenu) return;
  const p = ici(e);
  // Après un raté, toucher un objet suffit pour reprendre le montage.
  if (essai?.fin && essai.fin !== 'pop') revenir();
  if (essai) return;
  const rang = pieces.findLastIndex((q) => touche(q, p.x, p.y));
  let piece = pieces[rang];
  const neuf = scene.dansTiroir(p, tiroir());
  if (piece) pieces = pieces.filter((q) => q !== piece);
  else if (neuf) piece = neuve(neuf, p.x, p.y);
  if (!piece) return;
  tenu = {
    piece,
    depuis: { x: p.x, y: p.y },
    ecart: neuf && rang < 0 ? { x: 0, y: 0 } : { x: piece.x - p.x, y: piece.y - p.y },
    bouge: false,
    id: e.pointerId,
  };
  toile.setPointerCapture(e.pointerId);
  sons.prend();
  rafraichir();
});
toile.addEventListener('pointermove', (e) => {
  if (tenu?.id !== e.pointerId) return;
  const p = ici(e);
  if (Math.hypot(p.x - tenu.depuis.x, p.y - tenu.depuis.y) * scene.echelle > 8) tenu.bouge = true;
  if (!tenu.bouge) return;
  tenu.piece.x = p.x + tenu.ecart.x;
  tenu.piece.y = p.y + tenu.ecart.y;
  if (!auTiroir(p)) poser(tenu.piece);
});
function lacher(e: PointerEvent): void {
  if (tenu?.id !== e.pointerId) return;
  const { piece, bouge, depuis } = tenu;
  tenu = null;
  if (!auTiroir(bouge ? ici(e) : depuis)) {
    if (!bouge) {
      tourner(piece);
      sons.tourne();
    } else sons.pose();
    poser(piece);
    pieces = [...pieces, piece];
  }
  rafraichir();
}
toile.addEventListener('pointerup', lacher);
toile.addEventListener('pointercancel', lacher);

// --- Les fenêtres ----------------------------------------------------------------------------------

const reglages = (): string =>
  (['son', 'musique'] as const)
    .map(
      (q) =>
        `<div class="reglage">${icone(q)}<span>${MOTS[q]}</span><input type="range" min="0" max="100" step="10" data-volume="${q}" aria-label="${MOTS[q]}" /><button type="button" role="switch" data-son="${q}" aria-label="${MOTS[q]}"><i></i></button></div>`,
    )
    .join('');

function ouvrir(html: string): void {
  fenetre.innerHTML = `<button class="rond" type="button" data-fait="fermer" aria-label="${MOTS.fermer}">${'<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'}</button>${html}`;
  montrerVolumes(fenetre, sons.volumes);
  if (!fenetre.open) fenetre.showModal();
}
$('#roue').addEventListener('click', () =>
  ouvrir(
    `<h2>${MOTS.menu}</h2>${reglages()}<div class="boutons"><button class="large" type="button" data-fait="vider">${icone('recommencer')}${MOTS.vider}</button><a class="large" href="/" data-partir>${icone('jeux')}${MOTS.jeux}</a></div>`,
  ),
);
function gagner(e: Essai): void {
  const dessin =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2l3 6.3 6.8.9-5 4.7 1.3 6.8L12 17.6l-6.1 3.3 1.3-6.8-5-4.7 6.8-.9z" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  const lignes = [MOTS.reussi, MOTS.peu, MOTS.dore];
  ouvrir(
    `<h2>${MOTS.gagne}</h2><ul class="etoiles">${etoilesDe(e)
      .map((ok, i) => `<li class="${ok ? 'oui' : 'non'}">${dessin}${lignes[i]}</li>`)
      .join(
        '',
      )}</ul><div class="boutons"><button class="large fort" type="button" data-fait="encore">${icone('recommencer')}${MOTS.encore}</button></div>`,
  );
}
fenetre.addEventListener('click', (e) => {
  const fait = (e.target as Element).closest<HTMLElement>('[data-fait]')?.dataset.fait;
  if (fait === 'vider') {
    pieces = [];
    revenir();
  }
  if (fait) fenetre.close();
});
// Fermer après une victoire, par n'importe quel moyen, ramène au montage.
fenetre.addEventListener('close', () => {
  if (essai?.fin === 'pop') revenir();
});
brancherVolumes(fenetre, sons.volumes, () => sons.suivre());

// --- Plein écran, son, départ ----------------------------------------------------------------------

window.addEventListener(
  'click',
  (e) => {
    sons.reveiller();
    const doigt = (e as PointerEvent).pointerType === 'touch';
    if (!doigt || document.fullscreenElement || (e.target as Element).closest('[data-partir]'))
      return;
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => undefined);
  },
  { capture: true },
);
new ResizeObserver(placer).observe(toile);

$('#chargement').hidden = true;
$('#jeu').hidden = false;
placer();
rafraichir();
if (robot) {
  pieces = [
    neuve('loupe', 335, 232),
    neuve('seau', SEAU_PENDU.x, SEAU_PENDU.y),
    neuve('rampe', 950, 432),
  ];
  pieces.forEach(poser);
  lancer();
}

let avant = performance.now();
let reste = 0;
/** Téléphone debout, la page demande de le tourner : la machine attend. */
const debout = matchMedia('(orientation: portrait)');
function image(maintenant: number): void {
  const dt = Math.min(0.05, (maintenant - avant) / 1000);
  avant = maintenant;
  if (essai && !essai.fin && !debout.matches && !fenetre.open) {
    reste += dt;
    const pas = Math.floor(reste / PAS);
    reste -= pas * PAS;
    avancer(essai, pas);
    for (const { quoi } of essai.evenements) if (quoi !== 'plouf' && quoi !== 'plein') sons[quoi]();
    scene.montrer(essai.evenements);
    essai.evenements = [];
    if (essai.fin === 'pop') {
      const fini = essai;
      setTimeout(() => essai === fini && gagner(fini), 2600);
    } else if (essai.fin) {
      sons.rate();
      dire(CAUSES[essai.fin]);
    }
  }
  const range = tenu ? tenu.piece.y > 630 || (!tenu.bouge && auTiroir(tenu.depuis)) : false;
  scene.peindre({ pieces, tiroir: tiroir(), main: tenu?.piece ?? null, range, essai }, dt);
  requestAnimationFrame(image);
}
requestAnimationFrame(image);
