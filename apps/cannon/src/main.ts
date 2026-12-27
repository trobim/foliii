import { cadeauNumero } from '@foliii/content/cadeauJour';
import { nouveauDe, TEXTES_NOUVEAUTES } from '@foliii/content/jeux';
import { ANCRES_NOTIFICATIONS } from '@foliii/content/notifications';
import {
  brancherVolumes,
  garderAJour,
  garderHorsLigne,
  icone,
  Nouveautes,
  pageNouveautes,
  type Icone,
} from '@foliii/navigateur';
import { CarnetParties } from '@foliii/navigateur/parties';
import { t } from '@foliii/langues';
import type { DuelCannon, LigneDuelCannon, NouvellesCannon, PoulsCannon } from '@foliii/protocol';
import { cadeauOuvert } from '@foliii/navigateur/cadeau';
import { Classement } from './classement';
import {
  dessinerAchats,
  dessinerBase,
  dessinerCarte,
  dessinerRayons,
  etoile,
  expliquerRayon,
  piece,
  recentrer,
  type Regard,
} from './ecrans';
import { Compte, versCompte } from './compte';
import { Facteur, ListeDuels, aMonTour, enDirect } from './duels';
import { adresse, charger, type Images } from './images';
import { defiler } from './jeu/defiler';
import { Scene } from './jeu/scene';
import { Pouls, RYTHME } from './pouls';
import {
  BLOC,
  OBUS_DES,
  RENARDS,
  SOL,
  SORTES,
  VERSION_DUEL,
  aDeux,
  acheter,
  creerNiveau,
  etoilesDe,
  habiller,
  largeurBase,
  niveauDuel,
  noter,
  prixStyle,
  type Amelioration,
  type Habillage,
  type Heros,
  type Niveau,
  type Partie,
  type Progression,
  sens,
  type Sorte,
} from './regles';
import { Sons } from './sons';
import { stockage } from '@foliii/navigateur/stockage';
import {
  DUELS,
  IMAGES_NEUF,
  MONDES,
  MOTS,
  NEUF,
  OBUS_DITS,
  RENFORTS_DITS,
  VICTOIRES,
  type Carton,
  type Rayon,
} from './textes';
import { feterAutocollants, okAutocollants } from '@foliii/navigateur/autocollants';
import { mesuresCannon } from '@foliii/protocol';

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
const nouveautes = new Nouveautes(stockage, 'cannon', nouveauDe('cannon'));
let progression: Progression = compte.progression;
if (essai || tout)
  progression = {
    ...progression,
    niveau: Math.max(essai ?? 33, progression.niveau),
    pieces: 20000,
  };
function changer(p: Progression): void {
  progression = p;
  if (!essai && !tout) compte.garder(p);
}

const sons = new Sons();
const fenetre = $<HTMLDialogElement>('#fenetre');
const ecrans = ['chargement', 'carte', 'classement', 'duels', 'salle', 'base', 'jeu'] as const;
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
  if (enLigne) pouls.relancer();
}

// --- Le combat : obus, vent, annonces -------------------------------------------------------------

const boutonsObus = $('#obus');
let ecrit = '';
function peindre(p: Partie, sorte: Sorte): void {
  const force = Math.abs(p.vent) < 1 ? 0 : Math.min(3, 1 + Math.floor(Math.abs(p.vent) / 8));
  const vent = $('#vent');
  // Au camp 1, tout se voit en miroir.
  vent.classList.toggle('gauche', p.vent * sens(scene.moi) < 0);
  vent.querySelectorAll('i').forEach((i, k) => i.classList.toggle('souffle', k < force));
  $('#jeu').classList.toggle('attend', p.tour !== scene.moi);
  eclairer();
  const mes = p.munitions[scene.moi];
  const connus = SORTES.filter((s) => s === 'boulet' || p.niveau.munitions[0][s]);
  const etat = `${sorte}|${connus.map((s) => mes[s] ?? 0).join()}`;
  if (etat === ecrit) return;
  ecrit = etat;
  boutonsObus.hidden = connus.length < 2;
  boutonsObus.innerHTML = connus
    .map((s) => {
      const n = mes[s] ?? 0;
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
/** La lumière est sur celui qui joue, et on dit qui c'est. */
function eclairer(): void {
  const p = scene.partie;
  const qui = (p && niveau && scene.joueur) || '';
  const jeu = $('#jeu');
  if (jeu.dataset.joue !== qui) {
    jeu.dataset.joue = qui;
    placerNoms();
  }
  const lui = $('#a-lui');
  lui.hidden = qui !== 'lui';
  if (!p || qui !== 'lui') return;
  const heros = p.equipes[scene.moi ? 0 : 1][0];
  const mot = !duel
    ? MOTS.renards
    : scene.attend && !scene.direct
      ? DUELS.plusTard(duel.d.pseudo)
      : DUELS.aLui(duel.d.pseudo);
  const image = adresse(duel && heros ? `heros/grand-${heros}-joie` : 'renards/grand-ordre');
  if (lui.dataset.dit === mot + image) return;
  lui.dataset.dit = mot + image;
  lui.lastElementChild!.textContent = mot;
  lui.querySelector('img')!.src = image;
}
let baisser = 0;
/** La banderole qui passe quand c'est à nous ; le premier geste la fait partir. */
function banderole(texte: string): void {
  const b = $('#a-moi');
  clearTimeout(baisser);
  b.classList.toggle('visible', texte !== '');
  const heros = scene.partie?.equipes[scene.moi][0];
  if (!texte || !heros) return;
  b.lastElementChild!.textContent = texte;
  b.querySelector('img')!.src = adresse(`heros/grand-${heros}-joie`);
  baisser = window.setTimeout(() => banderole(''), 1300);
}
$('#toile').addEventListener('pointerdown', () => banderole(''));
let gain = 0;
const scene = new Scene($<HTMLCanvasElement>('#toile'), images, sons, {
  etat: peindre,
  dire(quoi) {
    const p = scene.partie!;
    if (quoi === 'alui') return;
    if (duel && quoi === 'coinces') {
      dire(DUELS.sonCanon, 0);
      return;
    }
    if (quoi === 'atoi') banderole(MOTS.atoi);
    // Le premier niveau montre le geste, puis comment corriger.
    if (quoi === 'atoi' && p.niveau.numero === 1 && p.tirs[0] < 3)
      dire(p.tirs[0] ? MOTS.corrige : MOTS.geste, 0);
    else if (quoi !== 'atoi') dire(MOTS[quoi], 2200);
  },
  tire() {
    dire('');
    banderole('');
  },
  tirDuel(tir) {
    if (!duel) return;
    void facteur.poster(duel.d.id, duel.d.numero, duel.connus++, tir).then(signaler);
  },
  cadre() {
    placerNoms();
    placerObus();
  },
  sonne(p) {
    if (duel) {
      // Le tir de l'ami : je viens de voir la fin.
      if (p.tour !== scene.moi) void compte.duel(duel.d.id, 'vu');
      return;
    }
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
  duel = null;
  salle = null;
  proposee = null;
  resultat = false;
  demande++;
  placerNoms();
  scene.fermer();
  niveau = null;
  fermer();
}
function voirCarte(): void {
  quitterCombat();
  montrer('carte');
  bourse();
  dessinerCarte($('#chemin'), progression, lancer);
  version.arrivee();
  offrir();
  direLesNouveautes();
  feter();
  void compterDuels();
}
/** L'album d'autocollants : un niveau gagné ou la carte ouverte peut en donner. */
function feter(parDessus = false): void {
  if (essai || tout) return;
  feterAutocollants(
    stockage,
    compte.joueurId,
    'cannon',
    mesuresCannon(versCompte(progression)),
    parDessus,
  );
}
/** Les pièces du cadeau du jour, une seule fois ; après le premier niveau, qui apprend à viser. */
let relu = false;
function offrir(): void {
  if (!relu || fenetre.open || $('#carte').hidden || progression.niveau === 1) return;
  const cadeau = cadeauOuvert(stockage, compte.joueurId);
  if (cadeau <= progression.cadeau) return;
  // Une fenêtre à la fois : le cadeau attend que l'autocollant soit rangé.
  const autocollant = okAutocollants()?.closest('dialog');
  if (autocollant) return autocollant.addEventListener('close', offrir, { once: true });
  const n = cadeauNumero(cadeau).cannon.pieces;
  changer({ ...progression, pieces: progression.pieces + n, cadeau });
  bourse();
  sons.piece();
  const apres = (): void => {
    fermer();
    direLesNouveautes();
  };
  ouvrir(
    `<img class="vedette" src="${adresse('heros/grand-popcorn-joie')}" alt="" />
     <h2>${MOTS.cadeau}</h2><p>${MOTS.cadeauTexte}</p><p class="gain">+${n}${piece}</p>`,
    [{ mot: MOTS.ok, gros: true, fait: apres }],
    apres,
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
  regard = null;
  peindreBase();
}
/** Le rayon ouvert de la boutique, et ce qu'on y regarde. */
let rayon: Rayon = 'chateau';
let regard: Regard = null;
function peindreBase(): void {
  bourse();
  // Un habillage pas encore acheté s'essaie d'abord.
  const style =
    regard && 'n' in regard ? { ...progression.style, [regard.habillage]: regard.n } : undefined;
  dessinerBase($<HTMLCanvasElement>('#fort'), images, progression, style);
  dessinerRayons($('#rayons'), rayon);
  dessinerAchats($('#achats'), images, progression, rayon, regard);
  $('#pouvoir').innerHTML = expliquerRayon(progression, rayon, regard);
}
/** Redessine, et rend le clavier au bouton qu'on vient de toucher. */
function repeindre(bouton: string): void {
  peindreBase();
  $(bouton)?.focus({ preventScroll: true });
}
$('#rayons').addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-rayon]');
  if (!b) return;
  rayon = b.dataset.rayon as Rayon;
  regard = null;
  sons.clic();
  repeindre(`[data-rayon="${rayon}"]`);
});
$('#achats').addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('button');
  if (!b) return;
  const { achat, ami, habit } = b.dataset;
  if (achat) acheterOuVoir(achat as Amelioration);
  else if (ami) choisirAmi(ami as Heros);
  else if (habit) essayerHabit(habit as Habillage, Number(b.dataset.n));
});
/** Un premier toucher explique, le suivant achète : personne ne dépense sans savoir. */
function acheterOuVoir(quoi: Amelioration): void {
  const deja = regard !== null && 'quoi' in regard && regard.quoi === quoi;
  regard = { quoi };
  const p = deja ? acheter(progression, quoi) : progression;
  if (p === progression) sons.clic();
  else {
    changer(p);
    sons.repare();
  }
  repeindre(`[data-achat="${quoi}"]`);
}
function choisirAmi(q: Heros): void {
  const { equipe } = progression;
  // Deux places : le nouveau venu prend celle du plus ancien. Il en reste toujours au moins un.
  if (!equipe.includes(q)) changer({ ...progression, equipe: [...equipe, q].slice(-2) });
  else if (equipe.length > 1) changer({ ...progression, equipe: equipe.filter((x) => x !== q) });
  regard = null;
  sons.clic();
  repeindre(`[data-ami="${q}"]`);
}
function essayerHabit(habillage: Habillage, n: number): void {
  const deja = regard !== null && 'n' in regard && regard.habillage === habillage && regard.n === n;
  const prix = prixStyle(progression, habillage, n);
  const p = deja || !prix ? habiller(progression, habillage, n) : progression;
  regard = p === progression ? { habillage, n } : null;
  if (p !== progression) changer(p);
  if (prix && !regard) sons.repare();
  else sons.clic();
  repeindre(`[data-habit="${habillage}"][data-n="${n}"]`);
}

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
  ...nouveauChezLesRenards(numero),
];
/** Les renards se sont renforcés : une chose à la fois. */
function nouveauChezLesRenards(numero: number): Carton[] {
  const quoi = (['or', 'bouclier', 'canon', 'cave'] as const).find(
    (q) => numero >= RENARDS[q] && jamaisVu(`renards-${q}`),
  );
  return quoi ? [RENFORTS_DITS[quoi]] : [];
}
function lancer(numero: number): void {
  // Un ami attend depuis la fin du niveau d'avant : on le dit d'abord.
  if (niveau && proposer(() => lancer(numero))) return;
  // Qui découvre le jeu n'a pas de nouveautés à rattraper.
  if (progression.niveau === 1 && !essai && !tout) nouveautes.noter();
  sons.reveiller();
  niveau = creerNiveau(numero, progression.ameliorations);
  ecrit = '';
  dire('');
  montrer('jeu');
  scene.ouvrir(niveau, progression.equipe, progression.style);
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
  if (duel) {
    void finDuel(p);
    return;
  }
  const { numero } = p.niveau;
  const n = etoilesDe(p);
  dire('');
  // Un ami attend peut-être la fin de ce niveau.
  if (enLigne) pouls.relancer();
  const rejouer: Bouton = { mot: MOTS.rejouer, icone: 'recommencer', fait: () => lancer(numero) };
  const base: Bouton = { mot: MOTS.base, icone: 'copains', fait: voirBase };
  const carte: Bouton = { mot: MOTS.carte, icone: 'carte', fait: voirCarte };
  const gagne = `<p class="gain">+${gain}${piece}</p>`;
  if (n) {
    sons.gagne();
    const reste = p.blocs.filter((b) => b.camp === 0).length / p.depart[0];
    ouvrir(
      `<img class="vedette" src="${adresse(`heros/grand-${p.equipes[0][0] ?? 'popcorn'}-joie`)}" alt="" />
       <h2>${VICTOIRES[numero % VICTOIRES.length]}</h2>
       <div class="etoiles" role="img" aria-label="${t('{n} sur {total}', { n, total: 3 })}">${[1, 2, 3].map((k) => etoile(k <= n)).join('')}</div>
       <p>${MOTS.tient(Math.round(Math.min(1, reste) * 100))}</p>${gagne}`,
      [{ mot: MOTS.suivant, gros: true, fait: () => lancer(numero + 1) }, base, rejouer, carte],
      voirCarte,
    );
    feter(true);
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

// --- Les duels entre amis -------------------------------------------------------------------------

/** Le duel à l'écran : ce qu'en dit le serveur, et le nombre de tirs connus ici. */
let duel: { d: DuelCannon; connus: number } | null = null;
/** L'heure où ce duel s'est ouvert, et la dernière fois que l'ami y était. */
let depuis = 0;
let vuLa = 0;
/** Une seule demande à la fois : un double toucher ne lance pas deux duels. */
let occupe = false;
/** Change dès qu'on part ailleurs : une réponse trop lente n'ouvre plus rien. */
let demande = 0;
const facteur = new Facteur(compte, stockage, (ami, d) => {
  if (duel?.d.id !== ami) return;
  if (d) duel.d = d;
  // Refusé : le duel a bougé ailleurs (un autre appareil, trois jours passés).
  else voirDuels(DUELS.arrete);
});
const listeDuels = new ListeDuels($('#amis'), $('#etat-duels'), (l) =>
  enDirect(l) ? voirSalle(l) : void ouvrirDuel(l),
);
defiler($('#amis'), 'y');

function compterATour(lignes: readonly LigneDuelCannon[] | null): void {
  if (!lignes) return;
  const n = lignes.filter(aMonTour).length;
  const b = $('#a-toi');
  b.hidden = n === 0;
  b.textContent = String(n);
}
async function compterDuels(): Promise<void> {
  if (!compte.joueurId || essai || tout) return;
  // Un tir fait sans Internet part d'où qu'on soit.
  await facteur.envoyer();
  compterATour(await compte.duels());
}
/** `avis` : pourquoi on se retrouve ici. */
function voirDuels(avis = ''): void {
  quitterCombat();
  montrer('duels');
  listeDuels.dire(avis || DUELS.attente);
  void rafraichirDuels(avis);
}
async function rafraichirDuels(avis = ''): Promise<void> {
  const lignes = (await facteur.envoyer()) ? await compte.duels() : null;
  compterATour(lignes);
  if ($('#duels').hidden || occupe) return;
  listeDuels.montrer(lignes);
  if (lignes && avis) listeDuels.dire(avis);
}
window.setInterval(() => {
  if (!$('#duels').hidden && !document.hidden) void rafraichirDuels();
}, 5000);

async function ouvrirDuel(l: Pick<LigneDuelCannon, 'id' | 'etat'>): Promise<void> {
  if (occupe) return;
  occupe = true;
  const ici = ++demande;
  const parti = await facteur.envoyer();
  const d = parti ? await compte.duel(l.id, l.etat === 'libre' ? 'defier' : 'lire') : null;
  occupe = false;
  if (ici !== demande) return;
  if (d && d.duel && d.version === VERSION_DUEL && d.etat !== 'libre') {
    commencerDuel(d);
    return;
  }
  voirDuels(!d ? DUELS.panne : d.version > VERSION_DUEL ? DUELS.version : DUELS.arrete);
}
function commencerDuel(d: DuelCannon): void {
  const vu = (d.fin ?? d.duel)!;
  salle = null;
  duel = { d, connus: vu.tirs.length };
  niveau = niveauDuel(vu.graine);
  ecrit = '';
  montrer('jeu');
  const absents = scene.ouvrirDuel(vu);
  fermer();
  if (absents) dire(DUELS.absence, 0);
  else {
    if (d.etat === 'moi') banderole(vu.tirs.length ? DUELS.rejoue : DUELS.debut);
    dire(d.etat === 'moi' && progression.niveau === 1 ? MOTS.geste : '', 0);
  }
  coupe = false;
  depuis = Date.now();
}
/** « Toi » et l'ami, au-dessus de leur tour. */
function placerNoms(): void {
  const noms = [$('#nom-moi'), $('#nom-lui')];
  const { x, y } = scene.partie ? scene.tours() : { x: [0, 0], y: 0 };
  noms.forEach((e, i) => {
    // Mon tour se lit au-dessus de ma base, contre les renards aussi.
    const joue = !i && scene.joueur === 'moi' && niveau !== null;
    e.hidden = !duel && !joue;
    e.textContent = i ? (duel?.d.pseudo ?? '') : joue ? MOTS.atoi : DUELS.toi;
    e.classList.toggle('joue', joue);
    e.classList.toggle('la', !!i && scene.direct);
    // Sur un petit écran, ma base est tout au bord : la bulle reste entière.
    const demi = e.offsetWidth / 2 + 8;
    e.style.left = `clamp(${demi}px, ${x[i]! * 100}%, calc(100% - ${demi}px))`;
    e.style.top = `${y * 100}%`;
    // Un très grand château touche le ciel : la bulle se range à côté du vent.
    const vent = $('#vent').getBoundingClientRect();
    const haut = joue && e.getBoundingClientRect().top < vent.bottom + 4;
    e.classList.toggle('haut', haut);
    if (!haut) return;
    e.style.left = `${vent.right + 8 + e.offsetWidth / 2}px`;
    e.style.top = `${vent.top + (vent.height + e.offsetHeight) / 2}px`;
  });
}
/** Une cave descend là où se rangent les obus : ils se poussent pour la laisser voir. */
function placerObus(): void {
  const plan = scene.partie?.niveau.bases[0];
  boutonsObus.style.translate = '';
  if (!plan?.cave) return;
  const fond = scene.lieuEcran(largeurBase(plan), SOL + Math.min(2, plan.cave) * BLOC);
  const premier = boutonsObus.firstElementChild?.getBoundingClientRect();
  const dernier = boutonsObus.lastElementChild?.getBoundingClientRect();
  if (!premier || !dernier || premier.top > fond.y) return;
  const place = innerWidth - 6 - dernier.right;
  const pousse = Math.min(place, fond.x + 8 - premier.left);
  if (pousse > 0) boutonsObus.style.translate = `${pousse}px 0`;
}
/** Mon tir est parti, ou attend le retour d'Internet. */
let coupe = false;
function signaler(parti: boolean): void {
  if (!duel || (parti && !coupe)) return;
  coupe = !parti;
  if (!parti) dire(DUELS.reessaie, 0);
  else dire('');
}

// --- En direct : le pouls, les invitations, la salle d'attente, le chrono ---------------------------

const enLigne = compte.joueurId !== null && !essai && !tout;
/** Sans nouvelles de l'ami depuis ce temps-là (réseau coupé), le duel n'est plus en direct. */
const PARTI_MS = 7000;
const TOUR_MS = 20_000;

/** Ce que le jeu dit de moi au serveur. */
function ouSuisJe(): PoulsCannon {
  const rien = { refus, avec: null, visee: null, connu: null };
  // Rien de connu : le serveur dit donc si un duel est en cours.
  if (salle) return { ...rien, ou: 'salle', avec: salle.id, connu: { numero: 0, tirs: 0 } };
  const enCours = niveau !== null && scene.partie?.phase !== 'fini';
  // Devant le score aussi, on est encore ensemble : l'ami voit peut-être le dernier tir voler.
  if (duel) return { ...rien, ...duelVu(duel) };
  return { ...rien, ou: enCours ? 'niveau' : 'menu' };
}
function duelVu(ici: NonNullable<typeof duel>): Omit<PoulsCannon, 'refus'> {
  return {
    ...{ ou: 'duel', avec: ici.d.id, visee: scene.maVisee },
    connu: scene.attend ? { numero: ici.d.numero, tirs: ici.connus } : null,
  };
}
const pouls = new Pouls(
  async (p) => {
    const ici = duel;
    if (ici) {
      const parti = await facteur.envoyer();
      if (duel !== ici) return null;
      if (!parti) {
        signaler(false);
        return null;
      }
    }
    const n = await compte.pouls(p);
    // Rien à envoyer ne prouve pas qu'Internet est revenu : une réponse, si.
    if (n && duel === ici) signaler(true);
    return n;
  },
  ouSuisJe,
  () =>
    RYTHME[
      duel && scene.partie?.phase === 'fini'
        ? 'fin'
        : duel && scene.direct
          ? 'direct'
          : ouSuisJe().ou
    ],
  loin,
  (n, dit) => {
    if (n) {
      // Il n'attend plus (un autre ami passe devant lui : là, on ne sait pas).
      if (!n.invite) refus = null;
      invitation = n.invite && n.invite.id !== refus ? n.invite : null;
      proposer();
    }
    if (dit.ou === 'salle' && salle?.id === dit.avec && n?.lui)
      dansLaSalle(salle, n.lui, n.duel?.etat);
    if (dit.ou !== 'duel' || !duel || duel.d.id !== dit.avec) return;
    if (n?.lui?.la) vuLa = Date.now();
    suivreDirect(n ? n.lui?.la === true : Date.now() - vuLa < PARTI_MS, !n);
    scene.voirViser(n?.lui?.visee ?? null);
    if (n?.duel) nouvelles(duel, n.duel);
  },
);

/** Personne ne regarde le jeu : pour l'ami, c'est comme s'il était fermé. */
function loin(): boolean {
  return document.hidden || debout.matches;
}

/** L'ami arrive devant notre duel, ou s'en va. `panne` : c'est moi qui n'ai plus Internet. */
function suivreDirect(la: boolean, panne: boolean): void {
  if (!duel || la === scene.direct) return;
  scene.direct = la;
  placerNoms();
  if (scene.partie?.phase === 'fini') return;
  if (fenetre.open) figer();
  const { pseudo } = duel.d;
  if (!la && panne) signaler(false);
  else if (!la) dire(DUELS.parti(pseudo), 4000);
  // Venu avec moi de la salle : inutile de le dire.
  else if (Date.now() - depuis > 4000) dire(DUELS.arrivee(pseudo));
}

type Ami = { id: string; pseudo: string };
/** Un ami m'attend dans la salle ; et celui à qui j'ai dit « plus tard », tant qu'il attend. */
let invitation: Ami | null = null;
let refus: string | null = null;
/** L'invitation à l'écran, et où aller si elle s'en va. */
let proposee: { id: string; sinon: () => void } | null = null;
/** Le score du duel est à l'écran. */
let resultat = false;
/** On part déjà pour la salle : rien ne doit s'ouvrir entre-temps. */
let enPartance = false;
/**
 * Montre l'invitation si rien ne l'empêche : jamais pendant un niveau. `suite` : le niveau vient de
 * finir, et voilà ce qui venait après. true : elle est à l'écran.
 */
function proposer(suite?: () => void): boolean {
  if (enPartance) return false;
  if (proposee && proposee.id !== invitation?.id) {
    const { sinon } = proposee;
    proposee = null;
    sinon();
  }
  if (!invitation || proposee) return proposee !== null;
  const { id, pseudo } = invitation;
  // Nous venons de finir un duel ensemble : il demande sa revanche.
  const encore = duel?.d.id === id && resultat;
  const libre = !niveau && !salle && !fenetre.open && $('#chargement').hidden;
  if (!suite && !encore && !libre) return false;
  const sinon = suite ?? (encore ? () => voirDuels() : fermer);
  proposee = { id, sinon };
  const plusTard = (): void => {
    proposee = null;
    invitation = null;
    refus = id;
    pouls.relancer();
    sinon();
  };
  const rejoindre = async (): Promise<void> => {
    proposee = null;
    if (!duel || (await finVue(id))) voirSalle({ id, pseudo }, true);
  };
  sons.gagne();
  ouvrir(
    `<img class="vedette" src="${adresse(`heros/grand-${listeDuels.herosDe(pseudo)}-joie`)}" alt="" /><h2></h2>`,
    [
      { mot: DUELS.rejoindre, gros: true, fait: () => void rejoindre() },
      { mot: DUELS.tard, fait: plusTard },
    ],
    plusTard,
  );
  // Un pseudo est écrit par un joueur : jamais de HTML.
  fenetre.querySelector('h2')!.textContent = DUELS.invite(pseudo);
  return true;
}

/** La fin est vue : sinon elle se remontrerait. false : pas moyen de le dire, ou parti ailleurs. */
async function finVue(id: string): Promise<boolean> {
  const ici = demande;
  enPartance = true;
  const vu = await compte.duel(id, 'vu');
  enPartance = false;
  if (ici !== demande) return false;
  if (!vu) voirDuels(DUELS.panne);
  return vu !== null;
}

/** La salle d'attente. `rejoint` : j'y viens parce qu'on m'a invité. */
type Salle = Ami & {
  rejoint: boolean;
  la: boolean;
  compte: boolean;
  ecrit: string;
};
let salle: Salle | null = null;
function voirSalle({ id, pseudo }: Ami, rejoint = false): void {
  quitterCombat();
  salle = { id, pseudo, rejoint, la: false, compte: false, ecrit: '' };
  montrer('salle');
  $('#compte').textContent = DUELS.contreMoi;
  $('#sans-lui').hidden = false;
  camp('moi', DUELS.toi, aDeux(progression.equipe), DUELS.pret, true);
  const premier = listeDuels.herosDe(pseudo);
  camp('lui', pseudo, aDeux([premier]), DUELS.arrive, false);
}
function camp(qui: 'moi' | 'lui', nom: string, heros: Heros[], etat: string, la: boolean): void {
  const s = $(`#salle-${qui}`);
  s.classList.toggle('la', la);
  s.innerHTML = `<h2></h2><div>${heros
    .map((h) => `<img src="${adresse(`heros/grand-${h}-${la ? 'joie' : 'calme'}`)}" alt="" />`)
    .join('')}</div><p>${etat}</p>`;
  s.querySelector('h2')!.textContent = nom;
}
function dansLaSalle(
  ici: Salle,
  lui: NonNullable<NouvellesCannon['lui']>,
  etatDuel?: LigneDuelCannon['etat'],
): void {
  // Devant le duel en cours, il m'attend. Devant le score d'avant, il n'a pas encore dit oui.
  const enCours = etatDuel === 'moi' || etatDuel === 'lui';
  const la = lui.la && (lui.ou === 'salle' || enCours || ici.rejoint || ici.compte);
  ici.la = la;
  const etat = la
    ? DUELS.pret
    : lui.refuse
      ? DUELS.tard
      : lui.ou === null
        ? DUELS.absent
        : lui.ou === 'niveau'
          ? DUELS.finit
          : lui.ou === 'menu' || lui.la
            ? DUELS.arrive
            : DUELS.duel;
  const equipe = lui.equipe ?? aDeux([listeDuels.herosDe(ici.pseudo)]);
  const ecrit = `${etat}|${equipe.join()}`;
  if (ecrit !== ici.ecrit) camp('lui', ici.pseudo, equipe, etat, la);
  ici.ecrit = ecrit;
  $('#sans-lui').hidden = la;
  if (!la || ici.compte) return;
  ici.compte = true;
  compter(ici, 3);
}
/** Trois, deux, un : qui a invité ouvre le duel et tire le premier, l'autre le rejoint juste après. */
function compter(ici: Salle, n: number): void {
  if (salle !== ici) return;
  if (!ici.la) {
    ici.compte = false;
    $('#compte').textContent = DUELS.contreMoi;
    return;
  }
  $('#compte').textContent = String(Math.max(1, n));
  if (n === 0) {
    void ouvrirDuel({ id: ici.id, etat: 'libre' });
    return;
  }
  sons.clic();
  window.setTimeout(() => compter(ici, n - 1), ici.rejoint ? 1000 : 700);
}
$('#sans-lui').textContent = DUELS.sansLui;
$('#sans-lui').addEventListener('click', () => {
  sons.clic();
  if (salle) void ouvrirDuel({ id: salle.id, etat: 'libre' });
});

/** En direct, vingt secondes pour tirer ; après, le tir part comme il est visé. */
let tourChrono: 'moi' | 'lui' | null = null;
let finTour = 0;
window.setInterval(() => {
  eclairer();
  const c = $('#chrono');
  const qui = duel && scene.direct && !loin() ? scene.viseur : null;
  if (qui !== tourChrono) finTour = Date.now() + TOUR_MS;
  tourChrono = qui;
  c.hidden = !qui;
  const bulle = $('#nom-moi');
  if (bulle.classList.contains('temps') !== (qui === 'moi')) {
    bulle.classList.toggle('temps', qui === 'moi');
    placerNoms();
  }
  if (!qui) return;
  const reste = Math.max(0, finTour - Date.now());
  const n = Math.ceil(reste / 1000);
  const { x, y } = scene.tours();
  // Le mien est dans ma bulle, au bout.
  c.style.left =
    qui === 'moi' ? `${bulle.offsetLeft + bulle.offsetWidth / 2 - 23}px` : `${x[1] * 100}%`;
  c.style.top = qui === 'moi' ? `${bulle.offsetTop}px` : `${y * 100}%`;
  c.style.setProperty('--part', `${(reste / TOUR_MS) * 100}%`);
  c.classList.toggle('lui', qui === 'lui');
  c.classList.toggle('vite', n <= 5);
  if (c.firstElementChild!.textContent !== String(n)) {
    c.firstElementChild!.textContent = String(n);
    c.setAttribute('aria-label', DUELS.secondes(n));
  }
  if (reste || qui === 'lui') return;
  fermer();
  scene.tirerSeul();
}, 200);

function nouvelles(ici: NonNullable<typeof duel>, d: DuelCannon): void {
  // La revanche a pu commencer : la fin de ce duel est alors dans `fin`.
  const vu = d.numero === ici.d.numero ? d.duel : d.fin;
  const neufs = vu?.tirs.slice(ici.connus) ?? [];
  if (!neufs.length && (d.numero !== ici.d.numero || d.etat === 'libre')) {
    voirDuels(DUELS.arrete);
    return;
  }
  ici.d = d;
  if (!neufs.length) return;
  ici.connus += neufs.length;
  scene.recevoir(neufs);
}
async function finDuel(p: Partie): Promise<void> {
  const ici = duel!;
  const gagne = p.gagnant === scene.moi;
  const parti = await facteur.envoyer();
  if (duel !== ici) return;
  dire('');
  const { id, pseudo, moi, lui } = ici.d;
  // Pas encore arrivé au serveur : on compte ici.
  const score = parti ? [moi, lui] : [moi + (gagne ? 1 : 0), lui + (gagne ? 0 : 1)];
  if (gagne) sons.gagne();
  else sons.perdu();
  resultat = true;
  const heros = gagne ? (p.equipes[scene.moi][0] ?? 'popcorn') : listeDuels.herosDe(pseudo);
  ouvrir(
    `<img class="vedette" src="${adresse(`heros/grand-${heros}-joie`)}" alt="" />
     <h2></h2><p class="score-duel" role="img" aria-label="${DUELS.score(score[0]!, score[1]!)}">${score.join(' : ')}</p>`,
    [
      { mot: DUELS.revanche, gros: true, fait: () => void revanche(id, pseudo) },
      { mot: DUELS.duels, icone: 'joueurs', fait: () => voirDuels() },
    ],
    () => voirDuels(),
  );
  // Un pseudo est écrit par un joueur : jamais de HTML.
  fenetre.querySelector('h2')!.textContent = gagne ? DUELS.gagne(pseudo) : DUELS.perdu(pseudo);
}
/** L'ami est encore là : on se retrouve dans la salle. */
async function revanche(id: string, pseudo: string): Promise<void> {
  const ensemble = scene.direct;
  // La fin d'abord bien vue : sinon elle se remontrerait.
  if (!(await finVue(id))) return;
  if (ensemble) voirSalle({ id, pseudo });
  else await ouvrirDuel({ id, etat: 'libre' });
}
/** En direct, l'ami joue en ce moment : derrière la fenêtre, le duel continue. */
function figer(): void {
  scene.gele = debout.matches || !scene.direct;
}
function pauseDuel(pseudo: string): void {
  ouvrir(
    `<h2></h2>
     <div class="rappel"><img src="${adresse('blocs/grand-cloche')}" alt="" /><p><b>${MOTS.but}</b>${DUELS.regle}</p></div>
     ${reglages()}`,
    [
      { mot: MOTS.reprendre, icone: 'jouer', gros: true, fait: fermer },
      { mot: DUELS.duels, icone: 'joueurs', fait: () => voirDuels() },
      versJeux,
    ],
  );
  fenetre.querySelector('h2')!.textContent = DUELS.contre(pseudo);
  figer();
}

/** Sur la carte, une seule fois, à qui a déjà gagné un niveau. */
function direLesNouveautes(): void {
  if (essai || tout || fenetre.open || $('#carte').hidden) return;
  if (!nouveautes.aMontrer(progression.niveau > 1)) return;
  const vu = (): void => {
    nouveautes.noter();
    fermer();
    // Le cadeau du jour attendait derrière.
    offrir();
  };
  const essayer = (): void => {
    nouveautes.noter();
    fermer();
    voirBase();
  };
  ouvrir(
    pageNouveautes(
      TEXTES_NOUVEAUTES.titre,
      IMAGES_NEUF.map((n) => ({
        image: `<img src="${adresse(n.image)}" alt="" />`,
        titre: n.titre,
      })),
      NEUF.texte,
    ),
    [{ mot: TEXTES_NOUVEAUTES.essayer, icone: 'jouer', gros: true, fait: essayer }],
    vu,
    true,
  );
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
  if (duel) {
    pauseDuel(duel.d.pseudo);
    return;
  }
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
  else if (fait === 'duels') {
    // Venu puis reparti : on ne me redemande pas tout de suite.
    if (salle?.rejoint) refus = salle.id;
    voirDuels();
  } else if (!niveau) menu();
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
    if (duel && scene.partie?.phase !== 'fini') figer();
  } else if (debout.matches) arreter();
  if (enLigne && !debout.matches) pouls.relancer();
});
/** Le geste retour du téléphone sort du plein écran : on montre alors par où partir. */
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement || document.hidden || debout.matches) return;
  if (niveau) arreter();
  else if (!fenetre.open && !$('#carte').hidden) menu();
});
document.addEventListener('visibilitychange', () => {
  // En duel, on peut aller voir ailleurs en attendant : rien ne se passe sans nous.
  if (!document.hidden && enLigne) {
    tourChrono = null;
    pouls.relancer();
  }
  if (duel) return;
  if (document.hidden) arreter();
  else if (!essai && !tout) void relire();
});
/** Le compte d'abord : les pièces du cadeau s'ajoutent à ce qu'il a gagné ailleurs. */
async function relire(): Promise<void> {
  if (!(await compte.synchroniser())) return;
  relu = true;
  offrir();
  void compterDuels();
}

if (!essai && !tout) {
  // Un autre appareil est allé plus loin.
  compte.change = () => {
    ({ progression } = compte);
    if (!$('#carte').hidden) {
      bourse();
      dessinerCarte($('#chemin'), progression, lancer);
      direLesNouveautes();
      feter();
    } else if (!$('#base').hidden) peindreBase();
  };
  // Le compte a pu répondre pendant le chargement des images.
  ({ progression } = compte);
  window.addEventListener('online', () => void relire());
  void relire();
}

/** Une notification mène droit aux duels. */
function suivreAncre(): boolean {
  if (location.hash !== ANCRES_NOTIFICATIONS.duels || niveau) return false;
  history.replaceState(null, '', location.pathname + location.search);
  voirDuels();
  return true;
}
window.addEventListener('hashchange', suivreAncre);

if (essai) lancer(essai);
else if (!suivreAncre()) voirCarte();

// Les essais automatiques lisent l'état du combat au lieu de deviner les images.
if (essai || tout) Object.assign(window, { popcornCannon: scene });
