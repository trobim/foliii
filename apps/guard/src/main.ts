import { garderAJour, garderHorsLigne, icone, type Icone } from '@foliii/navigateur';
import { pointsGuard } from '@foliii/protocol';
import { t } from '@foliii/langues';
import { prendreCadeau } from './cadeau';
import { Classement } from './classement';
import { Compte } from './compte';
import { dessinerCarte, recentrer } from './ecrans';
import { adresse, charger, type NomImage } from './images';
import { defiler } from './jeu/defiler';
import { Scene } from './jeu/scene';
import {
  GARDES,
  creerNiveau,
  etoilesDe,
  popcornEnPlus,
  type Defenseur,
  type Niveau,
  type Partie,
} from './regles';
import { stockage } from './stockage';
import { Sons } from './sons';
import {
  GARDES_AIDE,
  MOTS,
  NOMS,
  NOUVEAUTES,
  SURPRISES,
  VICTOIRES,
  type Nouveaute,
} from './textes';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
/** Essais : ?niveau=27 ouvre ce niveau tout de suite, sans rien sauvegarder ; &robot le joue. */
const adresseEssai = new URLSearchParams(location.search);
const essai = Math.trunc(Math.max(0, Number(adresseEssai.get('niveau')))) || null;

const sons = new Sons();
const fenetre = $<HTMLDialogElement>('#fenetre');
const ecrans = ['chargement', 'carte', 'classement', 'jeu'] as const;
const compte = new Compte(stockage, (...a) => fetch(...a));
let niveau: Niveau | null = null;

if (import.meta.env.PROD) garderHorsLigne();
/** Nouvelle version du jeu : jamais pendant un niveau, seulement au chargement ou sur la carte. */
const version = garderAJour({
  calme: () => !fenetre.open && (!$('#chargement').hidden || !$('#carte').hidden),
  avant: () => compte.synchroniser(),
});

/** Une image perdue en route : on propose de réessayer, au lieu de rester bloqué. */
async function chargerOuReessayer(): Promise<Awaited<ReturnType<typeof charger>>> {
  try {
    return await charger();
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
const image = (nom: NomImage, classe = ''): string =>
  `<img src="${adresse(nom)}" alt="" class="${classe}" draggable="false" />`;

function montrer(ecran: (typeof ecrans)[number]): void {
  for (const e of ecrans) $(`#${e}`).hidden = e !== ecran;
}

// --- Le jeu : compteur, cartes, annonces ----------------------------------------------------------

const cartes = $('#cartes');
const jauge = $('#avancee i');
/** Dernier état écrit dans la page : on n'y touche que s'il change. */
let ecrit = '';
/** Le premier niveau montre les gestes, un à la fois. */
let ramasse = false;

function peindreBarre(p: Partie, choix: Defenseur | null): void {
  const etat = `${p.popcorn}|${choix}|${p.niveau.equipe.map((q) => Math.ceil((p.recharge[q] ?? 0) * 8)).join()}`;
  if (etat !== ecrit) {
    ecrit = etat;
    $('#compteur b').textContent = String(p.popcorn);
    for (const c of cartes.querySelectorAll<HTMLElement>('[data-carte]')) {
      const q = c.dataset.carte as Defenseur;
      const reste = (p.recharge[q] ?? 0) / GARDES[q].recharge;
      c.style.setProperty('--reste', String(reste));
      c.classList.toggle('cher', p.popcorn < GARDES[q].prix);
      c.classList.toggle('prete', p.popcorn >= GARDES[q].prix && reste <= 0);
      c.setAttribute('aria-pressed', String(choix === q));
    }
  }
  const total = p.niveau.arrivees.length;
  const part = Math.min(1, (p.prochaine + Math.min(p.battus, total)) / (2 * total));
  const large = `${Math.round(part * 100)}%`;
  if (jauge.style.width !== large) jauge.style.width = large;
  if (p.niveau.numero === 1) guider(p, choix);
}

let dernierGuide = '';
function guider(p: Partie, choix: Defenseur | null): void {
  if (p.ramasses > 0) ramasse = true;
  const a = (q: Defenseur) => p.gardes.some((g) => g.qui === q);
  const pas = p.fin
    ? ''
    : !a('mais')
      ? 'mais'
      : !ramasse
        ? p.grains.length > 0
          ? 'ramasse'
          : ''
        : !a('bebe') && p.popcorn >= GARDES.bebe.prix
          ? 'bebe'
          : '';
  if (pas === 'ramasse') p.grains.forEach((g) => (g.reste = Math.max(g.reste, 4)));
  if (pas !== dernierGuide) {
    dernierGuide = pas;
    const mots = {
      mais: MOTS.poseMais,
      bebe: MOTS.poseBebe,
      ramasse: MOTS.ramasse,
      '': '',
    } as const;
    dire(mots[pas], 0);
  }
  for (const c of cartes.querySelectorAll<HTMLElement>('[data-carte]'))
    c.classList.toggle('montre', c.dataset.carte === pas && choix === null);
}

let effacer = 0;
/** Un seul message à la fois, en haut du jardin. `duree` 0 : il reste. */
function dire(texte: string, duree = 2400): void {
  const a = $('#annonce');
  clearTimeout(effacer);
  a.textContent = texte;
  a.classList.toggle('visible', texte !== '');
  if (duree && texte)
    effacer = window.setTimeout(() => {
      a.classList.remove('visible');
      // La consigne du premier niveau revient, si elle attend toujours.
      dernierGuide = '';
    }, duree);
}

const scene = new Scene($<HTMLCanvasElement>('#toile'), images, sons, {
  marges() {
    const h = $('#jeu').clientHeight;
    const place = (e: Element) => e.getBoundingClientRect();
    const c = place(cartes);
    const enBas = c.top > h / 2;
    return [place($(enBas ? '#compteur' : '#barre')).bottom + 6, enBas ? h - c.top + 6 : 4];
  },
  etat: peindreBarre,
  annonce(quoi) {
    dire(MOTS[quoi]);
  },
  fini,
});
scene.robot = adresseEssai.has('robot');
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const reglerCalme = (): void => void (scene.calme = calme.matches);
reglerCalme();
calme.addEventListener('change', reglerCalme);

cartes.addEventListener('pointerdown', (e) => {
  const c = (e.target as Element).closest<HTMLElement>('[data-carte]');
  if (!c) return;
  sons.reveiller();
  // Le doigt peut continuer jusqu'au jardin : la carte se glisse aussi.
  c.releasePointerCapture?.(e.pointerId);
  scene.prendre(c.dataset.carte as Defenseur, e);
});
// Au clavier, un clic arrive sans doigt.
cartes.addEventListener('click', (e) => {
  const c = (e.target as Element).closest<HTMLElement>('[data-carte]');
  if (c && e.detail === 0) {
    scene.choisir(c.dataset.carte as Defenseur);
    $('#toile').focus();
  }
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

/**
 * `croix` : une croix en haut à droite, qui ferme tout ; et, si `quitter` mène à une autre fenêtre,
 * une flèche en haut à gauche pour y revenir (même règle que la ferme et Popcorn Pop).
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
        `<button type="button" class="${b.gros ? 'gros' : 'petit'}" data-i="${i}"${b.partir ? ' data-partir' : ''}>${b.icone ? icone(b.icone) : ''}${b.mot}</button>`,
    )
    .join('')}</div>`;
  if (!fenetre.open) fenetre.showModal();
  (fenetre.querySelector<HTMLElement>('.gros') ?? fenetre.querySelector('button'))?.focus();
}
function fermer(): void {
  if (fenetre.open) fenetre.close();
  scene.gele = false;
  if (niveau) $('#toile').focus({ preventScroll: true });
}
fenetre.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-i]');
  if (b) actions[Number(b.dataset.i)]?.fait();
  else if ((e.target as Element).closest('[data-ferme]')) fermer();
  else if ((e.target as Element).closest('[data-retour]')) echap();
});
fenetre.addEventListener('cancel', (e) => {
  e.preventDefault();
  // Téléphone debout, la fenêtre est cachée : la fermer relancerait le niveau sans qu'on le voie.
  if (!debout.matches) echap();
});

// --- Écrans ---------------------------------------------------------------------------------------

defiler($('#chemin'));
defiler($('#suite'), 'y');
// L'écran tourne, ou passe en plein écran : le niveau en cours reste en vue.
new ResizeObserver(() => recentrer($('#chemin'))).observe($('#chemin'));

function voirCarte(): void {
  fermer();
  scene.fermer();
  niveau = null;
  montrer('carte');
  peindreCarte();
  version.arrivee();
}
function peindreCarte(): void {
  const { progression } = compte;
  $('#total').innerHTML = `${image('grain')}<b>${pointsGuard(progression)}</b>`;
  dessinerCarte($('#chemin'), progression, lancer);
}
// Un autre appareil est allé plus loin.
compte.change = () => {
  if (!$('#carte').hidden) peindreCarte();
};

const classement = new Classement($('#classement'));
function voirClassement(): void {
  montrer('classement');
  void classement.montrer(() => compte.classement());
}

function lancer(numero: number): void {
  sons.reveiller();
  niveau = creerNiveau(numero);
  ecrit = '';
  dernierGuide = '';
  ramasse = false;
  $('#compteur').innerHTML = `${image('seau')}<b>0</b>`;
  cartes.innerHTML = niveau.equipe
    .map(
      (q) => `<button type="button" class="carte" data-carte="${q}"
        aria-label="${NOMS[q]}, ${GARDES[q].prix} popcorns">${image(q)}<b>${GARDES[q].prix}</b></button>`,
    )
    .join('');
  $('#avancee').classList.toggle(
    'chef',
    niveau.arrivees.some((a) => a.qui === 'boss'),
  );
  montrer('jeu');
  dire('');
  // Le premier niveau montre les gestes : le cadeau attend le suivant.
  const cadeau = essai || numero === 1 ? 0 : prendreCadeau(stockage, compte.joueurId);
  scene.ouvrir(niveau, essai ? 0 : cadeau + popcornEnPlus(compte.progression, numero));
  const surprise = SURPRISES[niveau.surprise];
  expliquer(
    numero === compte.progression.niveau || essai ? [...(NOUVEAUTES[numero] ?? [])] : [],
    () => {
      if (cadeau) dire(MOTS.cadeauDuJour(cadeau));
      else if (numero > 1)
        dire(
          surprise ? t('{a} : {b}', { a: MOTS.niveau(numero), b: surprise }) : MOTS.niveau(numero),
        );
    },
  );
}
function expliquer(reste: Nouveaute[], apres: () => void): void {
  const n = reste.shift();
  if (!n) {
    fermer();
    apres();
    return;
  }
  ouvrir(
    `${image(n.image, 'vedette')}<h2>${n.titre}</h2><p>${n.texte}</p>`,
    [{ mot: MOTS.ok, gros: true, fait: () => expliquer(reste, apres) }],
    () => expliquer(reste, apres),
  );
}

function fini(p: Partie): void {
  const numero = p.niveau.numero;
  if (!essai) compte.noter(p);
  const rejouer: Bouton = {
    mot: MOTS.rejouer,
    icone: 'recommencer',
    fait: () => lancer(numero),
  };
  const versCarte: Bouton = { mot: MOTS.carte, icone: 'carte', fait: voirCarte };
  if (p.fin === 'gagne') {
    const n = etoilesDe(p);
    ouvrir(
      `${image('popcorn-joie', 'vedette')}
       <h2>${VICTOIRES[numero % VICTOIRES.length]}</h2>
       <div class="moisson" role="img" aria-label="${t('{n} sur {total}', { n, total: 3 })}">${[
         1, 2, 3,
       ]
         .map((k) => image('grain', k > n ? 'vide' : ''))
         .join('')}</div>
       <p>${MOTS.bottes(p.bottes.filter((b) => !b.partie).length)}</p>`,
      [{ mot: MOTS.suivant, gros: true, fait: () => lancer(numero + 1) }, rejouer, versCarte],
      voirCarte,
    );
  } else {
    const cadeau = essai ? 0 : popcornEnPlus(compte.progression, numero);
    ouvrir(
      `${image('popcorn-assis', 'vedette')}
       <h2>${MOTS.perdu}</h2>
       <p>${cadeau ? MOTS.cadeau(cadeau) : MOTS.encore}</p>`,
      [{ ...rejouer, gros: true }, versCarte],
      voirCarte,
    );
  }
}

/** Son et musique : deux interrupteurs, qui changent sans refermer la fenêtre. */
const reglages = (): string =>
  `<div class="reglages">${(['son', 'musique'] as const)
    .map(
      (quoi) =>
        `<button type="button" role="switch" class="reglage" data-son="${quoi}" aria-checked="${sons[quoi]}">${icone(quoi)}<span>${MOTS[quoi]}</span><i></i></button>`,
    )
    .join('')}</div>`;

/** Pause : ce qu'il faut faire, puis reprendre, rejouer ou retourner à la carte. */
function pause(n: Niveau): void {
  ouvrir(
    `<h2>${MOTS.niveau(n.numero)}</h2>
     <div class="rappel">${image('botte')}<p><b>${SURPRISES[n.surprise] || MOTS.but}</b>${MOTS.butTexte}</p></div>
     ${reglages()}`,
    [
      { mot: MOTS.reprendre, icone: 'jouer', gros: true, fait: fermer },
      { mot: MOTS.rejouer, icone: 'recommencer', fait: () => lancer(n.numero) },
      { mot: MOTS.carte, icone: 'carte', fait: voirCarte },
    ],
  );
}
/** Menu de la carte. La croix le ferme ; une seule sortie du jeu. */
function menu(): void {
  ouvrir(
    `<h2>${MOTS.menu}</h2>${reglages()}`,
    [
      { mot: MOTS.aide, icone: 'aide', fait: () => aide(0) },
      {
        mot: MOTS.classement,
        icone: 'copains',
        fait: () => {
          fermer();
          voirClassement();
        },
      },
      { mot: MOTS.changer, icone: 'jeux', partir: true, fait: () => location.assign('/') },
    ],
    fermer,
    true,
  );
}
/** L'aide : une image à toucher par garde ou ennemi. Ceux des niveaux à venir restent une surprise. */
function aide(k: number): void {
  const vus = [
    ...GARDES_AIDE,
    ...Object.entries(NOUVEAUTES)
      .filter(([numero]) => Number(numero) <= compte.progression.niveau)
      .flatMap(([, sujets]) => sujets),
  ];
  const { image: dessin, titre, texte } = vus[k]!;
  ouvrir(
    `<div class="aide"><div class="lecon">${image(dessin, 'vedette')}<h2>${titre}</h2><p>${texte}</p></div>
     <div class="sujets">${vus
       .map(
         (a, i) =>
           `<button type="button" data-aide="${i}" aria-label="${a.titre}" aria-pressed="${i === k}">${image(a.image)}</button>`,
       )
       .join('')}</div></div>`,
    [],
    menu,
    true,
  );
  fenetre.querySelector<HTMLElement>(`[data-aide="${k}"]`)?.focus();
}
fenetre.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-son], [data-aide]');
  if (!b) return;
  if (b.dataset.aide) return aide(Number(b.dataset.aide));
  const quoi = b.dataset.son as 'son' | 'musique';
  sons.basculer(quoi);
  sons.reveiller();
  b.setAttribute('aria-checked', String(sons[quoi]));
});

document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-fait]');
  if (!b) return;
  sons.reveiller();
  const { fait } = b.dataset;
  if (fait === 'jouer') lancer(compte.progression.niveau);
  else if (fait === 'classement') voirClassement();
  else if (fait === 'carte') voirCarte();
  else if (fait === 'vite') {
    scene.vitesse = scene.vitesse === 1 ? 2 : 1;
    b.setAttribute('aria-pressed', String(scene.vitesse === 2));
  } else if (!niveau) menu();
  else if (!scene.partie?.fin) pause(niveau);
});
/** Au doigt, un toucher cache les barres du navigateur, comme dans Popcorn Metal. */
function pleinEcran(e: PointerEvent): void {
  if (e.pointerType !== 'touch' || document.fullscreenElement) return;
  // On quitte le jeu : inutile de faire clignoter l'écran.
  if ((e.target as Element).closest('[data-partir]')) return;
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => undefined);
}
// Au clic, pas au lever du doigt : l'écran changerait avant le clic, qui tomberait à côté.
window.addEventListener('click', (e) => pleinEcran(e as PointerEvent), { capture: true });
/** On ne voit plus le jardin : le niveau se met en pause. */
function arreter(): void {
  if (niveau && !fenetre.open && !scene.partie?.fin) pause(niveau);
}
// La même règle que #tourner dans style.css : téléphone debout, le jeu est caché.
const debout = matchMedia('(orientation: portrait) and (max-width: 600px)');
debout.addEventListener('change', () => debout.matches && arreter());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) arreter();
  if (!document.hidden) void compte.synchroniser();
});
window.addEventListener('online', () => void compte.synchroniser());
void compte.synchroniser();

if (essai) lancer(essai);
else voirCarte();

// Les essais automatiques lisent l'état du jardin au lieu de deviner les images.
if (essai) Object.assign(window, { popcornGuard: scene });
