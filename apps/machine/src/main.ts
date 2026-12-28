import {
  brancherVolumes,
  garderAJour,
  adresseAvatar,
  garderHorsLigne,
  icone,
  montrerVolumes,
  Nouveautes,
  pageNouveautes,
} from '@foliii/navigateur';
import { TEXTES_DEFIS } from '@foliii/content/defis';
import { nouveauDe, TEXTES_NOUVEAUTES } from '@foliii/content/jeux';
import { ANCRES_NOTIFICATIONS } from '@foliii/content/notifications';
import { deuxPoints, remplir } from '@foliii/langues';
import { Defis, type BoutonDefi, type PartieDefi } from '@foliii/navigateur/defis';
import { CasseTeteSchema, mesuresMachine, PLATEAU_MACHINE, type CasseTete } from '@foliii/protocol';
import { CarnetParties } from '@foliii/navigateur/parties';
import { Atelier } from './atelier';
import { Indices } from './cadeau';
import { HTML_CLASSEMENT, montrerClassement } from './classement';
import { Compte } from './compte';
import { montrer, type Decouverte } from './demo';
import { adresse, charger, type Images } from './images';
import { mondeDe } from './mondes';
import { Partie } from './partie';
import { defaut, demonter, lire, niveauDe, remonter } from './regles';
import { solutionDe } from './regles/indice';
import { Sons } from './sons';
import { stockage } from '@foliii/navigateur/stockage';
import { suivreTemps } from '@foliii/navigateur/temps';
import { CAUSES, DECOUVERTES, DEFAUTS, MOTS, NEUF } from './textes';
import { feterAutocollants } from '@foliii/navigateur/autocollants';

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
/** Le casse-tête qu'on est en train d'inventer. Jamais en même temps qu'une partie. */
let atelier: Atelier | null = null;
/** La solution se joue toute seule : le plateau n'écoute plus. */
let demo = false;
/** Le défi en cours : un casse-tête à inventer, ou celui d'un ami à résoudre. */
let defi: PartieDefi<'machine'> | null = null;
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
const rienEnCours = () => !partie && !atelier && !fenetre.open;
const nouveautes = new Nouveautes(stockage, 'machine', nouveauDe('machine'));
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
const envoyer = $<HTMLButtonElement>('#envoyer');
const solution = $<HTMLButtonElement>('#solution');
const cochon = $<HTMLImageElement>('#cochon');

const ROUE =
  '<svg class="roue" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.19 4.94L9.81 2.04L14.19 2.04L14.81 4.94L15 5.02L17.49 3.41L20.59 6.51L18.98 9L19.06 9.19L21.96 9.81L21.96 14.19L19.06 14.81L18.98 15L20.59 17.49L17.49 20.59L15 18.98L14.81 19.06L14.19 21.96L9.81 21.96L9.19 19.06L9 18.98L6.51 20.59L3.41 17.49L5.02 15L4.94 14.81L2.04 14.19L2.04 9.81L4.94 9.19L5.02 9L3.41 6.51L6.51 3.41L9 5.02ZM12 8.6a3.4 3.4 0 1 0 0 6.8a3.4 3.4 0 1 0 0-6.8Z"/></svg>';
$('#retour').innerHTML = icone('retour');
$('#roue').insertAdjacentHTML('afterbegin', ROUE);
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
  partie = atelier = defi = null;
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
window.addEventListener('resize', () => $('#carte').hidden || peindreTours());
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
  poserEcran();
  // Couché, le titre d'un défi tient entre la flèche et le plateau, ou s'efface.
  const place = defi && innerWidth > innerHeight ? (ecran()?.gauche ?? 0) - 92 : null;
  const titre = $('#numero');
  titre.hidden = place !== null && place < 64;
  titre.style.width = place === null ? '' : `${Math.min(place, 150)}px`;
}
function poserEcran(): void {
  if (atelier) {
    const { envoyer: e, mot: m } = atelier.mesurer();
    Object.assign(envoyer.style, { left: `${e.x}px`, top: `${e.y}px` });
    Object.assign(mot.style, { left: `${m.x}px`, top: `${m.y}px`, width: `${m.l}px` });
    toile.dataset.reperes = atelier.reperes;
  }
  if (!partie) return;
  const { bouton: b, indice: i, cochon: c, mot: m, taille, largeurMot } = partie.mesurer();
  for (const b of [indice, solution]) Object.assign(b.style, { left: `${i.x}px`, top: `${i.y}px` });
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
  indice.hidden =
    !partie || partie.lance || defi !== null || niveau <= 2 || n < 1 || dejaAide(niveau);
  solution.hidden = !partie || partie.lance || !defi;
  $('#jeu').classList.toggle('aide', !indice.hidden || !solution.hidden);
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
  const debut = defi ? lesFinis() < 2 : niveau <= 2;
  const aTourner =
    debut && pieces.some((q) => q.outil === 'miroir') && pieces.every((q) => q.sens === '/');
  const aRanger = !defi && niveau === 11 && pret;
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
function montrerJeu(n: number, titre: string): void {
  fete = false;
  niveau = n;
  partie = atelier = null;
  $('#carte').hidden = true;
  $('#jeu').hidden = false;
  $('#jeu').classList.toggle('atelier', defi !== null && !defi.contre);
  $('#jeu').classList.toggle('defi', defi !== null);
  $('#numero').textContent = titre;
  $('#jeu').dataset.monde = mondeDe(n).nom;
  envoyer.hidden = true;
  demo = false;
  montrerIndices();
  dire('');
}
function ouvrirNiveau(n: number): void {
  if (temps.fini(montrerCarte)) return;
  // Qui découvre le jeu n'a pas de nouveautés à rattraper.
  if (!horsCompte && !lesFinis()) nouveautes.noter();
  defi = null;
  montrerJeu(n, String(n));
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
  if (!partie || partie.reussi || demo) return;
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
const ecran = (): Partie | Atelier | null => partie ?? atelier;
toile.addEventListener('pointerdown', (e) => {
  ecran()?.appuyer({ x: e.offsetX, y: e.offsetY }, e.pointerId, e.pointerType !== 'mouse');
  toile.setPointerCapture(e.pointerId);
});
toile.addEventListener('pointermove', (e) =>
  ecran()?.glisser({ x: e.offsetX, y: e.offsetY }, e.pointerId),
);
toile.addEventListener('pointerup', (e) => ecran()?.lacher(e.pointerId));
toile.addEventListener('pointercancel', (e) => ecran()?.lacher(e.pointerId, true));

// --- Aller et revenir ------------------------------------------------------------------------------

$('#retour').addEventListener('click', (e) => {
  if (!ecran()) return;
  e.preventDefault();
  history.back();
});
window.addEventListener('popstate', () => {
  if (fenetre.open) fenetre.close();
  // Ce qui attendait une réponse dans cette fenêtre n'a plus à s'y montrer.
  fenetre.replaceChildren();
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
/** Ce que font les boutons d'une fenêtre de défi, et Échap ou la flèche. */
let boutons: readonly BoutonDefi[] = [];
let quitter: (() => void) | null = null;
/** La partie derrière la fenêtre est finie : la croix mène à la carte. */
let versCarte = false;
function ouvrir(html: string, croix = true): void {
  boutons = [];
  quitter = null;
  versCarte = false;
  fenetre.innerHTML = `${croix ? `<button class="rond" type="button" data-fait="fermer" aria-label="${MOTS.fermer}">${CROIX}</button>` : ''}${html}`;
  montrerVolumes(fenetre, sons.volumes);
  if (!fenetre.open) fenetre.showModal();
}
const AMPOULE =
  '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4C15 4 9 11 9 19c0 6 4 9 6 13h18c2-4 6-7 6-13 0-8-6-15-15-15Z" fill="#ffe45c"/><path d="M17 34h14v5c0 3-3 5-7 5s-7-2-7-5Z" fill="#b9c3cf"/><path d="M16 18c0-4 3-7 7-7" stroke="#fff" fill="none"/></svg>';
function ouvrirMenu(): void {
  const enJeu = ecran()
    ? large('vider', icone('recommencer') + MOTS.vider) +
      large('carte', icone('carte') + MOTS.carte)
    : '';
  ouvrir(
    `<h2>${MOTS.menu}</h2>${reglages()}<div class="boutons">${enJeu}${ecran() || horsCompte ? '' : large('defis', icone('joueurs') + TEXTES_DEFIS.titre)}${large('classement', icone('copains') + MOTS.classement)}<a class="large" href="/" data-partir>${icone('jeux')}${MOTS.jeux}</a></div>`,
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
  const cible = e.target as Element;
  const rang = cible.closest<HTMLElement>('[data-rang]')?.dataset.rang;
  if (rang) return boutons[Number(rang)]?.fait();
  const fait = cible.closest<HTMLElement>('[data-fait]')?.dataset.fait;
  if (!fait) return;
  // D'une fenêtre à l'autre, on ne ferme pas : seul le contenu change.
  if (fait === 'classement') return voirClassement();
  if (fait === 'menu') return ouvrirMenu();
  if (fait === 'fermer' && versCarte) return quitterDefi();
  if (fait === 'defis') return defis.voir(null, ouvrirMenu);
  fenetre.close();
  if (fait === 'vider' && !demo) ecran()?.vider();
  if (fait === 'carte') history.back();
  if (fait === 'suivant') ouvrirNiveau(niveau + 1);
});
fenetre.addEventListener('cancel', (e) => {
  if (!quitter) return;
  e.preventDefault();
  quitter();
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

// --- Défis entre amis : un casse-tête inventé pour l'autre ------------------------------------------

/** Chaque bouton fait lui-même la suite : la fenêtre ne se ferme pas toute seule. */
function ouvrirDefi(
  html: string,
  lesBoutons: readonly BoutonDefi[],
  retour?: () => void,
  croix = false,
): void {
  const fleche =
    croix && retour
      ? `<button class="rond avant" type="button" data-rang="${lesBoutons.length}" aria-label="${MOTS.retour}">${icone('retour')}</button>`
      : '';
  ouvrir(
    `${fleche}${html}<div class="boutons">${lesBoutons
      .map(
        (b, i) =>
          `<button class="large${b.gros ? ' fort' : ''}" type="button" data-rang="${i}">${b.icone ? icone(b.icone) : ''}${b.mot}</button>`,
      )
      .join('')}</div>`,
    croix,
  );
  boutons = retour ? [...lesBoutons, { mot: MOTS.retour, fait: retour }] : lesBoutons;
  quitter = retour ?? null;
  versCarte = croix && ecran() !== null;
  fenetre.querySelector<HTMLElement>('.boutons .fort')?.focus();
}
/** Depuis un défi, on revient à la carte par l'historique, comme avec la flèche. */
function quitterDefi(): void {
  fenetre.close();
  if (ecran()) return history.back();
  montrerCarte();
}
const defis = new Defis('machine', stockage, (...a) => fetch(...a), {
  fenetre,
  ouvrir: ouvrirDefi,
  jouer: lancerDefi,
  // Un casse-tête inventé n'a pas de niveau : ce nombre ne choisit que le décor.
  niveau: () => Math.max(1, compte.finis),
  carte: quitterDefi,
  attendent(n) {
    const p = $('#defis-neufs');
    p.hidden = n === 0;
    p.textContent = String(n);
    p.setAttribute('aria-label', remplir(TEXTES_DEFIS.nouveaux, { n }));
  },
});
function lancerDefi(d: PartieDefi<'machine'>): void {
  if (temps.fini(quitterDefi)) return;
  if (!ecran()) history.pushState({ niveau: d.niveau }, '');
  if (fenetre.open) fenetre.close();
  defi = d;
  if (d.contre) resoudre(d, d.contre.trace);
  else inventer(d);
  placer();
}

/** Ce qu'on a commencé se retrouve plus tard, sur cet appareil. */
const CLE_BROUILLON = `popcorn-machine.atelier.${compte.joueurId ?? ''}`;
const VIDE: CasseTete = Array.from({ length: PLATEAU_MACHINE.hauteur }, () =>
  '.'.repeat(PLATEAU_MACHINE.largeur),
);
function brouillon(): CasseTete {
  try {
    return CasseTeteSchema.parse(JSON.parse(stockage.getItem(CLE_BROUILLON) ?? ''));
  } catch {
    return VIDE;
  }
}
function garder(grille: CasseTete): void {
  try {
    stockage.setItem(CLE_BROUILLON, JSON.stringify(grille));
  } catch {
    // Plus de place sur l'appareil : il ne se garde pas.
  }
}
function inventer({ ami, niveau: n }: PartieDefi<'machine'>): void {
  montrerJeu(n, MOTS.atelier);
  const change = (plein = false): void => {
    garder(ici.grille);
    const manque = defaut(ici.grille);
    envoyer.setAttribute('aria-disabled', String(manque !== null));
    // Des grains éteints se voient déjà sur le plateau.
    dire(plein ? DEFAUTS.trop : manque && manque !== 'eteint' ? DEFAUTS[manque] : '');
  };
  const ici = (atelier = new Atelier(toile, images, sons, brouillon(), mondeDe(n), change));
  envoyer.hidden = false;
  envoyer.innerHTML = `<img src="${adresseAvatar(ami.avatar)}" alt="" />${TEXTES_DEFIS.envoyer}`;
  envoyer.setAttribute('aria-label', deuxPoints(TEXTES_DEFIS.envoyer, ami.pseudo));
  change();
}
auToucher(envoyer, () => {
  if (!atelier || !defi || fenetre.open) return;
  const manque = defaut(atelier.grille);
  if (manque) return dire(DEFAUTS[manque]);
  defis.finir(defi, atelier.grille, async () => garder(VIDE));
});

function resoudre(d: PartieDefi<'machine'>, invente: CasseTete): void {
  montrerJeu(d.niveau, remplir(MOTS.signe, { pseudo: d.ami.pseudo }));
  const { plateau } = demonter(invente);
  const celle = (partie = new Partie(toile, images, sons, plateau, mondeDe(d.niveau), {
    change: rafraichir,
    rate: (c) => {
      humeur('triste');
      dire(CAUSES[c]);
    },
    gagne: () => {
      humeur('joie');
      setTimeout(() => {
        if (partie === celle && celle.lance) defis.finir(d, remonter(invente, celle.pieces));
      }, 1500);
    },
  }));
  rafraichir();
}
/** Il donne sa langue au chat : la réponse part d'abord, puis la solution se joue sous ses yeux. */
function montrerSolution(d: PartieDefi<'machine'>, invente: CasseTete): void {
  defis.finir(d, null, async () => {
    // Il est parti pendant l'attente : le point est compté, on ne le dérange plus.
    if (defi !== d) return new Promise(() => undefined);
    fenetre.close();
    const { plateau, pieces } = demonter(invente);
    await new Promise<void>((fait) => {
      const celle = (partie = new Partie(toile, images, sons, plateau, mondeDe(d.niveau), {
        change: rafraichir,
        rate: () => undefined,
        gagne: () => setTimeout(() => partie === celle && fait(), 2200),
      }));
      placer();
      celle.installer(pieces);
      actionner();
      demo = true;
      bouton.classList.remove('pret');
      dire(MOTS.voila);
    });
  });
}
auToucher(solution, () => {
  const d = defi;
  if (!d?.contre || !partie || partie.lance || fenetre.open) return;
  const { trace } = d.contre;
  ouvrirDefi(
    `<h2>${MOTS.solution}</h2><div class="ampoule">${AMPOULE}</div><p>${remplir(MOTS.solutionTexte, { pseudo: d.ami.pseudo })}</p>`,
    [
      { mot: MOTS.continuer, gros: true, fait: () => fenetre.close() },
      { mot: MOTS.solution, fait: () => montrerSolution(d, trace) },
    ],
  );
});
solution.innerHTML = AMPOULE;
solution.setAttribute('aria-label', MOTS.solution);

/** Depuis une notification ou la page des jeux. */
function suivreAncre(): void {
  if (location.hash !== ANCRES_NOTIFICATIONS.defis || ecran() || horsCompte) return;
  history.replaceState(null, '', location.pathname + location.search);
  defis.voir();
}
window.addEventListener('hashchange', suivreAncre);

/** Sur la carte, une seule fois, à qui a déjà gagné un niveau. */
function direLesNouveautes(): void {
  if (horsCompte || ecran() || fenetre.open || !nouveautes.aMontrer(compte.finis > 0)) return;
  nouveautes.noter();
  ouvrirDefi(
    pageNouveautes(
      TEXTES_NOUVEAUTES.titre,
      NEUF.images.map((n) => ({
        image: `<img src="${adresse(n.image)}" alt="" />`,
        titre: n.titre,
      })),
      NEUF.texte,
    ),
    [{ mot: TEXTES_NOUVEAUTES.essayer, icone: 'jouer', gros: true, fait: () => defis.voir() }],
    undefined,
    true,
  );
}

// --- Son, départ -----------------------------------------------------------------------------------

window.addEventListener('click', () => sons.reveiller(), { capture: true });
new ResizeObserver(placer).observe(toile);

// Un autre appareil est allé plus loin : le chemin se met à jour, jamais pendant un niveau.
compte.change = () => {
  if (ecran() || horsCompte) return;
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
if (!horsCompte) defis.veiller();
suivreAncre();
if (!fenetre.open) annoncerCadeau();
direLesNouveautes();
feter();

let avant = performance.now();
function image(maintenant: number): void {
  const dt = Math.min(0.05, (maintenant - avant) / 1000);
  avant = maintenant;
  ecran()?.image(fenetre.open ? 0 : dt);
  requestAnimationFrame(image);
}
requestAnimationFrame(image);
