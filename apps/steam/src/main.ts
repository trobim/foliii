import { TEXTES_DEFIS } from '@foliii/content/defis';
import { nouveauDe, TEXTES_NOUVEAUTES } from '@foliii/content/jeux';
import { ANCRES_NOTIFICATIONS } from '@foliii/content/notifications';
import { remplir } from '@foliii/langues';
import {
  adresseAvatar,
  Fenetre,
  garderAJour,
  garderHorsLigne,
  Nouveautes,
  pageNouveautes,
} from '@foliii/navigateur';
import { Defis, type PartieDefi } from '@foliii/navigateur/defis';
import { CarnetParties } from '@foliii/navigateur/parties';
import { Carte, preparerCarte } from './carte';
import { prendreCadeau } from './cadeau';
import { Classement } from './classement';
import { Compte } from './compte';
import {
  adresse,
  charger,
  chargerTerrain,
  type NomImage,
  type Paysage,
  type Planche,
} from './images';
import { Scene } from './jeu/scene';
import {
  choisirMachine,
  conclure,
  creerNiveau,
  creerSiege,
  machinesConnues,
  niveauEnCours,
  prendreBonus,
  prix,
  PRIX_MACHINES,
  tenu,
  terrainDe,
  type Machine,
  type Partie,
  type Progression,
} from './regles';
import { Sons } from './sons';
import { stockage } from '@foliii/navigateur/stockage';
import { suivreTemps } from '@foliii/navigateur/temps';
import { BONUS, IMAGES_NEUF, LECONS, MACHINES, MOTS, NEUF } from './textes';
import { feterAutocollants } from '@foliii/navigateur/autocollants';
import { mesuresEtoiles } from '@foliii/protocol';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
/** Essais, sans rien sauvegarder : ?niveau=7 ouvre ce niveau, ?robot le joue tout seul,
 * ?rouages=200 remplit la poche au départ, ?carte=12 montre la carte comme si on en était là. */
const essai = new URLSearchParams(location.search);
const nombreEssai = (nom: string, max = 9999): number =>
  Math.min(max, Math.trunc(Math.max(0, Number(essai.get(nom)) || 0)));
/** Depuis une notification ou la page des jeux. */
const versDefis = (): boolean => location.hash === ANCRES_NOTIFICATIONS.defis;
const niveauEssai = versDefis()
  ? 0
  : nombreEssai('niveau') || Number(essai.has('robot') || essai.has('rouages'));
const carteEssai = nombreEssai('carte');
/** Un lien d'essai ne garde rien, même une fois passé par les défis. */
const sansGarder = ['niveau', 'robot', 'rouages', 'carte'].some((nom) => essai.has(nom));

const compte = new Compte(stockage, (...a) => fetch(...a));
const carnet = new CarnetParties(stockage, (...a) => fetch(...a), 'steam');
const nouveautes = new Nouveautes(stockage, 'steam', nouveauDe('steam'));
const carteDEssai: Progression | null = carteEssai
  ? { version: 1, etoiles: Array.from({ length: carteEssai - 1 }, (_, i) => 3 - (i % 3)) }
  : null;
const progression = (): Progression => carteDEssai ?? compte.progression;
/** Le niveau en cours ; 0 sur la carte. */
let numero = 0;
/** Le défi en cours : la même colonne pour les deux, sans cadeau, et rien ne compte dans la progression. */
let defi: PartieDefi<'steam'> | null = null;

const sons = new Sons();
const fenetre = new Fenetre($<HTMLDialogElement>('#fenetre'), {
  mots: MOTS,
  volumes: sons.volumes,
  figer: (fige) => {
    scene.gele = fige;
    // Fermer la fenêtre renonce au niveau qui se préparait derrière.
    if (!fige) demande++;
    if (!fige && numero) $('#toile').focus({ preventScroll: true });
  },
  regle: (quoi, fini) => {
    sons.reveiller();
    if (quoi === 'son' && fini) sons.rouage(2);
  },
  touche: () => sons.reveiller(),
  // La partie est finie : rien à reprendre derrière la fenêtre.
  tout: () => (numero && scene.partie?.etat !== 'joue' ? voirCarte : fenetre.fermer)(),
  autre: (cible) => {
    const sujet = cible.closest<HTMLElement>('[data-aide]');
    if (sujet) aide(Number(sujet.dataset.aide));
    // À côté du choix des machines : on n'en veut pas.
    else if (cible === fenetre.dialog && cible.className === 'chantier') fenetre.fermer();
  },
});

if (import.meta.env.PROD) garderHorsLigne();
/** Nouvelle version du jeu : jamais pendant un niveau. */
const rienEnCours = () => !fenetre.ouverte && $('#jeu').hidden === true;
const version = garderAJour({
  calme: rienEnCours,
  avant: () => compte.synchroniser(),
});
/** Le temps joué, et les limites de ses parents. */
const temps = suivreTemps({
  jeu: 'steam',
  calme: rienEnCours,
  pause: () => !fenetre.ouverte && scene.partie?.etat === 'joue' && pause(),
});

/** Une image perdue en route : on propose de réessayer, au lieu de rester bloqué. */
async function chargerOuReessayer(): Promise<Planche> {
  const barre = $<HTMLProgressElement>('#avance');
  try {
    return await charger((part) => (barre.value = part));
  } catch {
    const encore = $<HTMLButtonElement>('#encore');
    encore.hidden = false;
    barre.hidden = true;
    await new Promise((fait) => encore.addEventListener('click', fait, { once: true }));
    encore.hidden = true;
    barre.hidden = false;
    return chargerOuReessayer();
  }
}
const [images] = await Promise.all([
  chargerOuReessayer(),
  niveauEssai ? undefined : preparerCarte(niveauEnCours(progression())),
  document.fonts.load("900 20px 'Nunito Variable'", '0123').catch(() => undefined),
]);
const image = (nom: NomImage, classe = ''): string =>
  `<img src="${adresse(nom)}" alt="" class="${classe}" />`;

const poche = $('#poche');
poche.innerHTML = `${image('rouage')}<b></b>`;
const nombre = poche.querySelector('b')!;
poche.addEventListener('animationend', () => poche.classList.remove('gagne'));
let avant = -1;

const scene = new Scene(
  $<HTMLCanvasElement>('#toile'),
  images,
  sons,
  {
    compteur(n) {
      if (n === avant) return;
      if (n > avant) poche.classList.add('gagne');
      avant = n;
      nombre.textContent = String(n);
      poche.setAttribute('aria-label', MOTS.poche(n));
    },
    temps(p) {
      if (defi) compterTemps(defi, tenu(p));
    },
    choisir,
    bonus,
    gagne(p) {
      if (sansGarder || defi) return;
      compte.noter(numero, prix(p));
      carnet.noter(numero, true);
    },
    fini,
  },
  $('#jeu header'),
);
scene.robot = essai.has('robot');
const carte = new Carte($('#chemin'), $('#etages'), (n) => void lancer(n));
const calme = matchMedia('(prefers-reduced-motion: reduce)');
const reglerCalme = (): void => void (scene.calme = calme.matches);
reglerCalme();
calme.addEventListener('change', reglerCalme);

// Échap plusieurs fois de suite : le navigateur ferme de force. Le bonus, lui, attend une réponse.
fenetre.dialog.addEventListener('close', () => {
  const p = scene.partie;
  if (p?.choix && !fenetre.ouverte) bonus(p);
});

// --- Écrans ---------------------------------------------------------------------------------------

function montrer(ecran: 'carte' | 'classement' | 'jeu'): void {
  for (const e of ['chargement', 'carte', 'classement', 'jeu']) $(`#${e}`).hidden = e !== ecran;
}
function voirCarte(): void {
  demande++;
  numero = 0;
  defi = null;
  fenetre.fermer();
  scene.fermer();
  montrer('carte');
  peindreCarte();
  version.arrivee();
  direLesNouveautes();
  // Après un défi à ouvrir tout de suite, qui passe d'abord.
  setTimeout(feter);
}
/** L'album d'autocollants : un niveau gagné ou la carte ouverte peut en donner. */
function feter(parDessus = false): void {
  if (sansGarder || (!parDessus && $('#carte').hidden)) return;
  feterAutocollants(
    stockage,
    compte.joueurId,
    'steam',
    mesuresEtoiles(compte.progression),
    parDessus,
  );
}
/** Sur la carte, une seule fois, à qui a déjà gagné un niveau. */
function direLesNouveautes(): void {
  // La liste des défis va s'ouvrir par-dessus : les nouveautés attendent la prochaine fois.
  if (carteEssai || versDefis() || fenetre.ouverte) return;
  if (!nouveautes.aMontrer(progression().etoiles.length > 0)) return;
  nouveautes.noter();
  fenetre.ouvrir(
    pageNouveautes(
      TEXTES_NOUVEAUTES.titre,
      IMAGES_NEUF.map((n) => ({ image: image(n.image), titre: n.titre })),
      NEUF,
    ),
    [
      {
        mot: TEXTES_NOUVEAUTES.essayer,
        icone: 'jouer',
        gros: true,
        fait: () => defis.voir(null, fenetre.fermer),
      },
    ],
    fenetre.fermer,
    { croix: true },
  );
}
function peindreCarte(): void {
  carte.montrer(progression());
  // Déjà là quand on touchera Jouer.
  void chargerTerrain(terrainDe(niveauEnCours(progression())).nom).catch(() => undefined);
  const total = progression().etoiles.reduce((a, b) => a + b, 0);
  $('#points').innerHTML = `${image('prix')}<b>${total}</b>`;
  $('#points').setAttribute('aria-label', MOTS.gagnes(total));
}
// Un autre appareil est allé plus loin.
compte.change = () => {
  if ($('#carte').hidden) return;
  peindreCarte();
  direLesNouveautes();
  feter();
};

const classement = new Classement($('#classement'));
function voirClassement(): void {
  demande++;
  fenetre.fermer();
  montrer('classement');
  void classement.montrer(() => compte.classement());
}
/** Touche un carré libre : les machines, au bas de l'écran. Trop chères, elles sont pâles. */
function choisir(m: Machine): void {
  const p = scene.partie!;
  fenetre.ouvrir(
    `<h2 class="cache">${MOTS.choisis}</h2>`,
    machinesConnues(p.niveau.numero).map((genre) => {
      const n = PRIX_MACHINES[genre][0]!;
      return {
        mot: `${image(`${genre}-1`)}<span class="cout">${image('rouage')}${n}</span>`,
        nom: MOTS.machine(MACHINES[genre], n),
        cher: n > p.poche,
        fait: () => {
          choisirMachine(m, genre);
          scene.batir(m);
          fenetre.fermer();
        },
      };
    }),
    fenetre.fermer,
    { classe: 'chantier' },
  );
}
/** Deux fois par niveau : un bonus parmi trois. On en prend toujours un. */
function bonus(p: Partie): void {
  sons.bonus();
  fenetre.ouvrir(
    `<h2>${MOTS.choisis}</h2>`,
    p.choix!.map((b) => ({
      mot: `${image(`bonus-${b}`)}<span>${BONUS[b]}</span>`,
      nom: BONUS[b],
      fait: () => {
        prendreBonus(p, b);
        fenetre.fermer();
      },
    })),
    () => undefined,
    { classe: 'bonus' },
  );
}

// --- Défis entre amis -----------------------------------------------------------------------------

const defis = new Defis('steam', stockage, (...a) => fetch(...a), {
  fenetre: fenetre.dialog,
  // Une fenêtre qui a quelque part où revenir a aussi la flèche.
  ouvrir: (html, boutons, quitter, croix = false) =>
    fenetre.ouvrir(html, boutons, quitter, { croix, retour: croix && !!quitter }),
  jouer: (d) => void lancerDefi(d),
  // La route du dernier niveau gagné : on la connaît.
  niveau: () => Math.max(1, progression().etoiles.length),
  carte: voirCarte,
  attendent(n) {
    const p = $('#defis-neufs');
    p.hidden = n === 0;
    p.textContent = String(n);
    p.setAttribute('aria-label', remplir(TEXTES_DEFIS.nouveaux, { n }));
  },
});
let apprise = false;
async function lancerDefi(d: PartieDefi<'steam'>): Promise<void> {
  if (temps.fini(voirCarte)) return;
  const siege = creerSiege(d.niveau);
  sons.reveiller();
  const paysage = await arriver(siege.numero);
  if (!paysage) return;
  numero = siege.numero;
  defi = d;
  avant = -1;
  $('#depasse').hidden = true;
  montrer('jeu');
  scene.ouvrir(siege, paysage);
  compterTemps(d, 0);
  const { titre, texte } = defis.but(d);
  // Qui n'a encore jamais joué apprend d'abord à jouer, une fois.
  const debut = apprise || progression().etoiles.length ? [] : (LECONS[1] ?? []);
  apprise = true;
  expliquer([...debut, { image: 'usine', titre, texte }]);
}
/** Mon temps et le sien ; au moment où je le dépasse, on le dit. */
function compterTemps(d: PartieDefi<'steam'>, moi: number): void {
  const lui = d.contre?.score ?? null;
  defis.compter($('#contre'), d, moi, lui);
  const devant = lui !== null && moi > lui;
  const e = $('#contre');
  // En temps de jeu : une pause ou un bonus par-dessus ne le fait pas rater.
  if (lui !== null && moi > lui + 4) $('#depasse').hidden = true;
  if (devant === e.classList.contains('devant')) return;
  e.classList.toggle('devant', devant);
  if (!devant) return;
  const mot = $('#depasse');
  mot.innerHTML = `<img class="defi-avatar" src="${adresseAvatar(d.ami.avatar)}" alt="" />${remplir(MOTS.depasse, { pseudo: d.ami.pseudo })}`;
  mot.hidden = false;
  sons.bonus();
}
function suivreAncre(): void {
  if (!versDefis() || numero || carteEssai) return;
  history.replaceState(null, '', location.pathname + location.search);
  defis.voir();
}
window.addEventListener('hashchange', suivreAncre);

// --- Un niveau ------------------------------------------------------------------------------------

/** Le dernier niveau demandé : un paysage qui arrive trop tard ne l'ouvre plus. */
let demande = 0;
/** Le paysage de ce niveau ; null si on a demandé autre chose entre-temps, ou s'il ne vient pas. */
async function arriver(n: number): Promise<Paysage | null> {
  const celle = ++demande;
  sons.reveiller();
  const jouer = $('[data-fait="jouer"]');
  jouer.setAttribute('aria-busy', 'true');
  const paysage = await chargerTerrain(terrainDe(n).nom).catch(() => null);
  jouer.removeAttribute('aria-busy');
  if (celle !== demande) return null;
  if (!paysage) {
    voirCarte();
    fenetre.ouvrir(`${image('cle', 'vedette')}<h2>${MOTS.absent}</h2><p>${MOTS.absentTexte}</p>`, [
      { mot: MOTS.ok, gros: true, fait: fenetre.fermer },
    ]);
  }
  return paysage;
}
async function lancer(n: number): Promise<void> {
  if (temps.fini(voirCarte)) return;
  const paysage = await arriver(n);
  if (!paysage) return;
  numero = n;
  defi = null;
  $('#contre').hidden = $('#depasse').hidden = true;
  avant = -1;
  montrer('jeu');
  // Le premier niveau apprend à ramasser : le cadeau attend le suivant.
  // Pour un nouveau joueur, rien n'est nouveau : il découvre tout en jouant.
  if (!sansGarder && !progression().etoiles.length) nouveautes.noter();
  const cadeau = sansGarder || n === 1 ? 0 : prendreCadeau(stockage, compte.joueurId);
  scene.ouvrir(creerNiveau(n), paysage, nombreEssai('rouages', 999) + cadeau);
  // On n'explique qu'au premier passage ; toujours sur un lien d'essai.
  const neuf = niveauEssai || n > progression().etoiles.length;
  expliquer([
    ...(cadeau
      ? [{ image: 'rouage', titre: MOTS.cadeau, texte: MOTS.cadeauTexte(cadeau) } as const]
      : []),
    ...(neuf && !scene.robot ? (LECONS[n] ?? []) : []),
  ]);
}
function expliquer(reste: (typeof LECONS)[number][number][]): void {
  const l = reste.shift();
  if (!l) {
    fenetre.fermer();
    return;
  }
  const suite = (): void => expliquer(reste);
  fenetre.ouvrir(
    `${image(l.image, 'vedette')}<h2>${l.titre}</h2><p>${l.texte}</p>`,
    [{ mot: MOTS.ok, gros: true, fait: suite }],
    suite,
  );
}

function fini(p: Partie): void {
  if (defi) {
    sons.perdu();
    $('#depasse').hidden = true;
    defis.finir(defi, conclure(scene.releve, p));
    return;
  }
  const n = prix(p);
  if (!n) {
    if (!sansGarder) carnet.noter(numero, false);
    sons.perdu();
    fenetre.ouvrir(
      `${image('citrouille', 'vedette')}<h2>${MOTS.miam}</h2><p>${MOTS.miamTexte}</p>`,
      [
        { mot: MOTS.rejouer, icone: 'recommencer', gros: true, fait: () => void lancer(numero) },
        { mot: MOTS.carte, icone: 'carte', fait: voirCarte },
      ],
      voirCarte,
    );
    return;
  }
  sons.gagne();
  fenetre.ouvrir(
    `<div class="moisson" role="img" aria-label="${MOTS.sur(n, 3)}">${[1, 2, 3]
      .map((k) => image(k > n ? 'prix-vide' : 'prix'))
      .join('')}</div>${image('fete', 'fete')}<h2>${MOTS.bravo}</h2>`,
    [
      { mot: MOTS.ok, gros: true, fait: voirCarte },
      {
        mot: TEXTES_DEFIS.defier,
        icone: 'joueurs',
        fait: () => {
          voirCarte();
          defis.voir();
        },
      },
    ],
    voirCarte,
  );
  feter(true);
}

function pause(): void {
  if (defi) {
    const { titre, texte } = defis.but(defi);
    fenetre.ouvrir(
      `<h2>${remplir(TEXTES_DEFIS.contre, { pseudo: defi.ami.pseudo })}</h2>${fenetre.rappel({ image: image('usine'), but: titre, texte })}${fenetre.reglages()}`,
      [
        fenetre.reprendre,
        { mot: TEXTES_DEFIS.arreter, icone: 'carte', fait: voirCarte },
        fenetre.changer,
      ],
    );
    return;
  }
  fenetre.pause({
    titre: MOTS.niveau(numero),
    image: image('usine'),
    but: MOTS.but,
    texte: MOTS.butTexte,
    rejouer: () => void lancer(numero),
    carte: voirCarte,
  });
}
/** Menu de la carte. La croix le ferme ; une seule sortie du jeu. */
function menu(): void {
  demande++;
  fenetre.menu([
    { mot: TEXTES_DEFIS.titre, icone: 'joueurs', fait: () => defis.voir(null, menu) },
    { mot: MOTS.classement, icone: 'copains', fait: voirClassement },
    { mot: MOTS.aide, icone: 'aide', fait: () => aide(0) },
  ]);
}
/** L'aide : toutes les consignes du jeu, une image à toucher pour chacune. */
const AIDE = Object.values(LECONS).flat();
function aide(k: number): void {
  const { image: dessin, titre, texte } = AIDE[k]!;
  fenetre.ouvrir(
    `<div class="aide"><div class="lecon">${image(dessin, 'vedette')}<h2>${titre}</h2><p>${texte}</p></div>
     <div class="sujets">${AIDE.map(
       (a, i) =>
         `<button type="button" data-aide="${i}" aria-label="${a.titre}" aria-pressed="${i === k}">${image(a.image)}</button>`,
     ).join('')}</div></div>`,
    [],
    menu,
    { retour: true },
  );
  fenetre.dialog.querySelector<HTMLElement>(`[data-aide="${k}"]`)?.focus();
}

document.addEventListener('click', (e) => {
  const fait = (e.target as Element).closest<HTMLElement>('[data-fait]')?.dataset.fait;
  if (!fait) return;
  sons.reveiller();
  if (fait === 'jouer') void lancer(niveauEnCours(progression()));
  else if (fait === 'classement') voirClassement();
  else if (fait === 'carte') voirCarte();
  else if (fait === 'pause') pause();
  else menu();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !fenetre.ouverte && scene.partie?.etat === 'joue') pause();
  if (!document.hidden) void compte.synchroniser();
});
window.addEventListener('online', () => void compte.synchroniser());
void compte.synchroniser();

if (niveauEssai) void lancer(niveauEssai);
else voirCarte();
if (!niveauEssai && !carteEssai) defis.veiller();
suivreAncre();

// Les essais automatiques lisent l'état de la partie au lieu de deviner les images.
if (location.search) Object.assign(window, { popcornSteam: scene });
