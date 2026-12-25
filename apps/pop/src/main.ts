import '@fontsource-variable/nunito';
import './style.css';
import { prendre, preparer } from './avance';
import { prendreCadeau } from './cadeau';
import { aExpliquer } from './consignes';
import { Compte } from './compte';
import { Carte } from './ecrans/carte';
import { Classement, type Onglet } from './ecrans/classement';
import { htmlGain, Loto } from './ecrans/loto';
import { adresse, charger, paysage } from './images';
import { Scene } from './jeu/scene';
import {
  COUPS_GOUTER,
  coupsEnPlus,
  grainesGagnees,
  numeroPuzzle,
  type Mission,
  type Niveau,
  type Partie,
  type Progression,
  type Sens,
} from './regles';
import { Sons } from './sons';
import { garderAJour, garderHorsLigne } from '@foliii/navigateur';
import { stockage } from './stockage';
import {
  LOTO,
  MISSIONS_NOMS,
  MISSIONS_TEXTES,
  MOTS,
  NOUVEAUTES,
  unCadeau,
  VICTOIRES,
} from './textes';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
/** Essais : ?niveau=27 ouvre ce niveau tout de suite, sans rien sauvegarder ; &robot le joue,
 * &repus commence avec tous les ventres pleins : il ne reste que la mission. */
const adresseEssai = new URLSearchParams(location.search);
const essai = Math.trunc(Math.max(0, Number(adresseEssai.get('niveau')))) || null;

/** Essais : ?carte=25 montre la carte comme si on en était là, sans rien changer au compte. */
const carteEssai = Math.trunc(Math.max(0, Number(adresseEssai.get('carte'))));

const nombre = new Intl.NumberFormat('fr-FR');
const sons = new Sons();
const fenetre = $<HTMLDialogElement>('#fenetre');
const ecrans = ['chargement', 'carte', 'jeu', 'loto', 'classement'] as const;
const compte = new Compte(stockage, (...a) => fetch(...a));
let niveau: Niveau | null = null;
/** Le jour du puzzle en cours ; null : un niveau de la carte. */
let puzzle: string | null = null;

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
  document.fonts.load("900 20px 'Nunito Variable'").catch(() => undefined),
]);

function montrer(ecran: (typeof ecrans)[number]): void {
  for (const e of ecrans) $(`#${e}`).hidden = e !== ecran;
  document.documentElement.dataset.ecran = ecran;
}

const scene = new Scene($<HTMLCanvasElement>('#toile'), images, sons, {
  compteurs({ coups, gel, reste, sens, manque }) {
    const p = $('#coups');
    p.classList.toggle('gel', gel > 0);
    p.classList.toggle('peu', gel === 0 && coups <= 5);
    p.innerHTML = `<b>${gel > 0 ? gel : coups}</b> ${gel > 0 ? MOTS.gratuits : coups > 1 ? MOTS.coups : MOTS.coup}`;
    if (niveau?.mission) montrerMission(niveau.mission, reste, sens);
    $('#titre-niveau').classList.toggle('manque', manque);
  },
  conclu,
  fini,
});
scene.robot = adresseEssai.has('robot');
/** En haut, ce qu'il reste à faire dans la mission du monde. */
function montrerMission(mission: Mission, reste: number, sens: Sens): void {
  const p = $('#titre-niveau');
  // On ne redessine que ce qui change : la flèche tourne au lieu de sauter.
  if (p.dataset.mission !== mission) {
    p.dataset.mission = mission;
    p.innerHTML = `${mission === 'etoiles' ? '<i class="fleche"></i>' : ''}${image(MISSIONS_TEXTES[mission].image)}<b></b>`;
  }
  p.querySelector('.fleche')?.classList.toggle('haut', sens === 'haut');
  p.querySelector('b')!.textContent = reste > 0 ? String(reste) : 'OK';
  p.classList.toggle('fait', reste === 0);
  p.setAttribute('role', 'img');
  p.setAttribute('aria-label', `${MISSIONS_NOMS[mission]} : ${reste}`);
}
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const reglerCalme = (): void => void (scene.calme = calme.matches);
reglerCalme();
calme.addEventListener('change', reglerCalme);

const carte = new Carte($('#chemin'), $('#etages'), lancer);
for (const e of ['#loto', '#classement'])
  $(e).style.backgroundImage = `url("${adresse('jardin')}")`;

// --- Fenêtre : une seule à la fois, le jeu se fige derrière ---------------------------------------

type Bouton = { mot: string; fait: () => void; gros?: boolean };
let actions: Bouton[] = [];
/** `echap` : l'action quand on ferme avec Échap. */
let echap: () => void = fermer;

function ouvrir(html: string, boutons: Bouton[], quitter: () => void = fermer): void {
  actions = boutons;
  echap = quitter;
  scene.gele = true;
  fenetre.innerHTML = `${html}<div class="boutons">${boutons
    .map(
      (b, i) =>
        `<button type="button" class="${b.gros ? 'gros' : 'petit'}" data-i="${i}">${b.mot}</button>`,
    )
    .join('')}</div>`;
  if (!fenetre.open) fenetre.showModal();
  fenetre.querySelector<HTMLButtonElement>('.gros')?.focus();
}
function fermer(): void {
  if (fenetre.open) fenetre.close();
  scene.gele = false;
  if (niveau) $('#toile').focus({ preventScroll: true });
}
fenetre.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-i]');
  if (b) actions[Number(b.dataset.i)]?.fait();
});
fenetre.addEventListener('cancel', (e) => {
  e.preventDefault();
  echap();
});

const image = (nom: Parameters<typeof adresse>[0], classe = ''): string =>
  `<img src="${adresse(nom)}" alt="" class="${classe}" />`;

// --- Écrans ---------------------------------------------------------------------------------------

function voirCarte(): void {
  fermer();
  scene.fermer();
  niveau = null;
  montrer('carte');
  carte.montrer(vue());
  compter();
  version.arrivee();
  preparer(vue().niveau);
}
const vue = (): Progression =>
  carteEssai
    ? {
        ...{ version: 1, niveau: carteEssai, echecs: 0 },
        graines: Array.from({ length: carteEssai - 1 }, (_, i) => 1 + ((i * 2) % 3)),
        scores: Array<number>(carteEssai - 1).fill(0),
      }
    : compte.progression;

/** Les points, les goûters et ce qui attend aujourd'hui. */
function compter(): void {
  const { etat } = compte;
  $('#points').innerHTML =
    `${image('graine')}<b>${nombre.format(compte.points)}</b> ${MOTS.points}${
      etat?.gouters
        ? `<span class="sachet" role="img" aria-label="${MOTS.gouters(etat.gouters)}">${image('gouter')}${etat.gouters}</span>`
        : ''
    }`;
  $('#cadeaux').hidden = !compte.connecte;
  $('[data-fait="loto"]').classList.toggle('neuf', etat?.loto === null);
  $('[data-fait="puzzle"]').classList.toggle('neuf', etat?.puzzle === 0);
}
compte.change = () => {
  if ($('#carte').hidden) return;
  // Un autre appareil a pu aller plus loin.
  if (carte.niveau !== vue().niveau) carte.montrer(vue());
  compter();
};

/** Les cadeaux viennent du serveur : on lui parle d'abord, puis on ouvre. */
let enRoute = false;
async function avecLeServeur(bouton: Element, suite: () => void): Promise<void> {
  if (enRoute) return;
  enRoute = true;
  bouton.classList.add('patiente');
  const joint = await compte.synchroniser();
  bouton.classList.remove('patiente');
  enRoute = false;
  // Le joueur est parti ailleurs pendant l'attente.
  if ($('#carte').hidden || fenetre.open) return;
  if (joint) suite();
  else horsLigne(() => void avecLeServeur(bouton, suite));
}
function horsLigne(encore: () => void, retour: () => void = fermer): void {
  ouvrir(
    `${image('chocolat', 'vedette')}<h2>${MOTS.horsLigne}</h2><p>${MOTS.horsLigneTexte}</p>`,
    [
      {
        mot: MOTS.reessayer,
        gros: true,
        fait: () => {
          if (retour === fermer) fermer();
          encore();
        },
      },
      { mot: MOTS.retour, fait: retour },
    ],
    retour,
  );
}

const loto = new Loto($('#loto'), {
  async ouvrir(encore) {
    if (await compte.ouvrirLoto()) return compte.etat;
    if (!$('#loto').hidden) horsLigne(encore);
    return null;
  },
  pop(etat) {
    if ($('#loto').hidden) return;
    sons.gagne();
    const bouquet = etat.loto?.bouquet;
    if (!bouquet) return;
    setTimeout(() => {
      if ($('#loto').hidden) return;
      ouvrir(
        `${image('cadeau', 'vedette')}<h2>${LOTO.bouquet}</h2><p class="score gain">${htmlGain(bouquet)}</p>`,
        [{ mot: MOTS.ok, gros: true, fait: voirCarte }],
        voirCarte,
      );
    }, 1400);
  },
});
function voirLoto(): void {
  if (!compte.etat) return;
  montrer('loto');
  loto.montrer(compte.etat);
}

const classement = new Classement($('#classement'));
function voirClassement(onglet: Onglet): void {
  fermer();
  scene.fermer();
  niveau = null;
  montrer('classement');
  void classement.montrer(onglet, () => compte.classement());
}

function voirPuzzle(): void {
  const { etat } = compte;
  if (!etat) return;
  preparer(numeroPuzzle(etat.jour));
  ouvrir(
    `${image('calendrier', 'vedette')}<h2>${MOTS.puzzle}</h2>
     <p>${etat.puzzle ? MOTS.puzzleScore(nombre.format(etat.puzzle)) : MOTS.puzzleTexte}</p>`,
    [
      { mot: MOTS.jouer, gros: true, fait: () => lancerPuzzle(etat.jour) },
      { mot: MOTS.classement, fait: () => voirClassement('puzzle') },
      { mot: MOTS.retour, fait: fermer },
    ],
  );
}

function lancer(numero: number): void {
  puzzle = null;
  niveau = prendre(numero);
  if (essai && adresseEssai.has('repus'))
    niveau = { ...niveau, convives: niveau.convives.map((c) => ({ ...c, tours: 0 })) };
  // Le suivant se fabrique pendant qu'on joue : pas d'attente après « Suivant ».
  preparer(numero + 1);
  const cadeau = essai || carteEssai ? [] : prendreCadeau(stockage, compte.joueurId);
  entrer(niveau, `Niveau ${numero}`, essai ? 0 : coupsEnPlus(compte.progression, numero), cadeau);
  const neuf = numero === compte.progression.niveau || essai;
  expliquer([...unCadeau(cadeau), ...consigne(niveau), ...((neuf && NOUVEAUTES[numero]) || [])]);
}
function lancerPuzzle(jour: string): void {
  puzzle = jour;
  const numero = numeroPuzzle(jour);
  niveau = prendre(numero);
  entrer(niveau, MOTS.puzzle, 0);
  // Le puzzle visite tous les mondes, même ceux qu'on n'a pas encore atteints.
  expliquer(consigne(niveau));
}
/** Ce qu'il y a à faire dans ce monde, dit une seule fois ; toujours sur un lien d'essai. */
const consigne = ({ mission }: Niveau) =>
  mission && (essai || aExpliquer(stockage, compte.joueurId, mission))
    ? [MISSIONS_TEXTES[mission]]
    : [];
let titreNiveau = '';
function entrer(
  n: Niveau,
  titre: string,
  enPlus: number,
  cadeau: ReturnType<typeof prendreCadeau> = [],
): void {
  sons.reveiller();
  const p = $('#titre-niveau');
  delete p.dataset.mission;
  p.className = 'pastille';
  p.removeAttribute('role');
  p.removeAttribute('aria-label');
  p.textContent = titre;
  titreNiveau = titre;
  // Derrière le cageot, le monde où l'on joue, un peu flou.
  $('#fond').style.backgroundImage = `url("${paysage(n.monde)}")`;
  montrer('jeu');
  scene.ouvrir(n, enPlus, cadeau);
}
const relancer = (n: Niveau): void => (puzzle ? lancerPuzzle(puzzle) : lancer(n.numero));
function expliquer(
  reste: { image: Parameters<typeof adresse>[0]; titre: string; texte: string }[],
): void {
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

/** Meilleur score du niveau avant cette partie. */
let record = 0;
/** Sauvegarde tout de suite : une pause ou un onglet fermé pendant la fête ne fait rien perdre. */
function conclu(partie: Partie): void {
  if (puzzle) {
    record = compte.puzzleDe(puzzle);
    if (partie.fin === 'gagne') compte.noterPuzzle(puzzle, partie.score);
    return;
  }
  record = compte.progression.scores[partie.niveau.numero - 1] ?? 0;
  if (!essai) compte.noter(partie);
}

/** Plus de coups, mais un goûter en réserve : la partie repart où elle en était. */
async function gouter(partie: Partie): Promise<void> {
  // Rien d'autre à toucher pendant l'attente : le goûter serait mangé pour rien.
  for (const b of fenetre.querySelectorAll('button')) b.disabled = true;
  fenetre.classList.add('patiente');
  echap = () => undefined;
  const issue = await compte.mangerGouter();
  fenetre.classList.remove('patiente');
  if (issue === 'panne') {
    horsLigne(
      () => void gouter(partie),
      () => fini(partie),
    );
    return;
  }
  if (issue === 'refuse') {
    fini(partie);
    return;
  }
  sons.special();
  scene.reprendre(COUPS_GOUTER);
  fermer();
}

function fini(partie: Partie): void {
  const numero = partie.niveau.numero;
  const rejouer: Bouton = { mot: MOTS.rejouer, fait: () => relancer(partie.niveau) };
  const versCarte: Bouton = { mot: MOTS.carte, fait: voirCarte };
  if (partie.fin === 'gagne') {
    const g = grainesGagnees(partie);
    ouvrir(
      `<div class="moisson" role="img" aria-label="${g} sur 3">${[1, 2, 3]
        .map((k) => image('graine', k > g ? 'vide' : ''))
        .join('')}</div>
       <h2>${VICTOIRES[numero % VICTOIRES.length]}</h2>
       <p class="score">${nombre.format(partie.score)}</p>
       <p>${record > 0 && partie.score > record ? MOTS.record : MOTS.points}</p>`,
      puzzle
        ? [
            { mot: MOTS.classement, gros: true, fait: () => voirClassement('puzzle') },
            rejouer,
            versCarte,
          ]
        : [{ mot: MOTS.suivant, gros: true, fait: () => lancer(numero + 1) }, rejouer, versCarte],
      voirCarte,
    );
  } else {
    sons.perdu();
    const presque = partie.convives.every((c) => c.tours === 0);
    const cadeau = coupsEnPlus(compte.progression, numero);
    // Au puzzle, tout le monde a les mêmes chances : pas de goûter.
    const reserve = puzzle || essai ? 0 : (compte.etat?.gouters ?? 0);
    ouvrir(
      `${image(partie.convives.find((c) => c.tours > 0)?.qui ?? 'popcorn', 'vedette')}
       <h2>${presque ? MOTS.presque : MOTS.perdu}</h2>
       <p>${reserve ? MOTS.gouterTexte(COUPS_GOUTER) : cadeau ? MOTS.cadeau(cadeau) : presque ? MOTS.presqueTexte : MOTS.petitCreux}</p>`,
      reserve
        ? [
            { mot: MOTS.gouter(reserve), gros: true, fait: () => void gouter(partie) },
            rejouer,
            versCarte,
          ]
        : [{ ...rejouer, gros: true }, versCarte],
      voirCarte,
    );
  }
}

/** Pause en jeu, et menu sur la carte : mêmes réglages, une seule sortie du jeu. */
function menu(): void {
  const oui = (b: boolean) => (b ? MOTS.oui : MOTS.non);
  const reglage = (quoi: 'son' | 'musique', mot: string): Bouton => ({
    mot: `${mot} : ${oui(sons[quoi])}`,
    fait: () => {
      sons.basculer(quoi);
      sons.reveiller();
      menu();
    },
  });
  const enJeu = niveau !== null;
  ouvrir(`<h2>${enJeu ? titreNiveau : MOTS.menu}</h2>`, [
    { mot: enJeu ? MOTS.reprendre : MOTS.retour, gros: true, fait: fermer },
    reglage('son', MOTS.son),
    reglage('musique', MOTS.musique),
    ...(enJeu
      ? [
          { mot: MOTS.recommencer, fait: () => relancer(niveau!) },
          { mot: MOTS.carte, fait: voirCarte },
        ]
      : [{ mot: MOTS.changer, fait: () => location.assign('/') }]),
  ]);
}

document.addEventListener('click', (e) => {
  const quoi = (e.target as Element).closest<HTMLElement>('[data-fait]');
  if (!quoi) return;
  const { fait } = quoi.dataset;
  sons.reveiller();
  if (fait === 'jouer') lancer(compte.progression.niveau);
  else if (fait === 'loto') void avecLeServeur(quoi, voirLoto);
  else if (fait === 'puzzle') void avecLeServeur(quoi, voirPuzzle);
  else if (fait === 'classement') voirClassement('semaine');
  else if (fait === 'carte') voirCarte();
  else menu();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && niveau && !fenetre.open) menu();
  // De retour, peut-être le lendemain : on relit la journée.
  if (!document.hidden) void compte.synchroniser();
});
window.addEventListener('online', () => void compte.synchroniser());
void compte.synchroniser();

if (essai) lancer(essai);
else voirCarte();

// Les essais automatiques lisent l'état du plateau au lieu de deviner les images.
if (essai) Object.assign(window, { popcornPop: scene });
