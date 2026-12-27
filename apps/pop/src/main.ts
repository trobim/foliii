import { nombre, remplir, t } from '@foliii/langues';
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
import {
  brancherVolumes,
  garderAJour,
  garderHorsLigne,
  Nouveautes,
  pageNouveautes,
  icone,
  type Icone,
} from '@foliii/navigateur';
import { ANCRES_NOTIFICATIONS } from '@foliii/content/notifications';
import { nouveauDe, TEXTES_NOUVEAUTES } from '@foliii/content/jeux';
import { TEXTES_DEFIS } from '@foliii/content/defis';
import { Defis, type PartieDefi } from '@foliii/navigateur/defis';
import { CarnetParties } from '@foliii/navigateur/parties';
import { stockage } from '@foliii/navigateur/stockage';
import { suivreTemps } from '@foliii/navigateur/temps';
import {
  LOTO,
  MISSIONS_NOMS,
  MISSIONS_TEXTES,
  MOTS,
  NEUF,
  NOUVEAUTES,
  unCadeau,
  VICTOIRES,
} from './textes';
import { feterAutocollants } from '@foliii/navigateur/autocollants';
import { mesuresPop } from '@foliii/protocol';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
/** Essais : ?niveau=27 ouvre ce niveau tout de suite, sans rien sauvegarder ; &robot le joue,
 * &repus commence avec tous les ventres pleins : il ne reste que la mission. */
const adresseEssai = new URLSearchParams(location.search);
const essai = Math.trunc(Math.max(0, Number(adresseEssai.get('niveau')))) || null;

/** Essais : ?carte=25 montre la carte comme si on en était là, sans rien changer au compte. */
const carteEssai = Math.trunc(Math.max(0, Number(adresseEssai.get('carte'))));

const sons = new Sons();
const fenetre = $<HTMLDialogElement>('#fenetre');
const ecrans = ['chargement', 'carte', 'jeu', 'loto', 'classement'] as const;
const compte = new Compte(stockage, (...a) => fetch(...a));
const nouveautes = new Nouveautes(stockage, 'pop', nouveauDe('pop'));
const carnet = new CarnetParties(stockage, (...a) => fetch(...a), 'pop');
let niveau: Niveau | null = null;
/** Le jour du puzzle en cours ; null : un niveau de la carte. */
let puzzle: string | null = null;
/** Le défi en cours : le même plateau et les mêmes coups pour les deux, sans aide. */
let defi: PartieDefi<'pop'> | null = null;
/** Un cadeau, des coups en plus ou un goûter ont servi dans cette partie. */
let aidee = false;
/** La partie est finie : fermer une fenêtre ramène à la carte. */
let finie = false;

if (import.meta.env.PROD) garderHorsLigne();
/** Nouvelle version du jeu : jamais pendant un niveau, seulement au chargement ou sur la carte. */
const rienEnCours = () => !fenetre.open && (!$('#chargement').hidden || !$('#carte').hidden);
const version = garderAJour({
  calme: rienEnCours,
  avant: () => compte.synchroniser(),
});
/** Le temps joué, et les limites de ses parents. */
const temps = suivreTemps({
  jeu: 'pop',
  calme: rienEnCours,
  pause: () => niveau && !fenetre.open && pause(niveau),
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

function montrer(ecran: (typeof ecrans)[number]): void {
  for (const e of ecrans) $(`#${e}`).hidden = e !== ecran;
  document.documentElement.dataset.ecran = ecran;
}

const scene = new Scene($<HTMLCanvasElement>('#toile'), images, sons, {
  compteurs({ coups, gel, score, reste, sens, manque }) {
    const p = $('#coups');
    p.classList.toggle('gel', gel > 0);
    p.classList.toggle('peu', gel === 0 && coups <= 5);
    p.innerHTML = `<b>${gel > 0 ? gel : coups}</b> ${gel > 0 ? MOTS.gratuits : coups > 1 ? MOTS.coups : MOTS.coup}`;
    if (niveau?.mission) montrerMission(niveau.mission, reste, sens);
    $('#titre-niveau').classList.toggle('manque', manque);
    // L'ami, après autant d'échanges que moi.
    const trace = defi?.contre?.trace ?? [];
    const joues = Math.min(scene.coups.length, trace.length);
    defis.compter($('#contre'), defi, score, trace[joues - 1] ?? 0);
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

type Bouton = { mot: string; fait: () => void; gros?: boolean; icone?: Icone };
let actions: Bouton[] = [];
/** `echap` : l'action quand on ferme avec Échap ou la croix. */
let echap: () => void = fermer;

/**
 * `croix` : une croix en haut à droite, qui ferme tout ; et, si `quitter` mène à une autre fenêtre,
 * une flèche en haut à gauche pour y revenir (même règle que la ferme).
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
  if (niveau) $('#toile').focus({ preventScroll: true });
}
fenetre.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-i]');
  if (b) actions[Number(b.dataset.i)]?.fait();
  else if ((e.target as Element).closest('[data-ferme]')) (finie ? voirCarte : fermer)();
  else if ((e.target as Element).closest('[data-retour]')) echap();
});
fenetre.addEventListener('cancel', (e) => {
  e.preventDefault();
  echap();
});

const image = (nom: Parameters<typeof adresse>[0], classe = ''): string =>
  `<img src="${adresse(nom)}" alt="" class="${classe}" />`;

// --- Défis entre amis -----------------------------------------------------------------------------

const defis = new Defis('pop', stockage, (...a) => fetch(...a), {
  fenetre,
  ouvrir,
  jouer: lancerDefi,
  // Le dernier niveau gagné : on le connaît, il est à la bonne hauteur.
  niveau: () => Math.max(1, compte.progression.niveau - 1),
  carte: voirCarte,
  attendent(n, aJouer) {
    if (aJouer !== null) preparer(aJouer);
    const p = $('#defis-neufs');
    p.hidden = n === 0;
    p.textContent = String(n);
    p.setAttribute('aria-label', remplir(TEXTES_DEFIS.nouveaux, { n }));
  },
});
let apprise = false;
function lancerDefi(d: PartieDefi<'pop'>): void {
  if (temps.fini(voirCarte)) return;
  const n = prendre(d.niveau);
  puzzle = null;
  defi = d;
  niveau = n;
  const { titre, texte } = defis.but(d);
  entrer(n, remplir(TEXTES_DEFIS.contre, { pseudo: d.ami.pseudo }), 0);
  // Qui n'a encore jamais joué apprend d'abord à jouer, une fois.
  const debut = apprise || compte.progression.niveau > 1 ? [] : (NOUVEAUTES[1] ?? []);
  apprise = true;
  expliquer([...debut, ...consigne(n), { image: 'popcorn', titre, texte }]);
}
/** Depuis une notification ou la page des jeux. */
function suivreAncre(): void {
  if (location.hash !== ANCRES_NOTIFICATIONS.defis || niveau || carteEssai) return;
  history.replaceState(null, '', location.pathname + location.search);
  defis.voir();
}
window.addEventListener('hashchange', suivreAncre);

// --- Écrans ---------------------------------------------------------------------------------------

function voirCarte(): void {
  fermer();
  scene.fermer();
  niveau = null;
  defi = null;
  finie = false;
  montrer('carte');
  carte.montrer(vue());
  compter();
  version.arrivee();
  preparer(vue().niveau);
  // Après ce qui s'ouvre à l'arrivée (« Du nouveau ! », un défi) : une fenêtre à la fois.
  setTimeout(feter);
}
/** L'album d'autocollants : un niveau gagné ou la carte ouverte peut en donner. */
function feter(parDessus = false): void {
  if (essai || carteEssai) return;
  feterAutocollants(
    stockage,
    compte.joueurId,
    'pop',
    mesuresPop(compte.progression, compte.etat?.fleurs ?? 0),
    parDessus,
  );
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
  $('#points').innerHTML = `${image('graine')}<b>${nombre(compte.points)}</b> ${MOTS.points}${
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
  direLesNouveautes();
  feter();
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
     <p>${etat.puzzle ? MOTS.puzzleScore(nombre(etat.puzzle)) : MOTS.puzzleTexte}</p>`,
    [
      { mot: MOTS.jouer, gros: true, fait: () => lancerPuzzle(etat.jour) },
      { mot: MOTS.classement, icone: 'copains', fait: () => voirClassement('puzzle') },
    ],
    fermer,
    true,
  );
}

/** Sur la carte, une seule fois, à qui a déjà gagné un niveau. */
function direLesNouveautes(): void {
  if (carteEssai || fenetre.open || !nouveautes.aMontrer(compte.progression.niveau > 1)) return;
  nouveautes.noter();
  ouvrir(
    pageNouveautes(
      TEXTES_NOUVEAUTES.titre,
      [
        { image: image('popcorn'), titre: NEUF.un },
        { image: image('carotte'), titre: NEUF.deux },
        { image: image('graine'), titre: NEUF.trois },
      ],
      NEUF.texte,
    ),
    [{ mot: TEXTES_NOUVEAUTES.essayer, icone: 'jouer', gros: true, fait: () => defis.voir() }],
    fermer,
    true,
  );
}

function lancer(numero: number): void {
  if (temps.fini(voirCarte)) return;
  defi = null;
  puzzle = null;
  niveau = prendre(numero);
  if (essai && adresseEssai.has('repus'))
    niveau = { ...niveau, convives: niveau.convives.map((c) => ({ ...c, tours: 0 })) };
  // Le suivant se fabrique pendant qu'on joue : pas d'attente après « Suivant ».
  preparer(numero + 1);
  // Qui découvre le jeu n'a pas de nouveautés à rattraper.
  if (!essai && !carteEssai && compte.progression.niveau === 1) nouveautes.noter();
  const cadeau = essai || carteEssai ? [] : prendreCadeau(stockage, compte.joueurId);
  entrer(
    niveau,
    t('Niveau {n}', { n: numero }),
    essai ? 0 : coupsEnPlus(compte.progression, numero),
    cadeau,
  );
  const neuf = numero === compte.progression.niveau || essai;
  expliquer([...unCadeau(cadeau), ...consigne(niveau), ...((neuf && NOUVEAUTES[numero]) || [])]);
}
function lancerPuzzle(jour: string): void {
  if (temps.fini(voirCarte)) return;
  puzzle = jour;
  defi = null;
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
/** Un goûter prolonge la partie : à court de coups deux fois, elle n'est ratée qu'une. */
let rateNote = false;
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
  rateNote = finie = false;
  aidee = enPlus > 0 || cadeau.length > 0;
  $('#jeu').classList.toggle('en-defi', !!defi?.contre);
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
  if (defi) return;
  if (puzzle) {
    record = compte.puzzleDe(puzzle);
    if (partie.fin === 'gagne') compte.noterPuzzle(puzzle, partie.score);
    return;
  }
  record = compte.progression.scores[partie.niveau.numero - 1] ?? 0;
  if (essai) return;
  compte.noter(partie);
  const gagne = partie.fin === 'gagne';
  if (!carteEssai && (gagne || !rateNote)) carnet.noter(partie.niveau.numero, gagne);
  rateNote = !gagne;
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
  aidee = true;
  finie = false;
  scene.reprendre(COUPS_GOUTER);
  fermer();
}

function fini(partie: Partie): void {
  finie = true;
  if (defi) {
    defis.finir(defi, scene.coups);
    return;
  }
  const numero = partie.niveau.numero;
  const rejouer: Bouton = {
    mot: MOTS.rejouer,
    icone: 'recommencer',
    fait: () => relancer(partie.niveau),
  };
  const versCarte: Bouton = { mot: MOTS.carte, icone: 'carte', fait: voirCarte };
  if (partie.fin === 'gagne') {
    const g = grainesGagnees(partie);
    ouvrir(
      `<div class="moisson" role="img" aria-label="${t('{n} sur {total}', { n: g, total: 3 })}">${[
        1, 2, 3,
      ]
        .map((k) => image('graine', k > g ? 'vide' : ''))
        .join('')}</div>
       <h2>${VICTOIRES[numero % VICTOIRES.length]}</h2>
       <p class="score">${nombre(partie.score)}</p>
       <p>${record > 0 && partie.score > record ? MOTS.record : MOTS.points}</p>`,
      puzzle
        ? [
            { mot: MOTS.classement, gros: true, fait: () => voirClassement('puzzle') },
            rejouer,
            versCarte,
          ]
        : [
            { mot: MOTS.suivant, gros: true, fait: () => lancer(numero + 1) },
            {
              mot: TEXTES_DEFIS.defier,
              icone: 'joueurs',
              fait: () =>
                defis.voir({ niveau: numero, resultat: aidee ? null : scene.coups }, () =>
                  fini(partie),
                ),
            },
            rejouer,
            versCarte,
          ],
      voirCarte,
    );
    feter(true);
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
  if (quoi === 'son' && fini) sons.pop(2);
});

/** Pause : ce qu'il faut faire dans ce niveau, puis reprendre, recommencer ou partir. */
function pause(n: Niveau): void {
  if (defi) {
    const but = defis.but(defi);
    ouvrir(
      `<h2>${titreNiveau}</h2>
     <div class="rappel">${image('popcorn')}<p><b>${but.titre}</b>${but.texte}</p></div>
     ${reglages()}`,
      [
        { mot: MOTS.reprendre, icone: 'jouer', gros: true, fait: fermer },
        { mot: TEXTES_DEFIS.arreter, icone: 'carte', fait: voirCarte },
        { mot: MOTS.changer, icone: 'jeux', fait: () => location.assign('/') },
      ],
    );
    return;
  }
  const {
    image: dessin,
    titre,
    texte,
  } = n.mission ? MISSIONS_TEXTES[n.mission] : NOUVEAUTES[1]![0]!;
  ouvrir(
    `<h2>${titreNiveau}</h2>
     <div class="rappel">${image(dessin)}<p><b>${titre}</b>${texte}</p></div>
     ${reglages()}`,
    [
      { mot: MOTS.reprendre, icone: 'jouer', gros: true, fait: fermer },
      { mot: MOTS.rejouer, icone: 'recommencer', fait: () => relancer(n) },
      { mot: MOTS.carte, icone: 'carte', fait: voirCarte },
      { mot: MOTS.changer, icone: 'jeux', fait: () => location.assign('/') },
    ],
  );
}
/** Menu de la carte. La croix le ferme ; une seule sortie du jeu. */
function menu(): void {
  ouvrir(
    `<h2>${MOTS.menu}</h2>${reglages()}`,
    [
      { mot: MOTS.aide, icone: 'aide', fait: () => aide(0) },
      ...(compte.connecte
        ? [
            {
              mot: TEXTES_DEFIS.titre,
              icone: 'joueurs' as const,
              fait: () => defis.voir(null, menu),
            },
            {
              mot: MOTS.classement,
              icone: 'copains' as const,
              fait: () => voirClassement('semaine'),
            },
          ]
        : []),
      { mot: MOTS.changer, icone: 'jeux', fait: () => location.assign('/') },
    ],
    fermer,
    true,
  );
}
/** L'aide : toutes les consignes du jeu, une image à toucher pour chacune. */
const AIDE = [...Object.values(NOUVEAUTES).flat(), ...Object.values(MISSIONS_TEXTES)];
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
fenetre.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-aide]');
  if (b) aide(Number(b.dataset.aide));
});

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
  else if (niveau) pause(niveau);
  else menu();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && niveau && !fenetre.open) pause(niveau);
  // De retour, peut-être le lendemain : on relit la journée.
  if (!document.hidden) void compte.synchroniser();
});
window.addEventListener('online', () => void compte.synchroniser());
void compte.synchroniser();

if (essai) lancer(essai);
else voirCarte();
if (!essai && !carteEssai) defis.veiller();
suivreAncre();
if (!essai) direLesNouveautes();

// Les essais automatiques lisent l'état du plateau au lieu de deviner les images.
if (essai) Object.assign(window, { popcornPop: scene });
