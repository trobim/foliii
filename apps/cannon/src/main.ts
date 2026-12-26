import { cadeauNumero } from '@foliii/content/cadeauJour';
import {
  brancherVolumes,
  garderAJour,
  garderHorsLigne,
  icone,
  type Icone,
} from '@foliii/navigateur';
import { CarnetParties } from '@foliii/navigateur/parties';
import { t } from '@foliii/langues';
import { cadeauOuvert } from './cadeau';
import { Classement } from './classement';
import {
  dessinerAchats,
  dessinerBase,
  dessinerCarte,
  dessinerEquipe,
  etoile,
  piece,
  recentrer,
} from './ecrans';
import { Compte } from './compte';
import { adresse, charger, type Images } from './images';
import { defiler } from './jeu/defiler';
import { Scene } from './jeu/scene';
import {
  OBUS_DES,
  SORTES,
  acheter,
  creerNiveau,
  etoilesDe,
  noter,
  type Amelioration,
  type Heros,
  type Niveau,
  type Partie,
  type Progression,
  type Sorte,
} from './regles';
import { Sons } from './sons';
import { stockage } from './stockage';
import { EQUIPE, MONDES, MOTS, OBUS_DITS, VICTOIRES, type Carton } from './textes';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
/**
 * Essais, sans rien sauvegarder : ?niveau=9 ouvre ce niveau, &robot le joue tout seul,
 * ?tout ouvre deux tours du monde avec de quoi tout acheter.
 */
const adresseEssai = new URLSearchParams(location.search);
const essai = Math.trunc(Math.max(0, Number(adresseEssai.get('niveau')))) || null;
const tout = adresseEssai.has('tout');
const compte = new Compte(stockage, (...a) => fetch(...a));
const carnet = new CarnetParties(stockage, (...a) => fetch(...a), 'cannon');
let progression: Progression = compte.progression;
if (essai || tout)
  progression = { ...progression, niveau: Math.max(essai ?? 33, progression.niveau), pieces: 3000 };
function changer(p: Progression): void {
  progression = p;
  if (!essai && !tout) compte.garder(p);
}

const sons = new Sons();
const fenetre = $<HTMLDialogElement>('#fenetre');
const ecrans = ['chargement', 'carte', 'classement', 'base', 'jeu'] as const;
let niveau: Niveau | null = null;

if (import.meta.env.PROD) garderHorsLigne();
/** Nouvelle version du jeu : jamais pendant un combat, seulement au chargement ou sur la carte. */
const version = garderAJour({
  calme: () => !fenetre.open && (!$('#chargement').hidden || !$('#carte').hidden),
  avant: () => compte.synchroniser(),
});

/** Une image perdue en route : on propose de réessayer, au lieu de rester bloqué. */
async function chargerOuReessayer(): Promise<Images> {
  const barre = $('#progres i');
  try {
    return await charger((part) => (barre.style.width = `${Math.round(part * 100)}%`));
  } catch {
    const encore = $<HTMLButtonElement>('#encore');
    encore.hidden = false;
    await new Promise((fait) => encore.addEventListener('click', fait, { once: true }));
    encore.hidden = true;
    return chargerOuReessayer();
  }
}
const [images] = await Promise.all([
  chargerOuReessayer(),
  document.fonts.load("900 20px 'Nunito Variable'", 'Aşğ').catch(() => undefined),
]);

function montrer(ecran: (typeof ecrans)[number]): void {
  for (const e of ecrans) $(`#${e}`).hidden = e !== ecran;
}

// --- Le combat : obus, vent, annonces -------------------------------------------------------------

const boutonsObus = $('#obus');
let ecrit = '';
function peindre(p: Partie, sorte: Sorte): void {
  const force = Math.abs(p.vent) < 1 ? 0 : Math.min(3, 1 + Math.floor(Math.abs(p.vent) / 8));
  const vent = $('#vent');
  vent.classList.toggle('gauche', p.vent < 0);
  vent.querySelectorAll('i').forEach((i, k) => i.classList.toggle('souffle', k < force));
  $('#jeu').classList.toggle('attend', p.tour === 1);
  const connus = SORTES.filter((s) => s === 'boulet' || p.niveau.munitions[0][s]);
  const etat = `${sorte}|${connus.map((s) => p.munitions[0][s] ?? 0).join()}`;
  if (etat === ecrit) return;
  ecrit = etat;
  boutonsObus.hidden = connus.length < 2;
  boutonsObus.innerHTML = connus
    .map((s) => {
      const n = p.munitions[0][s] ?? 0;
      return `<button type="button" data-obus="${s}" aria-pressed="${s === sorte}" aria-label="${OBUS_DITS[s].titre}" ${s !== 'boulet' && !n ? 'disabled' : ''}><img src="${adresse(`obus/${s}`)}" alt="" /><b>${s === 'boulet' ? '∞' : n}</b></button>`;
    })
    .join('');
}
let effacer = 0;
/** Un seul message à la fois. `duree` 0 : il reste. */
function dire(texte: string, duree = 1500): void {
  const a = $('#annonce');
  clearTimeout(effacer);
  if (texte) a.textContent = texte;
  a.classList.toggle('visible', texte !== '');
  if (duree && texte)
    effacer = window.setTimeout(() => {
      a.classList.remove('visible');
    }, duree);
}
let gain = 0;
const scene = new Scene($<HTMLCanvasElement>('#toile'), images, sons, {
  etat: peindre,
  dire(quoi) {
    const p = scene.partie!;
    // Le premier niveau montre le geste, puis comment corriger.
    if (quoi === 'atoi' && p.niveau.numero === 1 && p.tirs[0] < 3)
      dire(p.tirs[0] ? MOTS.corrige : MOTS.geste, 0);
    else dire(MOTS[quoi], quoi === 'atoi' ? 900 : 2200);
  },
  tire: () => dire(''),
  sonne(p) {
    const { numero } = p.niveau;
    // Tout de suite : qui s'en va pendant la fête garde sa victoire.
    const [apres, pieces] = noter(progression, numero, etoilesDe(p));
    gain = pieces;
    changer(apres);
    if (!essai && !tout) carnet.noter(numero, p.gagnant === 0);
  },
  fini,
});
scene.robot = adresseEssai.has('robot');
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const reglerCalme = (): void => void (scene.calme = calme.matches);
reglerCalme();
calme.addEventListener('change', reglerCalme);

boutonsObus.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-obus]');
  if (!b) return;
  scene.choisir(b.dataset.obus as Sorte);
  $('#toile').focus({ preventScroll: true });
});
document.addEventListener('keydown', (e) => {
  const s = SORTES[Number(e.key) - 1];
  if (niveau && !fenetre.open && s) scene.choisir(s);
});

// --- Fenêtre : une seule à la fois, le jeu se fige derrière ---------------------------------------

type Bouton = {
  mot: string;
  fait: () => void;
  gros?: boolean;
  icone?: Icone;
  /** Quitte le jeu. */
  partir?: boolean;
};
let actions: Bouton[] = [];
/** L'action quand on ferme avec Échap. */
let echap: () => void = fermer;

/** `croix` : une croix en haut à droite, qui ferme (même règle que tous les jeux). */
function ouvrir(
  html: string,
  boutons: Bouton[],
  quitter: () => void = fermer,
  croix = false,
): void {
  actions = boutons;
  echap = quitter;
  scene.gele = true;
  fenetre.innerHTML = `${croix ? `<button type="button" class="rond fermer" data-ferme aria-label="${MOTS.fermer}"><span class="croix"></span></button>` : ''}${html}<div class="boutons">${boutons
    .map(
      (b, i) =>
        `<button type="button" class="${b.gros ? 'gros' : 'petit'}" data-i="${i}"${b.partir ? ' data-partir' : ''}>${b.icone ? icone(b.icone) : ''}${b.mot}</button>`,
    )
    .join('')}</div>`;
  if (!fenetre.open) poser();
  (fenetre.querySelector<HTMLElement>('.gros') ?? fenetre.querySelector('button'))?.focus();
}
/** Debout, la fenêtre cachée ne bloque pas la page : « Changer de jeu » doit répondre. */
function poser(): void {
  if (debout.matches) fenetre.show();
  else fenetre.showModal();
}
function fermer(): void {
  if (fenetre.open) fenetre.close();
  scene.gele = false;
  if (niveau) $('#toile').focus({ preventScroll: true });
}
fenetre.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-i]');
  if (b) {
    sons.clic();
    actions[Number(b.dataset.i)]?.fait();
  } else if ((e.target as Element).closest('[data-ferme]')) echap();
});
fenetre.addEventListener('cancel', (e) => {
  e.preventDefault();
  if (!debout.matches) echap();
});
// Deux Échap de suite : le navigateur ferme sans demander. Le combat ne reste pas figé.
fenetre.addEventListener('close', () => {
  if (!fenetre.open && scene.gele) echap();
});

// --- La carte et la base --------------------------------------------------------------------------

defiler($('#chemin'));
defiler($('#suite'), 'y');
// L'écran tourne, ou passe en plein écran : le niveau en cours reste en vue.
new ResizeObserver(() => recentrer($('#chemin'))).observe($('#chemin'));
const bourse = (): void => {
  for (const b of document.querySelectorAll('.bourse'))
    b.innerHTML = `${piece}<b>${progression.pieces}</b>`;
};

function quitterCombat(): void {
  fermer();
  scene.fermer();
  niveau = null;
}
function voirCarte(): void {
  quitterCombat();
  montrer('carte');
  bourse();
  dessinerCarte($('#chemin'), progression, lancer);
  version.arrivee();
  offrir();
}
/** Les pièces du cadeau du jour, une seule fois ; après le premier niveau, qui apprend à viser. */
let relu = false;
function offrir(): void {
  if (!relu || fenetre.open || $('#carte').hidden || progression.niveau === 1) return;
  const cadeau = cadeauOuvert(stockage, compte.joueurId);
  if (cadeau <= progression.cadeau) return;
  const n = cadeauNumero(cadeau).cannon.pieces;
  changer({ ...progression, pieces: progression.pieces + n, cadeau });
  bourse();
  sons.piece();
  ouvrir(
    `<img class="vedette" src="${adresse('heros/grand-popcorn-joie')}" alt="" />
     <h2>${MOTS.cadeau}</h2><p>${MOTS.cadeauTexte}</p><p class="gain">+${n}${piece}</p>`,
    [{ mot: MOTS.ok, gros: true, fait: fermer }],
  );
}
const classement = new Classement($('#classement'));
function voirClassement(): void {
  montrer('classement');
  void classement.montrer(() => compte.classement());
}
function voirBase(): void {
  quitterCombat();
  montrer('base');
  $('#fond-base').setAttribute('src', adresse(`mondes/${creerNiveau(progression.niveau).monde}`));
  decrire(progression.equipe[0]);
  peindreBase();
}
function peindreBase(): void {
  bourse();
  dessinerBase($<HTMLCanvasElement>('#fort'), images, progression);
  dessinerAchats($('#achats'), progression);
  dessinerEquipe($('#equipe'), progression.equipe);
}
function decrire(q: Heros | undefined): void {
  $('#pouvoir').innerHTML = q ? `<b>${EQUIPE[q].titre}</b> ${EQUIPE[q].texte}` : '';
}
$('#achats').addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-achat]');
  if (!b) return;
  const quoi = b.dataset.achat as Amelioration;
  const p = acheter(progression, quoi);
  if (p === progression) return;
  changer(p);
  sons.repare();
  peindreBase();
  $(`[data-achat="${quoi}"]`).focus({ preventScroll: true });
});
$('#equipe').addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-ami]');
  if (!b) return;
  const q = b.dataset.ami as Heros;
  const { equipe } = progression;
  // Deux places : le nouveau venu prend celle du plus ancien. Il en reste toujours au moins un.
  if (!equipe.includes(q)) changer({ ...progression, equipe: [...equipe, q].slice(-2) });
  else if (equipe.length > 1) changer({ ...progression, equipe: equipe.filter((x) => x !== q) });
  sons.clic();
  decrire(q);
  peindreBase();
  $(`[data-ami="${q}"]`).focus({ preventScroll: true });
});

// --- Un niveau ------------------------------------------------------------------------------------

const cleVues = 'popcorn-cannon.vues';
function jamaisVu(quoi: string): boolean {
  if (essai) return true;
  const vues = (stockage.getItem(cleVues) ?? '').split(',');
  if (vues.includes(quoi)) return false;
  try {
    stockage.setItem(cleVues, [...vues.filter(Boolean), quoi].join());
  } catch {
    // Plus de place sur l'appareil : on réexpliquera.
  }
  return true;
}
/** Ce qu'il y a de neuf à ce niveau : son monde, un obus. */
const aPresenter = ({ numero, monde }: Niveau): Carton[] => [
  ...(jamaisVu(monde) ? [MONDES[monde]] : []),
  ...SORTES.filter((s) => s !== 'boulet' && OBUS_DES[s] === numero)
    .filter(jamaisVu)
    .map((s) => OBUS_DITS[s]),
];
function lancer(numero: number): void {
  sons.reveiller();
  niveau = creerNiveau(numero, progression.ameliorations);
  ecrit = '';
  dire('');
  montrer('jeu');
  scene.ouvrir(niveau, progression.equipe, progression.ameliorations.canon);
  expliquer(scene.robot ? [] : aPresenter(niveau), () => {
    if (numero === 1) dire(MOTS.geste, 0);
    else dire(MOTS.niveau(numero));
  });
}
function expliquer(reste: Carton[], apres: () => void): void {
  const n = reste.shift();
  if (!n) {
    fermer();
    apres();
    return;
  }
  ouvrir(
    `<img class="vedette" src="${adresse(n.image)}" alt="" /><h2>${n.titre}</h2><p>${n.texte}</p>`,
    [{ mot: MOTS.ok, gros: true, fait: () => expliquer(reste, apres) }],
    () => expliquer(reste, apres),
  );
}
function fini(p: Partie): void {
  const { numero } = p.niveau;
  const n = etoilesDe(p);
  dire('');
  const rejouer: Bouton = { mot: MOTS.rejouer, icone: 'recommencer', fait: () => lancer(numero) };
  const base: Bouton = { mot: MOTS.base, icone: 'copains', fait: voirBase };
  const carte: Bouton = { mot: MOTS.carte, icone: 'carte', fait: voirCarte };
  const gagne = `<p class="gain">+${gain}${piece}</p>`;
  if (n) {
    sons.gagne();
    const reste = p.blocs.filter((b) => b.camp === 0).length / p.depart[0];
    ouvrir(
      `<img class="vedette" src="${adresse(`heros/grand-${p.equipe[0] ?? 'popcorn'}-joie`)}" alt="" />
       <h2>${VICTOIRES[numero % VICTOIRES.length]}</h2>
       <div class="etoiles" role="img" aria-label="${t('{n} sur {total}', { n, total: 3 })}">${[1, 2, 3].map((k) => etoile(k <= n)).join('')}</div>
       <p>${MOTS.tient(Math.round(Math.min(1, reste) * 100))}</p>${gagne}`,
      [{ mot: MOTS.suivant, gros: true, fait: () => lancer(numero + 1) }, base, rejouer, carte],
      voirCarte,
    );
  } else {
    sons.perdu();
    ouvrir(
      `<img class="vedette" src="${adresse('renards/grand-rit')}" alt="" />
       <h2>${MOTS.perdu}</h2><p>${MOTS.revanche}</p>${gagne}`,
      [{ ...rejouer, gros: true }, base, carte],
      voirCarte,
    );
  }
}

/** Son et musique : un curseur et un interrupteur chacun, sans refermer la fenêtre. */
const reglages = (): string =>
  `<div class="reglages">${(['son', 'musique'] as const)
    .map(
      (quoi) =>
        `<div class="reglage">${icone(quoi)}<span>${MOTS[quoi]}</span><input type="range" min="0" max="100" step="10" data-volume="${quoi}" aria-label="${MOTS[quoi]}" value="${sons.volumes[quoi].niveau}" aria-valuetext="${sons.volumes[quoi].niveau} %" /><button type="button" role="switch" data-son="${quoi}" aria-label="${MOTS[quoi]}" aria-checked="${sons.volumes[quoi].allume}"><i></i></button></div>`,
    )
    .join('')}</div>`;
const versJeux: Bouton = {
  mot: MOTS.changer,
  icone: 'jeux',
  partir: true,
  fait: () => location.assign('/'),
};
/** Pause : ce qu'il faut faire, puis reprendre, rejouer ou retourner à la carte. */
function pause(n: Niveau): void {
  ouvrir(
    `<h2>${MOTS.niveau(n.numero)}</h2>
     <div class="rappel"><img src="${adresse('blocs/grand-cloche')}" alt="" /><p><b>${MOTS.but}</b>${MOTS.butTexte}</p></div>
     ${reglages()}`,
    [
      { mot: MOTS.reprendre, icone: 'jouer', gros: true, fait: fermer },
      { mot: MOTS.rejouer, icone: 'recommencer', fait: () => lancer(n.numero) },
      { mot: MOTS.carte, icone: 'carte', fait: voirCarte },
      versJeux,
    ],
  );
}
/** Menu de la carte. La croix le ferme ; une seule sortie du jeu. */
function menu(): void {
  ouvrir(
    `<h2>${MOTS.menu}</h2>${reglages()}`,
    [
      {
        mot: MOTS.classement,
        icone: 'copains',
        fait: () => {
          fermer();
          voirClassement();
        },
      },
      versJeux,
    ],
    fermer,
    true,
  );
}
brancherVolumes(fenetre, sons.volumes, (quoi, lache) => {
  sons.reveiller();
  // Un petit bruit pour entendre la force choisie.
  if (quoi === 'son' && lache) sons.tir();
});

document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-fait]');
  if (!b) return;
  sons.reveiller();
  sons.clic();
  const { fait } = b.dataset;
  if (fait === 'jouer') lancer(progression.niveau);
  else if (fait === 'carte') voirCarte();
  else if (fait === 'base') voirBase();
  else if (fait === 'classement') voirClassement();
  else if (!niveau) menu();
  else if (scene.partie?.phase !== 'fini') pause(niveau);
});
/** Au doigt, un toucher cache les barres du navigateur, comme dans Popcorn Metal. */
function pleinEcran(e: PointerEvent): void {
  if (e.pointerType !== 'touch' || document.fullscreenElement || debout.matches) return;
  if ((e.target as Element).closest('[data-partir]')) return;
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => undefined);
}
// Au clic, pas au lever du doigt : l'écran changerait avant le clic, qui tomberait à côté.
window.addEventListener('click', (e) => pleinEcran(e as PointerEvent), { capture: true });
/** On ne voit plus le combat : il se met en pause. */
function arreter(): void {
  if (niveau && !fenetre.open && scene.partie?.phase !== 'fini') pause(niveau);
}
// La même règle que #tourner dans style.css : téléphone debout, le jeu est caché.
const debout = matchMedia('(orientation: portrait) and (max-width: 600px)');
/** À la première ouverture debout, on demande seulement de tourner ; « Changer de jeu » vient après. */
function entrer(): void {
  if (!debout.matches) $('#tourner a').hidden = false;
}
entrer();
debout.addEventListener('change', () => {
  entrer();
  if (fenetre.open) {
    fenetre.close();
    poser();
  } else if (debout.matches) arreter();
});
/** Le geste retour du téléphone sort du plein écran : on montre alors par où partir. */
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement || document.hidden || debout.matches) return;
  if (niveau) arreter();
  else if (!fenetre.open && !$('#carte').hidden) menu();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) arreter();
  else if (!essai && !tout) void relire();
});
/** Le compte d'abord : les pièces du cadeau s'ajoutent à ce qu'il a gagné ailleurs. */
async function relire(): Promise<void> {
  if (!(await compte.synchroniser())) return;
  relu = true;
  offrir();
}

if (!essai && !tout) {
  // Un autre appareil est allé plus loin.
  compte.change = () => {
    ({ progression } = compte);
    if (!$('#carte').hidden) {
      bourse();
      dessinerCarte($('#chemin'), progression, lancer);
    } else if (!$('#base').hidden) peindreBase();
  };
  // Le compte a pu répondre pendant le chargement des images.
  ({ progression } = compte);
  window.addEventListener('online', () => void relire());
  void relire();
}

if (essai) lancer(essai);
else voirCarte();

// Les essais automatiques lisent l'état du combat au lieu de deviner les images.
if (essai || tout) Object.assign(window, { popcornCannon: scene });
