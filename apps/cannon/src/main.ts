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
import type { DuelCannon, LigneDuelCannon } from '@foliii/protocol';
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
import { Facteur, ListeDuels, aMonTour } from './duels';
import { adresse, charger, type Images } from './images';
import { defiler } from './jeu/defiler';
import { Scene } from './jeu/scene';
import {
  OBUS_DES,
  SORTES,
  VERSION_DUEL,
  acheter,
  creerNiveau,
  etoilesDe,
  niveauDuel,
  noter,
  type Amelioration,
  type Heros,
  type Niveau,
  type Partie,
  type Progression,
  sens,
  type Sorte,
} from './regles';
import { Sons } from './sons';
import { stockage } from './stockage';
import {
  DUELS,
  EQUIPE,
  IMAGES_NEUF,
  MONDES,
  MOTS,
  NEUF,
  OBUS_DITS,
  VICTOIRES,
  type Carton,
} from './textes';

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
  progression = { ...progression, niveau: Math.max(essai ?? 33, progression.niveau), pieces: 3000 };
function changer(p: Progression): void {
  progression = p;
  if (!essai && !tout) compte.garder(p);
}

const sons = new Sons();
const fenetre = $<HTMLDialogElement>('#fenetre');
const ecrans = ['chargement', 'carte', 'classement', 'duels', 'base', 'jeu'] as const;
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
  // Au camp 1, tout se voit en miroir.
  vent.classList.toggle('gauche', p.vent * sens(scene.moi) < 0);
  vent.querySelectorAll('i').forEach((i, k) => i.classList.toggle('souffle', k < force));
  $('#jeu').classList.toggle('attend', p.tour !== scene.moi);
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
let gain = 0;
const scene = new Scene($<HTMLCanvasElement>('#toile'), images, sons, {
  etat: peindre,
  dire(quoi) {
    const p = scene.partie!;
    if (quoi === 'alui' || (duel && quoi === 'coinces')) {
      if (duel) dire(quoi === 'alui' ? DUELS.aLui(duel.d.pseudo) : DUELS.sonCanon, 0);
      return;
    }
    // Le premier niveau montre le geste, puis comment corriger.
    if (quoi === 'atoi' && p.niveau.numero === 1 && p.tirs[0] < 3)
      dire(p.tirs[0] ? MOTS.corrige : MOTS.geste, 0);
    else dire(MOTS[quoi], quoi === 'atoi' && !duel ? 900 : 2200);
  },
  tire: () => dire(''),
  tirDuel(tir) {
    if (!duel) return;
    void facteur.poster(duel.d.id, duel.d.numero, duel.connus++, tir).then(signaler);
  },
  cadre: placerNoms,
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
  demande++;
  clearTimeout(veille);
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
  void compterDuels();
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
  // Qui découvre le jeu n'a pas de nouveautés à rattraper.
  if (progression.niveau === 1 && !essai && !tout) nouveautes.noter();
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
  if (duel) {
    void finDuel(p);
    return;
  }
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
      `<img class="vedette" src="${adresse(`heros/grand-${p.equipes[0][0] ?? 'popcorn'}-joie`)}" alt="" />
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

// --- Les duels entre amis -------------------------------------------------------------------------

/** Le duel à l'écran : ce qu'en dit le serveur, et le nombre de tirs connus ici. */
let duel: { d: DuelCannon; connus: number } | null = null;
let veille = 0;
let depuis = 0;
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
const listeDuels = new ListeDuels($('#amis'), $('#etat-duels'), (l) => void ouvrirDuel(l));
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
}, 12_000);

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
  duel = { d, connus: vu.tirs.length };
  niveau = niveauDuel(vu.graine);
  ecrit = '';
  montrer('jeu');
  const absents = scene.ouvrirDuel(vu);
  fermer();
  if (absents) dire(DUELS.absence, 0);
  else if (d.etat === 'lui') dire(DUELS.aLui(d.pseudo), 0);
  else if (progression.niveau === 1) dire(MOTS.geste, 0);
  else dire(vu.tirs.length ? DUELS.rejoue : DUELS.debut, 0);
  coupe = false;
  depuis = Date.now();
  veiller();
}
/** « Toi » et l'ami, au-dessus de leur tour. */
function placerNoms(): void {
  const noms = [$('#nom-moi'), $('#nom-lui')];
  const { x, y } = duel && scene.partie ? scene.tours() : { x: [0, 0], y: 0 };
  noms.forEach((e, i) => {
    e.hidden = !duel;
    e.textContent = i ? (duel?.d.pseudo ?? '') : DUELS.toi;
    e.style.left = `${x[i]! * 100}%`;
    e.style.top = `${y * 100}%`;
  });
}
/** Mon tir est parti, ou attend le retour d'Internet. */
let coupe = false;
function signaler(parti: boolean): void {
  if (!duel || (parti && !coupe)) return;
  coupe = !parti;
  if (!parti) dire(DUELS.reessaie, 0);
  else dire(scene.attend ? DUELS.aLui(duel.d.pseudo) : '', 0);
}
/** Pendant que l'ami joue, on demande des nouvelles : son tir arrive tout seul. */
function veiller(dans = Date.now() - depuis > 180_000 ? 10_000 : 4000): void {
  clearTimeout(veille);
  const ici = duel;
  if (!ici) return;
  veille = window.setTimeout(async () => {
    const p = scene.partie;
    if (!document.hidden && p?.phase !== 'fini') {
      const parti = await facteur.envoyer();
      if (duel !== ici) return;
      signaler(parti);
      if (parti && scene.attend) {
        const d = await compte.duel(ici.d.id);
        if (duel !== ici) return;
        if (d) nouvelles(ici, d);
      }
    }
    if (duel === ici) veiller();
  }, dans);
}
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
  depuis = Date.now();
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
  const heros = gagne ? (p.equipes[scene.moi][0] ?? 'popcorn') : listeDuels.herosDe(pseudo);
  ouvrir(
    `<img class="vedette" src="${adresse(`heros/grand-${heros}-joie`)}" alt="" />
     <h2></h2><p class="score-duel" role="img" aria-label="${DUELS.score(score[0]!, score[1]!)}">${score.join(' : ')}</p>`,
    [
      { mot: DUELS.revanche, gros: true, fait: () => void revanche(id) },
      { mot: DUELS.duels, icone: 'joueurs', fait: () => voirDuels() },
    ],
    () => voirDuels(),
  );
  // Un pseudo est écrit par un joueur : jamais de HTML.
  fenetre.querySelector('h2')!.textContent = gagne ? DUELS.gagne(pseudo) : DUELS.perdu(pseudo);
}
async function revanche(id: string): Promise<void> {
  // La fin d'abord bien vue : sinon elle se remontrerait.
  const ici = demande;
  const vu = await compte.duel(id, 'vu');
  if (ici !== demande) return;
  if (vu) await ouvrirDuel({ id, etat: 'libre' });
  else voirDuels(DUELS.panne);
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
    voirDuels();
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
  else if (fait === 'duels') voirDuels();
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
  // En duel, on peut aller voir ailleurs en attendant : rien ne se passe sans nous.
  if (duel) {
    if (!document.hidden) veiller(0);
  } else if (document.hidden) arreter();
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
