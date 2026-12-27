import {
  brancherVolumes,
  garderAJour,
  garderHorsLigne,
  icone,
  montrerVolumes,
} from '@foliii/navigateur';
import { CarnetParties } from '@foliii/navigateur/parties';
import { Indices } from './cadeau';
import { HTML_CLASSEMENT, montrerClassement } from './classement';
import { Compte } from './compte';
import { montrer, type Decouverte } from './demo';
import { adresse, charger, type Images } from './images';
import { mondeDe } from './mondes';
import { Partie } from './partie';
import { lire, niveauDe } from './regles';
import { solutionDe } from './regles/indice';
import { Sons } from './sons';
import { stockage } from '@foliii/navigateur/stockage';
import { suivreTemps } from '@foliii/navigateur/temps';
import { CAUSES, DECOUVERTES, MOTS } from './textes';
import { feterAutocollants } from '@foliii/navigateur/autocollants';
import { mesuresMachine } from '@foliii/protocol';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
/** `?robot` : chaque niveau ouvert se résout tout seul. */
const demande = new URLSearchParams(location.search);
const robot = demande.has('robot');
/** `?niveau=11` : pour essayer un niveau sans avoir fini ceux d'avant. */
const essai = Math.min(9999, Number(demande.get('niveau')) || 0);

/**
 * Le chemin est une image qui se répète sans fin : d'abord ses saisons, puis une bande où la
 * neige redevient potager. Mesures en pixels de l'image.
 */
const PEINT = { large: 1200, saisons: 2150, tour: 2650 };
/** Le milieu des étapes : en travers en pour cent, et en pixels depuis le bas. */
const PREMIER_TOUR: readonly (readonly [number, number])[] = [
  [50, 183],
  [40, 419],
  [64, 570],
  [74, 774],
  [55, 989],
  [54, 1204],
  [70, 1398],
  [49, 1613],
  [30, 1795],
  [46, 1978],
];
/** Les tours suivants commencent dans la bande, sous le potager. */
const AUTRES_TOURS: readonly (readonly [number, number])[] = [
  [66, -400],
  [35, -130],
  [50, 183],
  [40, 419],
  [70, 667],
  [66, 892],
  [54, 1161],
  [70, 1398],
  [42, 1688],
  [46, 1978],
];
const PAR_TOUR = 10;
function etapeDe(n: number): readonly [number, number] {
  const tour = Math.floor((n - 1) / PAR_TOUR);
  const [x, y] = (tour ? AUTRES_TOURS : PREMIER_TOUR)[(n - 1) % PAR_TOUR]!;
  return [x, y + tour * PEINT.tour];
}
/** Au premier niveau où l'objet sert, une petite scène montre son effet. */
const NOUVEAUTES: Readonly<Record<number, Decouverte>> = {
  1: 'miroir',
  3: 'loupe',
  4: 'verre',
  6: 'prisme',
  9: 'trous',
  11: 'ciseaux',
  14: 'poids',
};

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

let partie: Partie | null = null;
let niveau = 0;
const compte = new Compte(stockage, (...a) => fetch(...a));
const carnet = new CarnetParties(stockage, (...a) => fetch(...a), 'machine');
const indices = new Indices(stockage, compte.joueurId);
/** Les liens d'essai n'enregistrent rien : ils comptent dans leur coin, avec trois indices. */
const horsCompte = robot || essai > 0;
let finisEssai = Math.max(0, essai - 1, compte.finis);
let indicesEssai = 3;
/** Un seul indice par niveau, pour que le casse-tête reste un casse-tête. */
const aidesEssai = new Set<number>();
const dejaAide = (n: number): boolean => (horsCompte ? aidesEssai.has(n) : indices.aDonne(n));
const lesFinis = (): number => (horsCompte ? finisEssai : compte.finis);
const lesIndices = (): number => (horsCompte ? indicesEssai : indices.nombre);
const fenetre = $<HTMLDialogElement>('#fenetre');
const rienEnCours = () => !partie && !fenetre.open;
const version = garderAJour({
  calme: rienEnCours,
  avant: () => compte.synchroniser(),
});
/** Le temps joué, et les limites de ses parents. */
const temps = suivreTemps({ jeu: 'machine', calme: rienEnCours });

const images = await chargerOuReessayer();
await document.fonts.load("800 18px 'Nunito Variable'", 'Aşğ').catch(() => undefined);
const sons = new Sons();
const toile = $<HTMLCanvasElement>('#toile');
const mot = $('#mot');
const bouton = $<HTMLButtonElement>('#lancer');
const indice = $<HTMLButtonElement>('#indice');
const cochon = $<HTMLImageElement>('#cochon');

const ROUE =
  '<svg class="roue" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.19 4.94L9.81 2.04L14.19 2.04L14.81 4.94L15 5.02L17.49 3.41L20.59 6.51L18.98 9L19.06 9.19L21.96 9.81L21.96 14.19L19.06 14.81L18.98 15L20.59 17.49L17.49 20.59L15 18.98L14.81 19.06L14.19 21.96L9.81 21.96L9.19 19.06L9 18.98L6.51 20.59L3.41 17.49L5.02 15L4.94 14.81L2.04 14.19L2.04 9.81L4.94 9.19L5.02 9L3.41 6.51L6.51 3.41L9 5.02ZM12 8.6a3.4 3.4 0 1 0 0 6.8a3.4 3.4 0 1 0 0-6.8Z"/></svg>';
$('#retour').innerHTML = icone('retour');
$('#roue').innerHTML = ROUE;
$<HTMLImageElement>('.champignons').src = adresse('champignons');

// --- La carte --------------------------------------------------------------------------------------

/** Combien de tours le chemin montre : toujours un de plus que celui où on est. */
let tours = 0;
const peints = new Set<number>();
/** Peint les étapes des tours qui approchent de l'écran : le chemin peut être très long. */
function peindreTours(): void {
  const finis = lesFinis();
  const carte = $('#carte');
  const chemin = $('#chemin');
  const pixel = chemin.offsetWidth / PEINT.large;
  const bas = chemin.offsetHeight - carte.scrollTop - carte.clientHeight;
  const de = Math.floor((bas / pixel - PEINT.saisons) / PEINT.tour);
  const a = Math.ceil((bas + carte.clientHeight * 2) / pixel / PEINT.tour);
  for (let tour = Math.max(0, de); tour <= Math.min(tours - 1, a); tour++) {
    if (peints.has(tour)) continue;
    peints.add(tour);
    for (let n = tour * PAR_TOUR + 1; n <= (tour + 1) * PAR_TOUR; n++) {
      const etat = n <= finis ? 'fait' : n === finis + 1 ? 'courant' : 'ferme';
      const e = document.createElement('button');
      e.type = 'button';
      e.className = `etape ${etat}${n > 99 ? ' long' : ''}`;
      e.dataset.niveau = String(n);
      e.disabled = etat === 'ferme';
      e.setAttribute('aria-label', `${MOTS.niveau} ${n}`);
      const popcorn = etat === 'fait' ? `<img src="${adresse('popcorn')}" alt="" />` : '';
      e.innerHTML = `${popcorn}<span>${n}</span>`;
      // Le site interdit les styles écrits dans le HTML : les places se donnent d'ici.
      const [x, y] = etapeDe(n);
      Object.assign(e.style, { left: `${x}%`, top: `${100 - (y / hauteur()) * 100}%` });
      chemin.append(e);
    }
  }
}
const hauteur = (): number => PEINT.saisons + (tours - 1) * PEINT.tour;
function montrerCarte(): void {
  partie = null;
  $('#jeu').hidden = true;
  const finis = lesFinis();
  tours = Math.floor(finis / PAR_TOUR) + 2;
  peints.clear();
  const chemin = $('#chemin');
  chemin.replaceChildren();
  chemin.style.backgroundImage = `url(${adresse('carte')})`;
  chemin.style.aspectRatio = `${PEINT.large} / ${hauteur()}`;
  const [x, y] = etapeDe(finis + 1);
  const haut = 100 - (y / hauteur()) * 100;
  // Le cochon attend sur l'herbe, du côté où il y a de la place.
  const marcheur = new Image();
  marcheur.className = 'marcheur';
  marcheur.src = adresse('joie');
  const cote = x > 50 ? -1 : 1;
  Object.assign(marcheur.style, {
    left: `calc(${x}% + ${cote} * 1.32 * var(--rond))`,
    top: `${haut}%`,
  });
  const carte = $('#carte');
  carte.hidden = false;
  carte.scrollTop = (chemin.offsetHeight * haut) / 100 - carte.clientHeight / 2;
  peindreTours();
  chemin.append(marcheur);
  version.arrivee();
}
$('#carte').addEventListener('scroll', peindreTours, { passive: true });
window.addEventListener('resize', () => partie || peindreTours());
$('#chemin').addEventListener('click', (e) => {
  const n = (e.target as Element).closest<HTMLElement>('[data-niveau]')?.dataset.niveau;
  if (!n) return;
  history.pushState({ niveau: Number(n) }, '');
  ouvrirNiveau(Number(n));
});

// --- Un niveau -------------------------------------------------------------------------------------

const dire = (texte: string): void => {
  if (mot.textContent !== texte) mot.textContent = texte;
};
function placer(): void {
  if (!partie) return;
  const { bouton: b, indice: i, cochon: c, mot: m, taille, largeurMot } = partie.mesurer();
  Object.assign(indice.style, { left: `${i.x}px`, top: `${i.y}px` });
  Object.assign(bouton.style, {
    left: `${b.x}px`,
    top: `${b.y}px`,
    width: `${taille}px`,
    height: `${taille}px`,
  });
  Object.assign(cochon.style, { left: `${c.x}px`, top: `${c.y}px`, width: `${c.l}px` });
  Object.assign(mot.style, { left: `${m.x}px`, top: `${m.y}px`, width: `${largeurMot}px` });
  toile.dataset.reperes = partie.reperes;
}
function humeur(nom: 'pense' | 'joie' | 'triste'): void {
  const src = adresse(nom);
  if (cochon.getAttribute('src') !== src) cochon.src = src;
  cochon.className = nom;
}
/** L'ampoule n'est là que s'il reste un indice, une fois les deux premiers niveaux passés. */
function montrerIndices(): void {
  const n = lesIndices();
  indice.hidden = !partie || partie.lance || niveau <= 2 || n < 1 || dejaAide(niveau);
  $('#jeu').classList.toggle('aide', !indice.hidden);
  indice.innerHTML = `${AMPOULE}<b>${n}</b>`;
  indice.setAttribute('aria-label', `${MOTS.indice} (${n})`);
}
function aider(): void {
  if (!partie || partie.lance) return;
  if (!partie.aider()) return dire(MOTS.bienPose);
  if (horsCompte) {
    indicesEssai--;
    aidesEssai.add(niveau);
  } else indices.utiliser(niveau);
  montrerIndices();
}
function rafraichir(): void {
  if (!partie) return;
  const { lance, pret, pieces } = partie;
  bouton.innerHTML = icone(lance ? 'recommencer' : 'jouer');
  bouton.classList.toggle('retour', lance);
  bouton.classList.toggle('pret', !lance && pret);
  bouton.setAttribute('aria-label', lance ? MOTS.revenir : MOTS.lancer);
  montrerIndices();
  if (lance) return;
  humeur('pense');
  // Les deux premiers niveaux apprennent les deux gestes : poser, puis tourner.
  const aTourner = niveau <= 2 && pieces.length > 0 && pieces.every((q) => q.sens === '/');
  const aRanger = niveau === 11 && pret;
  dire(
    aRanger
      ? MOTS.ordre
      : pret
        ? ''
        : aTourner
          ? MOTS.tourne
          : niveau === 1 && !pieces.length
            ? MOTS.glisse
            : '',
  );
}
function ouvrirNiveau(n: number): void {
  if (temps.fini(montrerCarte)) return;
  fete = false;
  niveau = n;
  $('#carte').hidden = true;
  $('#jeu').hidden = false;
  $('#numero').textContent = String(n);
  $('#jeu').dataset.monde = mondeDe(n).nom;
  const plateau = lire(niveauDe(n));
  const celle = (partie = new Partie(toile, images, sons, plateau, mondeDe(n), {
    change: rafraichir,
    rate: (c) => {
      humeur('triste');
      dire(CAUSES[c]);
      if (!horsCompte) carnet.noter(n, false);
    },
    gagne: () => {
      humeur('joie');
      if (horsCompte) finisEssai = Math.max(finisEssai, n);
      else {
        compte.noter(n);
        carnet.noter(n, true);
      }
      setTimeout(() => partie === celle && celle.lance && gagner(), 1500);
    },
  }));
  placer();
  rafraichir();
  const nouveau = NOUVEAUTES[n];
  if (robot) {
    celle.installer(solutionDe(plateau));
    actionner();
  } else if (nouveau && lesFinis() < n) decouvrir(nouveau);
}
function actionner(): void {
  if (!partie || partie.reussi) return;
  if (partie.lance) return partie.revenir();
  dire('');
  partie.lancer();
  rafraichir();
}
// Au doigt, on agit dès qu'il se lève : juste après un glissement, le navigateur
// n'envoie pas toujours le « click » du premier toucher.
function auToucher(b: HTMLButtonElement, faire: () => void): void {
  let leveA = -1000;
  b.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse') return;
    const r = b.getBoundingClientRect();
    const dedans =
      e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!dedans) return;
    leveA = performance.now();
    faire();
  });
  b.addEventListener('click', () => {
    if (performance.now() - leveA > 700) faire();
  });
}
auToucher(bouton, actionner);
auToucher(indice, aider);
toile.addEventListener('pointerdown', (e) => {
  partie?.appuyer({ x: e.offsetX, y: e.offsetY }, e.pointerId, e.pointerType !== 'mouse');
  toile.setPointerCapture(e.pointerId);
});
toile.addEventListener('pointermove', (e) =>
  partie?.glisser({ x: e.offsetX, y: e.offsetY }, e.pointerId),
);
toile.addEventListener('pointerup', (e) => partie?.lacher(e.pointerId));
toile.addEventListener('pointercancel', (e) => partie?.lacher(e.pointerId, true));

// --- Aller et revenir ------------------------------------------------------------------------------

$('#retour').addEventListener('click', (e) => {
  if (!partie) return;
  e.preventDefault();
  history.back();
});
window.addEventListener('popstate', () => {
  if (fenetre.open) fenetre.close();
  montrerCarte();
});
if (history.state?.niveau) history.replaceState(null, '');

// --- Les fenêtres ----------------------------------------------------------------------------------

const CROIX =
  '<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const reglages = (): string =>
  (['son', 'musique'] as const)
    .map(
      (q) =>
        `<div class="reglage">${icone(q)}<span>${MOTS[q]}</span><input type="range" min="0" max="100" step="10" data-volume="${q}" aria-label="${MOTS[q]}" /><button type="button" role="switch" data-son="${q}" aria-label="${MOTS[q]}"><i></i></button></div>`,
    )
    .join('');
const large = (fait: string, contenu: string, fort = false): string =>
  `<button class="large${fort ? ' fort' : ''}" type="button" data-fait="${fait}">${contenu}</button>`;

let arreterDemo: (() => void) | null = null;
function ouvrir(html: string, croix = true): void {
  fenetre.innerHTML = `${croix ? `<button class="rond" type="button" data-fait="fermer" aria-label="${MOTS.fermer}">${CROIX}</button>` : ''}${html}`;
  montrerVolumes(fenetre, sons.volumes);
  if (!fenetre.open) fenetre.showModal();
}
const AMPOULE =
  '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4C15 4 9 11 9 19c0 6 4 9 6 13h18c2-4 6-7 6-13 0-8-6-15-15-15Z" fill="#ffe45c"/><path d="M17 34h14v5c0 3-3 5-7 5s-7-2-7-5Z" fill="#b9c3cf"/><path d="M16 18c0-4 3-7 7-7" stroke="#fff" fill="none"/></svg>';
function ouvrirMenu(): void {
  const enJeu = partie
    ? large('vider', icone('recommencer') + MOTS.vider) +
      large('carte', icone('carte') + MOTS.carte)
    : '';
  ouvrir(
    `<h2>${MOTS.menu}</h2>${reglages()}<div class="boutons">${enJeu}${large('classement', icone('copains') + MOTS.classement)}<a class="large" href="/" data-partir>${icone('jeux')}${MOTS.jeux}</a></div>`,
  );
}
$('#roue').addEventListener('click', ouvrirMenu);
function voirClassement(): void {
  ouvrir(
    `<button class="rond avant" type="button" data-fait="menu" aria-label="${MOTS.retour}">${icone('retour')}</button><h2>${MOTS.classement}</h2><div id="classement">${HTML_CLASSEMENT}</div>`,
  );
  void montrerClassement($('#classement'), () => compte.classement());
}
/** La part du jeu dans le cadeau que la page des jeux vient d'ouvrir. */
function annoncerCadeau(): void {
  if (horsCompte) return;
  const duJour = indices.recevoir();
  const offerts = indices.recevoirLettres();
  const n = duJour + offerts;
  if (!n) return;
  ouvrir(
    `<h2>${duJour ? MOTS.cadeau : MOTS.cadeauOffert}</h2><div class="ampoule">${AMPOULE}</div><p>${MOTS.cadeauTexte(n)}</p><div class="boutons">${large('fermer', 'OK', true)}</div>`,
    false,
  );
}
function decouvrir(quoi: Decouverte): void {
  ouvrir(
    `<h2>${DECOUVERTES[quoi]}</h2><canvas class="demo"></canvas><div class="boutons">${large('fermer', MOTS.compris, true)}</div>`,
    false,
  );
  arreterDemo = montrer(fenetre.querySelector('canvas')!, images, mondeDe(niveau), quoi);
}
/** L'album d'autocollants : un niveau gagné ou la carte ouverte peut en donner. */
function feter(parDessus = false): void {
  if (horsCompte) return;
  feterAutocollants(stockage, compte.joueurId, 'machine', mesuresMachine(compte), parDessus);
}
/** La fenêtre ouverte est celle de la victoire. */
let fete = false;
function gagner(): void {
  fete = true;
  ouvrir(
    `<h2>${MOTS.gagne}</h2><img class="fete" src="${adresse('marmite2')}" alt="" /><div class="boutons">${large('suivant', icone('jouer') + MOTS.suivant, true)}${large('carte', icone('carte') + MOTS.carte)}</div>`,
    false,
  );
  feter(true);
}
fenetre.addEventListener('click', (e) => {
  const fait = (e.target as Element).closest<HTMLElement>('[data-fait]')?.dataset.fait;
  if (!fait) return;
  // D'une fenêtre à l'autre, on ne ferme pas : seul le contenu change.
  if (fait === 'classement') return voirClassement();
  if (fait === 'menu') return ouvrirMenu();
  fenetre.close();
  if (fait === 'vider') partie?.vider();
  if (fait === 'carte') history.back();
  if (fait === 'suivant') ouvrirNiveau(niveau + 1);
});
fenetre.addEventListener('close', () => {
  // L'annonce arrive en retard : une autre fenêtre est peut-être déjà ouverte.
  if (fenetre.open) return;
  arreterDemo?.();
  arreterDemo = null;
  // Fermée au clavier après une victoire : on revient au montage.
  if (fete) partie?.revenir();
  fete = false;
});
brancherVolumes(fenetre, sons.volumes, () => sons.suivre());

// --- Son, départ -----------------------------------------------------------------------------------

window.addEventListener('click', () => sons.reveiller(), { capture: true });
new ResizeObserver(placer).observe(toile);

// Un autre appareil est allé plus loin : le chemin se met à jour, jamais pendant un niveau.
compte.change = () => {
  if (partie || horsCompte) return;
  montrerCarte();
  feter();
};
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) void compte.synchroniser();
});
window.addEventListener('online', () => void compte.synchroniser());
void compte.synchroniser();

$('#chargement').hidden = true;
$('#retour').hidden = $('#roue').hidden = false;
montrerCarte();
annoncerCadeau();
feter();

let avant = performance.now();
function image(maintenant: number): void {
  const dt = Math.min(0.05, (maintenant - avant) / 1000);
  avant = maintenant;
  partie?.image(fenetre.open ? 0 : dt);
  requestAnimationFrame(image);
}
requestAnimationFrame(image);
