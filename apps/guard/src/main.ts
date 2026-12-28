import { TEXTES_DEFIS } from '@foliii/content/defis';
import { ANCRES_NOTIFICATIONS } from '@foliii/content/notifications';
import { nouveauDe, TEXTES_NOUVEAUTES } from '@foliii/content/jeux';
import {
  adresseAvatar,
  type Bouton,
  Fenetre,
  garderAJour,
  garderHorsLigne,
  Nouveautes,
  pageNouveautes,
} from '@foliii/navigateur';
import { Defis, type PartieDefi } from '@foliii/navigateur/defis';
import { CarnetParties } from '@foliii/navigateur/parties';
import { totalEtoiles } from '@foliii/protocol';
import { remplir, t } from '@foliii/langues';
import { BarreAttaque, garderDefense, lireDefense, oublierDefense, type Defense } from './attaque';
import { prendreCadeau } from './cadeau';
import { Classement } from './classement';
import { Compte } from './compte';
import { dessinerCarte, recentrer } from './ecrans';
import { adresse, charger, terrain, type NomImage } from './images';
import { defiler } from './jeu/defiler';
import { Scene } from './jeu/scene';
import {
  GARDES,
  aPopcorn,
  creerNiveau,
  foinGarde,
  niveauDefi,
  pointsRestants,
  mondeDe,
  etoilesDe,
  popcornEnPlus,
  estRenfort,
  renfortsDe,
  type Attaquant,
  type Defenseur,
  type Niveau,
  type Partie,
  type Pose,
} from './regles';
import { stockage } from '@foliii/navigateur/stockage';
import { suivreTemps } from '@foliii/navigateur/temps';
import { Sons } from './sons';
import {
  ATTAQUES,
  EPREUVES,
  IMAGES_NEUF,
  MOTS,
  NEUF,
  NOMS,
  NOUVEAUTES,
  RENFORTS,
  SURPRISES,
  TERRAINS,
  VICTOIRES,
  type Nouveaute,
} from './textes';
import { feterAutocollants } from '@foliii/navigateur/autocollants';
import { mesuresEtoiles } from '@foliii/protocol';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector<T>(s)!;
/** Essais : ?niveau=27 ouvre ce niveau tout de suite, sans rien sauvegarder ; &robot le joue. */
const adresseEssai = new URLSearchParams(location.search);
/** Une notification mène droit aux défis. */
const versDefis = (): boolean => location.hash === ANCRES_NOTIFICATIONS.defis;
const essai = Math.trunc(Math.max(0, Number(adresseEssai.get('niveau')))) || null;

const sons = new Sons();
// La même règle que #tourner dans style.css : téléphone debout, le jeu est caché.
const debout = matchMedia('(orientation: portrait) and (max-width: 600px)');
const fenetre = new Fenetre($<HTMLDialogElement>('#fenetre'), {
  mots: MOTS,
  volumes: sons.volumes,
  figer: (fige) => {
    scene.gele = fige;
    if (!fige && niveau) $('#toile').focus({ preventScroll: true });
  },
  regle: (quoi, fini) => {
    sons.reveiller();
    // Un petit bruit pour entendre la force choisie.
    if (quoi === 'son' && fini) sons.grain();
  },
  // Un défi s'est fini ici : derrière, la partie ne bouge plus.
  tout: () => (defi ? voirCarte : fenetre.fermer)(),
  debout,
});
const ecrans = ['chargement', 'carte', 'classement', 'jeu'] as const;
const compte = new Compte(stockage, (...a) => fetch(...a));
const carnet = new CarnetParties(stockage, (...a) => fetch(...a), 'guard');
const nouveautes = new Nouveautes(stockage, 'guard', nouveauDe('guard'));
let niveau: Niveau | null = null;
/** Le défi en cours, et ma défense quand il me reste à attaquer. */
let defi: PartieDefi<'guard'> | null = null;
let defense: Defense | null = null;

if (import.meta.env.PROD) garderHorsLigne();
/** Nouvelle version du jeu : jamais pendant un niveau, seulement au chargement ou sur la carte. */
const rienEnCours = () => !fenetre.ouverte && (!$('#chargement').hidden || !$('#carte').hidden);
const version = garderAJour({
  calme: rienEnCours,
  avant: () => compte.synchroniser(),
});
/** Le temps joué, et les limites de ses parents. */
const temps = suivreTemps({ jeu: 'guard', calme: rienEnCours, pause: () => arreter() });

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

/** Les wagons du train, ou les boules du bowling : chacun garde son bouton et glisse à sa place. */
function peindreFile(p: Partie, choisi: number | null): void {
  const train = p.niveau.genre === 'train';
  const etat = `${p.wagons.map((w) => w.id).join()}|${choisi}`;
  if (etat === ecrit) return;
  ecrit = etat;
  const vieux = new Map(
    [...cartes.querySelectorAll<HTMLElement>('[data-wagon]')].map((b) => [b.dataset.wagon, b]),
  );
  const place = (i: number): string =>
    train
      ? `translateX(calc(var(--carte) * ${1.12 * i}))`
      : `translateX(calc((var(--carte) + 6px) * ${i}))`;
  p.wagons.forEach((w, i) => {
    let b = vieux.get(String(w.id));
    vieux.delete(String(w.id));
    if (!b) {
      b = document.createElement('button');
      Object.assign(b, { type: 'button', className: 'wagon' });
      b.dataset.wagon = String(w.id);
      b.setAttribute('aria-label', NOMS[w.qui]);
      b.innerHTML = `${image(w.qui, 'passager')}${train ? image('wagon', 'caisse') : ''}`;
      // Il arrive par la droite.
      b.style.transform = place(i + 3);
      cartes.append(b);
      void b.offsetWidth;
    }
    b.style.transform = place(train ? i + 1 : i);
    b.classList.toggle('premier', i === 0);
    b.setAttribute('aria-pressed', String(w.id === choisi));
  });
  for (const b of vieux.values()) b.remove();
}

function peindreBarre(p: Partie, choix: Defenseur | null, wagon: number | null): void {
  if (p.niveau.genre === 'train' || p.niveau.genre === 'quilles') peindreFile(p, wagon);

  const etat = `${p.popcorn}|${choix}|${p.niveau.equipe.map((q) => Math.ceil((p.recharge[q] ?? 0) * 8)).join()}`;
  if (aPopcorn(p.niveau) && etat !== ecrit) {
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
  if (p.niveau.numero === 1 && !defi) guider(p, choix);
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

const barreAttaque = new BarreAttaque(
  $('#compteur'),
  cartes,
  $<HTMLButtonElement>('[data-fait=envoyer]'),
  image,
);
const scene = new Scene($<HTMLCanvasElement>('#toile'), images, sons, {
  marges() {
    const h = $('#jeu').clientHeight;
    const place = (e: Element) => e.getBoundingClientRect();
    const c = place(cartes);
    const enBas = c.top > h / 2;
    return [place($(enBas ? '#compteur' : '#barre')).bottom + 6, enBas ? h - c.top + 6 : 4];
  },
  etat(p, choix, wagon) {
    if (scene.attaque) {
      const vide = scene.attaque.length === 0;
      barreAttaque.peindre(pointsRestants(scene.attaque), scene.attaquant, vide);
      // La question ne cache pas ceux qu'on pose.
      if (!vide) $('#annonce').classList.remove('visible');
    } else peindreBarre(p, choix, wagon);
    if (defi?.contre?.trace.retour)
      defis.compter($('#contre'), defi, foinGarde(p), defi.contre.score);
  },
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

const CARTES = '[data-carte], [data-wagon], [data-attaquant]';
cartes.addEventListener('pointerdown', (e) => {
  const c = (e.target as Element).closest<HTMLElement>(CARTES);
  if (!c) return;
  sons.reveiller();
  // Le doigt peut continuer jusqu'au jardin : la carte se glisse aussi.
  c.releasePointerCapture?.(e.pointerId);
  if (c.dataset.attaquant) scene.choisirAttaquant(c.dataset.attaquant as Attaquant, e);
  else if (c.dataset.wagon) scene.prendreWagon(Number(c.dataset.wagon), e);
  else scene.prendre(c.dataset.carte as Defenseur, e);
});
// Au clavier, un clic arrive sans doigt.
cartes.addEventListener('click', (e) => {
  const c = (e.target as Element).closest<HTMLElement>(CARTES);
  if (c && e.detail === 0) {
    if (c.dataset.attaquant) scene.choisirAttaquant(c.dataset.attaquant as Attaquant);
    else if (c.dataset.wagon) scene.prendreWagon(Number(c.dataset.wagon));
    else scene.choisir(c.dataset.carte as Defenseur);
    $('#toile').focus();
  }
});

// --- Écrans ---------------------------------------------------------------------------------------

defiler($('#chemin'));
defiler($('#suite'), 'y');
// L'écran tourne, ou passe en plein écran : le niveau en cours reste en vue.
new ResizeObserver(() => recentrer($('#chemin'))).observe($('#chemin'));

function voirCarte(): void {
  fenetre.fermer();
  scene.fermer();
  niveau = null;
  defi = null;
  defense = null;
  montrer('carte');
  peindreCarte();
  terrain(mondeDe(compte.progression.niveau));
  version.arrivee();
  direLesNouveautes();
  feter();
}
/** L'album d'autocollants : un niveau gagné ou la carte ouverte peut en donner. */
function feter(parDessus = false): void {
  if (essai) return;
  feterAutocollants(
    stockage,
    compte.joueurId,
    'guard',
    mesuresEtoiles(compte.progression),
    parDessus,
  );
}
/** Sur la carte, une seule fois, à qui a déjà gagné un niveau. */
function direLesNouveautes(): void {
  // La liste des défis va s'ouvrir par-dessus : les nouveautés attendent la prochaine fois.
  if (versDefis() || fenetre.ouverte) return;
  if (!nouveautes.aMontrer(compte.progression.niveau > 1)) return;
  nouveautes.noter();
  fenetre.ouvrir(
    pageNouveautes(
      TEXTES_NOUVEAUTES.titre,
      IMAGES_NEUF.map((n) => ({ image: image(n.image), titre: n.titre })),
      NEUF.texte,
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
  const { progression } = compte;
  $('#total').innerHTML = `${image('grain')}<b>${totalEtoiles(progression)}</b>`;
  dessinerCarte($('#chemin'), progression, lancer);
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
  montrer('classement');
  void classement.montrer(() => compte.classement());
}

/** Les épreuves et les terrains déjà expliqués sur cet appareil. En essai, on explique toujours. */
const cleVues = 'popcorn-guard.epreuves-vues';
function aPresenter({ numero, monde, genre, terrain }: Niveau): Nouveaute[] {
  return [
    ...(terrain && jamaisVu(terrain.quoi) ? [TERRAINS[terrain.quoi]] : []),
    ...(genre !== 'garde' && jamaisVu(genre) ? [EPREUVES[genre]] : []),
    ...renfortsDe(numero, monde, genre)
      .filter(jamaisVu)
      .map((q) => RENFORTS[q]),
  ];
}
function jamaisVu(quoi: string): boolean {
  const vues = (stockage.getItem(cleVues) ?? '').split(',');
  if (!essai && vues.includes(quoi)) return false;
  if (!essai)
    try {
      stockage.setItem(cleVues, [...vues.filter(Boolean), quoi].join());
    } catch {
      // Plus de place sur l'appareil : on réexpliquera.
    }
  return true;
}

function lancer(numero: number): void {
  if (temps.fini(voirCarte)) return;
  sons.reveiller();
  defi = null;
  niveau = creerNiveau(numero);
  preparerBarre(niveau);
  montrer('jeu');
  dire('');
  const { genre } = niveau;
  // Le premier niveau montre les gestes : le cadeau attend le suivant.
  // Là où le popcorn n'achète rien, il attend aussi.
  const cadeau =
    essai || numero === 1 || !aPopcorn(niveau) ? 0 : prendreCadeau(stockage, compte.joueurId);
  scene.ouvrir(niveau, essai ? 0 : cadeau + popcornEnPlus(compte.progression, numero));
  const surprise = genre === 'garde' ? surpriseDe(niveau) : EPREUVES[genre].titre;
  expliquer(
    [
      ...aPresenter(niveau),
      ...(numero === compte.progression.niveau || essai ? (NOUVEAUTES[numero] ?? []) : []),
    ],
    () => {
      if (cadeau) dire(MOTS.cadeauDuJour(cadeau));
      else if (numero > 1)
        dire(
          surprise ? t('{a} : {b}', { a: MOTS.niveau(numero), b: surprise }) : MOTS.niveau(numero),
        );
    },
  );
}
/** Le compteur et les cartes de ce niveau. */
function preparerBarre(niveau: Niveau): void {
  ecrit = '';
  dernierGuide = '';
  ramasse = false;
  $('#jeu').classList.toggle('defi', !!defi);
  $('#jeu').classList.remove('attaque');
  $('#contre').hidden = true;
  $('#compteur').innerHTML = `${image('seau')}<b>0</b>`;
  const { genre } = niveau;
  $('#jeu').classList.toggle('sans-popcorn', !aPopcorn(niveau));
  cartes.className = { quilles: 'file boules', train: 'file train' }[genre as string] ?? '';
  const debut = genre === 'train' ? image('loco', 'loco') : '';
  $('#barre').style.setProperty('--n', String(Math.max(6, niveau.equipe.length)));
  cartes.innerHTML = `${debut}${niveau.equipe
    .map(
      (q) => `<button type="button" class="carte${estRenfort(q) ? ' ici' : ''}" data-carte="${q}"
        aria-label="${NOMS[q]}, ${GARDES[q].prix} popcorns">${image(q)}<b>${GARDES[q].prix}</b></button>`,
    )
    .join('')}`;
  $('#avancee').classList.toggle(
    'chef',
    niveau.arrivees.some((a) => a.qui === 'boss'),
  );
}
function expliquer(reste: Nouveaute[], apres: () => void): void {
  const n = reste.shift();
  if (!n) {
    fenetre.fermer();
    apres();
    return;
  }
  fenetre.ouvrir(
    `${image(n.image, 'vedette')}<h2>${n.titre}</h2><p>${n.texte}</p>`,
    [{ mot: MOTS.ok, gros: true, fait: () => expliquer(reste, apres) }],
    () => expliquer(reste, apres),
  );
}

// --- Défis entre amis -----------------------------------------------------------------------------

const defis = new Defis('guard', stockage, (...a) => fetch(...a), {
  fenetre: fenetre.dialog,
  // Une fenêtre qui a quelque part où revenir a aussi la flèche.
  ouvrir: (html, boutons, quitter, croix = false) =>
    fenetre.ouvrir(html, boutons, quitter, { croix, retour: croix && !!quitter }),
  jouer: lancerDefi,
  // Tout se passe au jardin : le numéro ne change que la lumière et le popcorn qui tombe.
  niveau: () => 1,
  carte: voirCarte,
  attendent(n) {
    const p = $('#defis-neufs');
    p.hidden = n === 0;
    p.textContent = String(n);
    p.setAttribute('aria-label', remplir(TEXTES_DEFIS.nouveaux, { n }));
  },
});
/** J'attaque ; ou je défends d'abord mon foin contre ceux que l'ami m'a envoyés. */
function lancerDefi(d: PartieDefi<'guard'>): void {
  if (temps.fini(voirCarte)) return;
  sons.reveiller();
  defi = d;
  const { ami, contre } = d;
  defense =
    contre && !contre.trace.retour
      ? lireDefense(stockage, compte.joueurId, ami.id, contre.numero)
      : null;
  if (!contre || defense) attaquer(d);
  else defendre(d, contre.trace);
}
function attaquer(d: PartieDefi<'guard'>): void {
  niveau = niveauDefi(d.niveau, []);
  $('#jeu').classList.add('defi', 'attaque');
  $('#jeu').classList.remove('sans-popcorn');
  $('#contre').hidden = true;
  barreAttaque.ouvrir();
  $('#barre').style.setProperty('--n', '6');
  montrer('jeu');
  dire('');
  scene.ouvrirAttaque(d.niveau);
  const titre = ATTAQUES.qui(d.ami.pseudo);
  expliquer(jamaisVu('attaque') ? [{ image: 'renard', titre, texte: ATTAQUES.comment }] : [], () =>
    dire(titre),
  );
}
function defendre(
  d: PartieDefi<'guard'>,
  { attaque, retour }: { attaque: Pose[]; retour: boolean },
) {
  niveau = niveauDefi(d.niveau, attaque);
  preparerBarre(niveau);
  $('#avancee').classList.remove('chef');
  if (!retour) {
    const phrase = ATTAQUES.attaque(d.ami.pseudo);
    const e = $('#contre');
    e.innerHTML = `<span class="lui"><img class="defi-avatar" src="${adresseAvatar(d.ami.avatar)}" alt="" /><i class="qui">${phrase}</i></span>`;
    e.setAttribute('aria-label', phrase);
    e.hidden = false;
  }
  montrer('jeu');
  dire('');
  scene.ouvrir(niveau, 0);
  expliquer([butDefi(d)], () => undefined);
}
/** Ce qu'il faut faire, avant de jouer et en pause. */
function butDefi({ ami, contre }: PartieDefi<'guard'>): Nouveaute {
  const { pseudo } = ami;
  const { attaque } = TEXTES_DEFIS;
  if (!contre || defense)
    return { image: 'renard', titre: ATTAQUES.qui(pseudo), texte: ATTAQUES.comment };
  return contre.trace.retour
    ? {
        image: 'botte',
        titre: remplir(attaque.but, { pseudo }),
        texte: ATTAQUES.aBattre(pseudo, contre.score),
      }
    : { image: 'botte', titre: attaque.premier, texte: remplir(attaque.premierTexte, { pseudo }) };
}
/** Mes attaquants partent, avec ma défense si c'est à lui que je réponds. */
function envoyerAttaque(): void {
  const attaque = scene.attaque;
  if (!defi || !attaque?.length) return;
  const oublier = (): void => oublierDefense(stockage);
  if (defense)
    defis.finir(defi, { gestes: defense.gestes, attaque }, async () => oublier(), oublier);
  else defis.finir(defi, { attaque });
}
function finDefense(d: PartieDefi<'guard'>, p: Partie): void {
  const contre = d.contre!;
  if (contre.trace.retour) {
    defis.finir(d, { gestes: p.gestes });
    return;
  }
  defense = garderDefense(stockage, {
    joueur: compte.joueurId,
    ami: d.ami.id,
    numero: contre.numero,
    gestes: p.gestes,
    foin: foinGarde(p),
  });
  const suite = (): void => attaquer(d);
  fenetre.ouvrir(
    `${image(defense.foin ? 'popcorn-joie' : 'popcorn-assis', 'vedette')}<h2>${ATTAQUES.garde(defense.foin)}</h2><p>${ATTAQUES.aToi(d.ami.pseudo)}</p>`,
    [{ mot: ATTAQUES.attaquer, gros: true, fait: suite }],
    suite,
  );
}
function suivreAncre(): void {
  if (!versDefis() || niveau || essai) return;
  history.replaceState(null, '', location.pathname + location.search);
  defis.voir();
}
window.addEventListener('hashchange', suivreAncre);

function fini(p: Partie): void {
  if (defi) {
    finDefense(defi, p);
    return;
  }
  const { numero, genre } = p.niveau;
  const pasteque = genre === 'pasteque';
  if (!essai) {
    // Qui débute aujourd'hui découvre tout en jouant.
    if (compte.progression.niveau === 1) nouveautes.noter();
    compte.noter(p);
    carnet.noter(numero, p.fin === 'gagne');
  }
  const rejouer: Bouton = {
    mot: MOTS.rejouer,
    icone: 'recommencer',
    fait: () => lancer(numero),
  };
  const versAmis: Bouton = {
    mot: TEXTES_DEFIS.titre,
    icone: 'joueurs',
    fait: () => {
      voirCarte();
      defis.voir();
    },
  };
  const versCarte: Bouton = { mot: MOTS.carte, icone: 'carte', fait: voirCarte };
  if (p.fin === 'gagne') {
    const n = etoilesDe(p);
    fenetre.ouvrir(
      `${image('popcorn-joie', 'vedette')}
       <h2>${VICTOIRES[numero % VICTOIRES.length]}</h2>
       <div class="moisson" role="img" aria-label="${t('{n} sur {total}', { n, total: 3 })}">${[
         1, 2, 3,
       ]
         .map((k) => image('grain', k > n ? 'vide' : ''))
         .join('')}</div>
       <p>${(pasteque ? MOTS.pasteque : MOTS.bottes)(p.bottes.filter((b) => !b.partie).length)}</p>`,
      [
        { mot: MOTS.suivant, gros: true, fait: () => lancer(numero + 1) },
        rejouer,
        versCarte,
        versAmis,
      ],
      voirCarte,
    );
    feter(true);
  } else {
    const cadeau = essai ? 0 : popcornEnPlus(compte.progression, numero);
    fenetre.ouvrir(
      `${image('popcorn-assis', 'vedette')}
       <h2>${pasteque ? MOTS.pastequePerdue : MOTS.perdu}</h2>
       <p>${!cadeau ? MOTS.encore : aPopcorn(p.niveau) ? MOTS.enPlus(cadeau) : MOTS.aide}</p>`,
      [{ ...rejouer, gros: true }, versCarte],
      voirCarte,
    );
  }
}

/** Ce qui rend ce niveau différent : sa surprise, sinon le terrain de son monde. */
const surpriseDe = ({ surprise, terrain }: Niveau): string =>
  SURPRISES[surprise] || (terrain ? TERRAINS[terrain.quoi].titre : '');

/** Pause : ce qu'il faut faire, puis reprendre, rejouer ou retourner à la carte. */
function pause(n: Niveau): void {
  if (defi) {
    const { image: dessin, titre, texte } = butDefi(defi);
    fenetre.ouvrir(
      `<h2>${remplir(TEXTES_DEFIS.contre, { pseudo: defi.ami.pseudo })}</h2>${fenetre.rappel({ image: image(dessin), but: titre, texte })}${fenetre.reglages()}`,
      [
        fenetre.reprendre,
        { mot: TEXTES_DEFIS.arreter, icone: 'carte', fait: voirCarte },
        fenetre.changer,
      ],
    );
    return;
  }
  const but: Nouveaute =
    n.genre === 'garde'
      ? n.terrain
        ? TERRAINS[n.terrain.quoi]
        : { image: 'botte', titre: SURPRISES[n.surprise] || MOTS.but, texte: MOTS.butTexte }
      : EPREUVES[n.genre];
  fenetre.pause({
    titre: MOTS.niveau(n.numero),
    image: image(but.image),
    but: but.titre,
    texte: but.texte,
    rejouer: () => lancer(n.numero),
    carte: voirCarte,
  });
}
/** Menu de la carte. La croix le ferme ; une seule sortie du jeu. */
function menu(): void {
  fenetre.menu([
    { mot: TEXTES_DEFIS.titre, icone: 'joueurs', fait: () => defis.voir(null, menu) },
    {
      mot: MOTS.classement,
      icone: 'copains',
      fait: () => {
        fenetre.fermer();
        voirClassement();
      },
    },
  ]);
}

document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-fait]');
  if (!b) return;
  sons.reveiller();
  const { fait } = b.dataset;
  if (fait === 'jouer') lancer(compte.progression.niveau);
  else if (fait === 'classement') voirClassement();
  else if (fait === 'carte') voirCarte();
  else if (fait === 'envoyer') envoyerAttaque();
  else if (fait === 'vite') {
    scene.vitesse = scene.vitesse === 1 ? 2 : 1;
    b.setAttribute('aria-pressed', String(scene.vitesse === 2));
  } else if (!niveau) menu();
  else if (!scene.partie?.fin) pause(niveau);
});
/** Au doigt, un toucher cache les barres du navigateur, comme dans Popcorn Metal. */
function pleinEcran(e: PointerEvent): void {
  if (e.pointerType !== 'touch' || document.fullscreenElement || debout.matches) return;
  // On quitte le jeu : inutile de faire clignoter l'écran.
  if ((e.target as Element).closest('[data-partir]')) return;
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => undefined);
}
// Au clic, pas au lever du doigt : l'écran changerait avant le clic, qui tomberait à côté.
window.addEventListener('click', (e) => pleinEcran(e as PointerEvent), { capture: true });
/** On ne voit plus le jardin : le niveau se met en pause. */
function arreter(): void {
  if (niveau && !fenetre.ouverte && !scene.partie?.fin) pause(niveau);
}
/** « Changer de jeu » n'y apparaît qu'une fois le jeu vu couché : en arrivant, on demande juste de tourner. */
const montrerSortie = (): void => {
  if (!debout.matches) $('#tourner a').hidden = false;
};
montrerSortie();
debout.addEventListener('change', montrerSortie);
debout.addEventListener('change', () => {
  if (fenetre.ouverte) {
    fenetre.reposer();
  } else if (debout.matches) arreter();
});
/** Le geste retour du téléphone sort du plein écran : on montre alors par où partir. */
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement || document.hidden || debout.matches) return;
  if (niveau) arreter();
  else if (!fenetre.ouverte && !$('#carte').hidden) menu();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) arreter();
  if (!document.hidden) void compte.synchroniser();
});
window.addEventListener('online', () => void compte.synchroniser());
void compte.synchroniser();

if (essai) lancer(essai);
else voirCarte();
if (!essai) defis.veiller();
suivreAncre();

// Les essais automatiques lisent l'état du jardin au lieu de deviner les images.
if (['essai', 'niveau', 'robot'].some((q) => adresseEssai.has(q)))
  Object.assign(window, { popcornGuard: scene });
