import { ajouterTir, blesser, frapper, souffler, toucheHeros } from './avancer';
import {
  avancerBaron,
  avancerBrocolosse,
  avancerFrigo,
  avancerLoco,
  avancerRoi,
  avancerTank,
  frapperSol,
} from './boss';
import {
  avancerCanonnier,
  avancerCapitaine,
  avancerFlibustier,
  avancerMatelot,
} from './legumesPirates';
import { avancerFantome, avancerFollet, avancerZombie } from './legumesMarais';
import { avancerBatteur, avancerChef, avancerMixeur, avancerSoldat } from './legumesUsine';
import { avancerArtichaut, avancerHaricot, avancerMecano, avancerPara } from './legumesCiel';
import {
  avancerAstro,
  avancerEmpereur,
  avancerRobot,
  avancerSoucoupe,
  enBoule,
} from './legumesEspace';
import { avancerFiche } from './bossEnPlus';
import {
  avancerBallon,
  avancerCommandant,
  avancerKraken,
  avancerMeduse,
  avancerMine,
  avancerPince,
  avancerPlongeur,
  avancerRequin,
} from './legumesMer';
import {
  avancerAnkylo,
  avancerCracheur,
  avancerOeuf,
  avancerPtero,
  avancerReine,
  avancerStego,
  avancerTrex,
  avancerTrice,
} from './legumesDinos';
import {
  avancerEmeutier,
  avancerHelico,
  avancerNinja,
  avancerRobodis,
  avancerSkateur,
  avancerViseur,
  efface,
} from './legumesNeon';
import {
  avancerBotte,
  avancerBoulette,
  avancerCavalier,
  avancerCowboy,
  avancerFourchette,
  avancerFourcheur,
  avancerMineur,
  avancerSkieur,
  avancerSporeux,
  avancerTasse,
} from './legumesDetours';
import {
  avancerArtificier,
  avancerAutotampon,
  avancerChoufleur,
  avancerDiablotin,
  avancerEchassier,
  avancerEsprit,
  translucide,
} from './legumesFete';
import {
  avancerApprenti,
  avancerArbaletrier,
  avancerChauve,
  avancerChevalier,
  avancerGargouille,
  avancerMimic,
} from './legumesChateau';
import {
  avancerGardien,
  avancerJarre,
  avancerMomie,
  avancerOkra,
  avancerScarabee,
  avancerVautour,
} from './legumesPyramides';
import { hasard } from './monde';
import { porte, tapisSous } from './pieges';
import {
  ATTAQUES,
  TORTUE,
  AIL,
  AUBERGINE,
  BANDIT,
  BARON,
  BRASIER,
  CELERI,
  CHAUFFEUR,
  CHOURAVE,
  COMMANDANT,
  DRAISINE,
  ECHALOTE,
  ENNEMIS,
  EMPEREUR,
  EPI,
  FONTE,
  GRAVITE,
  GLACON,
  NAVET,
  NEIGE,
  OIGNON,
  PATATE,
  PIMENT,
  POIREAU,
  POIS,
  RADIS,
  RAPTOR,
  REINE,
  SOL,
  TOMATE,
  VAMPIRE,
} from './reglages';
import type { TypeEnnemi } from './reglages';
import type { Ennemi, EtatEnnemi, Monde } from './types';

export function passer(e: Ennemi, etat: EtatEnnemi): void {
  e.etat = etat;
  e.t = 0;
}

/** Ce qu'on peut toucher : de la foreuse qui perce, seule la pointe dépasse. */
export const boite = (e: Ennemi): { l: number; h: number } =>
  e.etat === 'perce'
    ? BARON.foret
    : enBoule(e)
      ? (e.type === 'tortue' ? TORTUE : EMPEREUR).boule
      : ENNEMIS[e.type];
/** Le Baron sous terre ou le frigo plus haut que l'écran : rien ne l'atteint. */
export const absent = (e: Ennemi): boolean =>
  (e.etat === 'creuse' && e.y > SOL + 60) ||
  ((e.type === 'frigo' || e.type === 'fantome') && e.y < 0) ||
  e.etat === 'enterre' ||
  translucide(e) ||
  // Le temps de s'effacer ou de réapparaître, on peut encore le toucher.
  (e.etat === 'disparait' && (e.type === 'sensei' ? efface(e) >= 1 : e.t > 12));

/** Ceux qui repoussent sans blesser tant qu'ils n'attaquent pas. */
const boss = (e: Ennemi): boolean =>
  ENNEMIS[e.type].boss !== undefined && !['tank', 'brocolosse', 'empereur'].includes(e.type);

/** Le Baron ne blesse pas en remontant ni juste après (il repousse), ni quand sa foreuse rentre déjà. */
const inoffensif = (e: Ennemi): boolean =>
  absent(e) ||
  e.etat === 'remonte' ||
  e.etat === 'sort' ||
  // Au bout de son parachute, il ne fait que descendre.
  e.etat === 'parachute' ||
  e.etat === 'disparait' ||
  (boss(e) && e.etat === 'attente') ||
  // Le Commandant croise partout : seule sa charge, une fois lancée, fait mal.
  (e.type === 'commandant' &&
    !(e.etat === 'charge' && e.t > COMMANDANT.suit + COMMANDANT.signal)) ||
  (e.type === 'reine' && !(e.etat === 'charge' && e.t > REINE.suit + REINE.signal)) ||
  (e.type === 'helichou' && !(e.etat === 'charge' && e.t > ATTAQUES.suit + ATTAQUES.signal)) ||
  (e.type === 'baudroie' && !(e.etat === 'charge' && e.t > ATTAQUES.suit + ATTAQUES.signal)) ||
  // Ceux qui passent au-dessus : c'est ce qu'ils sèment qui fait mal.
  (['scarabor', 'sorciere', 'dragon'].includes(e.type) && e.etat === 'rugit') ||
  // Le comte en chauve-souris est plus petit que lui : son plongeon compte à part.
  (e.type === 'comte' && e.etat === 'charge') ||
  // L'artichaut vole partout : seul son piqué fait mal.
  (e.type === 'artichaut' && e.etat !== 'tombe') ||
  // L'Empereur flotte : seule sa boule, une fois lancée, fait mal.
  (e.type === 'empereur' && !(enBoule(e) && e.t > EMPEREUR.visee)) ||
  // Le haricot-fusée arrive vite au bord de l'écran : il ne blesse qu'après avoir montré sa ligne.
  (e.type === 'haricot' && e.etat !== 'charge') ||
  // Le frigo ne blesse ni en décollant, ni en revenant à sa place.
  e.etat === 'saute' ||
  (e.etat === 'tombe' && e.coups === 0) ||
  (e.etat === 'perce' && e.t > BARON.perce - BARON.rentre);

type Conduite = (m: Monde, e: Ennemi) => void;
/** Ceux que la gravité ne concerne pas : les boss et tout ce qui vole. */
const LIBRES: Partial<Record<TypeEnnemi, Conduite>> = {
  tank: avancerTank,
  brocolosse: avancerBrocolosse,
  baron: avancerBaron,
  frigo: avancerFrigo,
  roi: avancerRoi,
  loco: avancerLoco,
  capitaine: avancerCapitaine,
  fantome: avancerFantome,
  mixeur: avancerMixeur,
  artichaut: avancerArtichaut,
  empereur: avancerEmpereur,
  pince: avancerPince,
  commandant: avancerCommandant,
  kraken: avancerKraken,
  requin: avancerRequin,
  ptero: avancerPtero,
  trice: avancerTrice,
  reine: avancerReine,
  trex: avancerTrex,
  tortue: avancerFiche,
  murene: avancerFiche,
  rutabaga: avancerFiche,
  baleine: avancerFiche,
  baudroie: avancerFiche,
  rhubarbe: avancerFiche,
  maman: avancerFiche,
  diplo: avancerFiche,
  spino: avancerFiche,
  mammouth: avancerFiche,
  sensei: avancerFiche,
  helichou: avancerFiche,
  sumo: avancerFiche,
  metro: avancerFiche,
  dragster: avancerFiche,
  araignee: avancerFiche,
  dj: avancerFiche,
  robochou: avancerFiche,
  scorpion: avancerFiche,
  croco: avancerFiche,
  genie: avancerFiche,
  sphinx: avancerFiche,
  momiarque: avancerFiche,
  cobra: avancerFiche,
  scarabor: avancerFiche,
  pharaon: avancerFiche,
  panais: avancerFiche,
  archer: avancerFiche,
  cuistot: avancerFiche,
  geolier: avancerFiche,
  sorciere: avancerFiche,
  catapulte: avancerFiche,
  romanesco: avancerFiche,
  dragon: avancerFiche,
  avocat: avancerFiche,
  costaud: avancerFiche,
  comte: avancerFiche,
  patisson: avancerFiche,
  clown: avancerFiche,
  hommecanon: avancerFiche,
  voyante: avancerFiche,
  loyal: avancerFiche,
  tracteur: avancerFiche,
  germe: avancerFiche,
  essoreuse: avancerFiche,
  yeti: avancerFiche,
  jalapeno: avancerFiche,
  choufleur: avancerChoufleur,
  esprit: avancerEsprit,
  artificier: avancerArtificier,
  chauve: avancerChauve,
  gargouille: avancerGargouille,
  scarabee: avancerScarabee,
  vautour: avancerVautour,
  helico: avancerHelico,
  meduse: avancerMeduse,
  ballon: avancerBallon,
  mine: avancerMine,
  soucoupe: avancerSoucoupe,
  haricot: avancerHaricot,
  batteur: avancerBatteur,
  vampire: avancerAil,
  follet: avancerFollet,
  piment: avancerPiment,
  ail: avancerAil,
};
const AU_SOL: Partial<Record<TypeEnnemi, Conduite>> = {
  patate: avancerPatate,
  pois: avancerPois,
  tomate: avancerTomate,
  aubergine: avancerAubergine,
  oignon: avancerOignon,
  radis: avancerRadis,
  chourave: avancerChourave,
  poireau: avancerPoireau,
  celeri: avancerCeleri,
  glacon: avancerGlacon,
  epi: avancerEpi,
  echalote: avancerEchalote,
  navet: avancerNavet,
  bandit: avancerBandit,
  crabe: avancerBandit,
  raptor: avancerBandit,
  oeuf: avancerOeuf,
  ankylo: avancerAnkylo,
  cracheur: avancerCracheur,
  stego: avancerStego,
  robodis: avancerRobodis,
  ninja: avancerNinja,
  emeutier: avancerEmeutier,
  viseur: avancerViseur,
  skateur: avancerSkateur,
  momie: avancerMomie,
  jarre: avancerJarre,
  okra: avancerOkra,
  gardien: avancerGardien,
  autotampon: avancerAutotampon,
  echassier: avancerEchassier,
  diablotin: avancerDiablotin,
  fourcheur: avancerFourcheur,
  botte: avancerBotte,
  sporeux: avancerSporeux,
  mineur: avancerMineur,
  fourchette: avancerFourchette,
  tasse: avancerTasse,
  skieur: avancerSkieur,
  boulette: avancerBoulette,
  cowboy: avancerCowboy,
  cavalier: avancerCavalier,
  chevalier: avancerChevalier,
  apprenti: avancerApprenti,
  arbaletrier: avancerArbaletrier,
  mimic: avancerMimic,
  plongeur: avancerPlongeur,
  draisine: avancerDraisine,
  chauffeur: avancerChauffeur,
  flibustier: avancerFlibustier,
  matelot: avancerMatelot,
  canonnier: avancerCanonnier,
  zombie: avancerZombie,
  chef: avancerChef,
  para: avancerPara,
  mecano: avancerMecano,
  astro: avancerAstro,
  robot: avancerRobot,
  soldat: avancerSoldat,
};

/** La glace cède sous les pieds de Poupi : un petit bond, jamais une blessure. */
function fondre({ joueur: j }: Monde, e: Ennemi): void {
  const { l, h } = boite(e);
  const dessus = Math.abs(j.x - e.x) < l / 2 + 12 && Math.abs(j.y - (e.y - h - 3)) < 4;
  if (j.heros !== 'poupi' || !j.auSol || !dessus) return;
  j.vy = -FONTE.rebond;
  j.auSol = false;
  j.sautsFaits = 1;
  j.invincible = Math.max(j.invincible, FONTE.abri);
}

export function avancerEnnemi(m: Monde, e: Ennemi): void {
  if (e.vie <= 0) return;
  if (e.gele > 0) {
    e.gele--;
    if (e.gele === 0) fondre(m, e);
    if (e.touche > 0) e.touche--;
    return;
  }
  if (e.feu > 0 && --e.feu % BRASIER.chaque === 0) frapper(m, e, BRASIER.degats);
  if (e.vie <= 0) return;
  e.t++;
  if (e.touche > 0) e.touche--;
  const avant = e.x;
  const vole = e.etat === 'balance' || e.etat === 'parachute' || LIBRES[e.type];
  if (vole) (LIBRES[e.type] ?? AU_SOL[e.type]!)(m, e);
  else {
    // Tombé du ciel ou d'une plateforme : il touche terre avant d'agir.
    const sol = solSous(m, e);
    if (e.y < sol) {
      e.vy = Math.min(6, e.vy + GRAVITE * (m.niveau.gravite ?? 1));
      e.y = Math.min(sol, e.y + e.vy);
      e.x += e.vx;
      if (e.y >= sol) {
        e.vy = 0;
        m.evenements.push({ type: 'atterrit', x: e.x, y: e.y });
      }
    } else {
      // Ils y piétinent un peu, mais finissent toujours par arriver.
      if (e.y >= SOL) e.x += tapisSous(m, e.x) * 0.6;
      AU_SOL[e.type]?.(m, e);
    }
  }
  // Personne ne s'arrête au-dessus de l'eau : il finit d'abord son bond.
  const profond = m.niveau.trou !== undefined && m.niveau.trou !== 'wagons';
  if (profond && !vole && e.y >= SOL && !ENNEMIS[e.type].boss && Math.abs(e.x - avant) < 1)
    if (m.niveau.boue.some((b) => e.x > b.x - 8 && e.x < b.x + b.l + 8)) e.x += e.dir * 2.4;
  if (m.fin > 0 || e.vie <= 0 || e.type === 'tomate') return;
  const { boss } = ENNEMIS[e.type];
  const { l, h } = boite(e);
  // Patate, piment et ail ne font mal qu'en attaquant, la carotte batteur que par son fouet, la soucoupe que par son rayon, ceux qui nagent qu'en attaquant ; les autres, si on leur rentre dedans.
  const libre = e.type === 'glacon' && e.bouclier <= 0;
  const plonge =
    [
      'patate',
      'piment',
      'ail',
      'vampire',
      'batteur',
      'soucoupe',
      'requin',
      'meduse',
      'ballon',
      'mine',
      'ptero',
      'oeuf',
      'helico',
      'scarabee',
      'vautour',
      'jarre',
      'chauve',
      'gargouille',
      'mimic',
      'choufleur',
      'esprit',
      'artificier',
    ].includes(e.type) || libre;
  if ((plonge && e.etat !== 'bond') || inoffensif(e)) return;
  const marge = boss && e.etat !== 'perce' ? 14 : 4;
  if (toucheHeros(m, e.x, e.y - h / 2, l / 2 - marge, h / 2 - marge))
    blesser(m, boss ? 2 : 1, Math.sign(e.x - m.joueur.x) || 1);
}

/** Le premier appui sous ce point : la terre, ou une plateforme. */
export function solSous(m: Monde, e: { x: number; y: number }): number {
  let sol = SOL;
  for (const p of m.plateformes)
    if (porte(p) && e.x > p.x && e.x < p.x + p.l && e.y <= p.y + 0.01) sol = Math.min(sol, p.y);
  return sol;
}

function avancerPatate(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'marche') {
    if (Math.abs(ecart) > 6) e.dir = ecart > 0 ? 1 : -1;
    e.vx = e.dir * PATATE.vitesse;
    e.x += e.vx;
    if (Math.abs(ecart) < PATATE.portee && e.t > 20) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    if (e.t >= PATATE.elan) {
      passer(e, 'bond');
      e.vx = e.dir * PATATE.bond;
    }
  } else if (e.etat === 'bond') {
    e.x += e.vx;
    e.vx *= 0.94;
    if (e.t >= 26) passer(e, 'attente');
  } else if (e.t >= PATATE.repos) passer(e, 'marche');
}

/** Un petit pois, visé un peu vers le héros, sans jamais partir trop en pente. */
function cracherPois(m: Monde, e: Ennemi, dx: number, dy: number): void {
  const j = m.joueur;
  const x = e.x + e.dir * dx;
  const y = e.y - dy;
  const loin = Math.max(60, Math.abs(j.x - e.x));
  const pente = Math.max(-0.45, Math.min(0.45, (j.y - 26 - y) / loin));
  const a = pente + (hasard(m) - 0.5) * 0.08;
  ajouterTir(m, {
    type: 'pois',
    ami: false,
    x,
    y,
    vx: e.dir * POIS.vitesse * Math.cos(a),
    vy: POIS.vitesse * Math.sin(a),
    g: 0,
    reste: 260,
  });
  m.evenements.push({ type: 'tirEnnemi', quoi: 'pois', x, y });
}

function avancerPois(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  e.dir = ecart > 0 ? 1 : -1;
  const visible = e.x < m.camera + m.largeurVue - 8 && e.x > m.camera + 8;
  if (e.etat === 'attente') {
    if (e.t >= POIS.pause && visible && Math.abs(ecart) < POIS.portee) passer(e, 'canon');
    return;
  }
  const pas = e.t - POIS.visee;
  if (pas >= 0 && pas % POIS.ecart === 0 && m.fin === 0) cracherPois(m, e, 26, 34);
  if (pas >= (POIS.rafale - 1) * POIS.ecart) passer(e, 'attente');
}

function avancerTomate(m: Monde, e: Ennemi): void {
  const j = m.joueur;
  const ecart = j.x - e.x;
  if (e.etat !== 'gonfle') {
    if (Math.abs(ecart) > 10) e.dir = ecart > 0 ? 1 : -1;
    e.x += e.dir * TOMATE.vitesse;
    if (Math.abs(ecart) < TOMATE.portee && Math.abs(j.y - e.y) < 90) {
      passer(e, 'gonfle');
      m.evenements.push({ type: 'meche', x: e.x, y: e.y });
    }
    return;
  }
  if (e.t < TOMATE.meche) return;
  m.evenements.push({ type: 'explosion', x: e.x, y: e.y - 16, rayon: TOMATE.rayon });
  if (m.fin === 0 && toucheHeros(m, e.x, e.y - 16, TOMATE.rayon - 12, TOMATE.rayon - 12))
    blesser(m, 2, Math.sign(e.x - j.x) || 1);
  souffler(m, e.x, e.y - 16, TOMATE.rayon, TOMATE.degatsLegumes, e);
  // Elle éclate toute seule : ni points, ni rage.
  e.vie = 0;
}

/** Ça tourne au-dessus du héros, ça tremble, ça pique, puis ça remonte. */
function avancerPiment(m: Monde, e: Ennemi): void {
  const j = m.joueur;
  const ecart = j.x - e.x;
  const altitude = SOL - PIMENT.altitude + Math.sin(e.id * 2 + m.t / 17) * 9;
  if (e.etat === 'elan') {
    if (e.t < PIMENT.elan) return;
    const dy = j.y - 14 - e.y;
    const d = Math.max(1, Math.hypot(ecart, dy));
    passer(e, 'bond');
    e.vx = (ecart / d) * PIMENT.pique;
    e.vy = (Math.max(40, dy) / d) * PIMENT.pique;
    return;
  }
  if (e.etat === 'bond') {
    e.x += e.vx;
    e.y += e.vy;
    if (e.y >= SOL - 2 || e.t > 70) passer(e, 'marche');
    return;
  }
  if (Math.abs(ecart) > 8) e.dir = ecart > 0 ? 1 : -1;
  // Garde un peu ses distances : on le voit venir, on peut l'avoir en diagonale.
  const but = j.x - e.dir * 90;
  e.vx = Math.max(-PIMENT.vitesse, Math.min(PIMENT.vitesse, (but - e.x) * 0.05));
  e.x += e.vx;
  e.y += Math.max(-2.2, Math.min(2.2, (altitude - e.y) * 0.08));
  if (m.fin > 0 || e.t < PIMENT.pause || Math.abs(ecart) > PIMENT.portee) return;
  if (Math.abs(e.y - altitude) < 12) passer(e, 'elan');
}

/** Lente, cachée derrière son couvercle : elle met du temps à se retourner. */
function avancerAubergine(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'marche') {
    const sens = ecart > 0 ? 1 : -1;
    // `tour` compte le temps passé à nous tourner le dos.
    e.tour = sens === e.dir ? 0 : e.tour + 1;
    if (e.tour > AUBERGINE.demiTour) {
      e.dir = sens;
      e.tour = 0;
    }
    if (e.tour === 0 && Math.abs(ecart) > 30) e.x += e.dir * AUBERGINE.vitesse;
    if (e.tour === 0 && Math.abs(ecart) < AUBERGINE.portee && e.t > 30) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    if (e.t < AUBERGINE.elan) return;
    passer(e, 'frappe');
    const x = e.x + e.dir * 34;
    m.evenements.push({ type: 'frappe', x, y: e.y });
    if (m.fin === 0 && toucheHeros(m, x, e.y - 12, 26, 14)) blesser(m, 1, -e.dir);
  } else if (e.t >= AUBERGINE.repos) passer(e, 'marche');
}

/** Pleure de rage et lance ses bulbes en cloche, par-dessus les obstacles. */
function avancerOignon(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat !== 'lance') {
    e.dir = ecart > 0 ? 1 : -1;
    const visible = e.x < m.camera + m.largeurVue - 8 && e.x > m.camera + 8;
    if (e.t >= OIGNON.pause && visible && Math.abs(ecart) < OIGNON.portee) passer(e, 'lance');
    return;
  }
  if (e.t === OIGNON.visee && m.fin === 0)
    lancer(m, 'bulbe', e.x + e.dir * 10, e.y - 44, m.joueur.x, OIGNON.elan, OIGNON.gravite);
  if (e.t >= OIGNON.visee + 20) passer(e, 'attente');
}

/** S'arrête à bonne distance et lance ses pioches par-dessus tout. */
function avancerRadis(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat !== 'lance') {
    e.dir = ecart > 0 ? 1 : -1;
    const visible = e.x < m.camera + m.largeurVue - 12 && e.x > m.camera + 12;
    e.vx = Math.abs(ecart) > RADIS.distance || !visible ? e.dir * RADIS.vitesse : 0;
    e.x += e.vx;
    if (e.t >= RADIS.pause && visible && Math.abs(ecart) < RADIS.portee) passer(e, 'lance');
    return;
  }
  e.vx = 0;
  if (e.t === RADIS.visee && m.fin === 0)
    lancer(m, 'pioche', e.x + e.dir * 14, e.y - 34, m.joueur.x, RADIS.elan, RADIS.gravite);
  if (e.t >= RADIS.visee + 20) passer(e, 'marche');
}

function avancerAil(m: Monde, e: Ennemi): void {
  const r = e.type === 'vampire' ? VAMPIRE : AIL;
  const j = m.joueur;
  const ecart = j.x - e.x;
  if (e.etat === 'dort') {
    if (Math.abs(ecart) < r.reveil || e.touche > 0) passer(e, 'elan');
    return;
  }
  if (e.etat === 'elan') {
    if (e.t < r.elan) return;
    passer(e, 'bond');
    // Une belle courbe : au plus bas sur le héros, puis aussi haut de l'autre côté.
    const v = (ecart * 2) / r.plongeon;
    e.vx = Math.sign(v || e.dir) * Math.max(1.6, Math.min(4.6, Math.abs(v)));
    e.vy = (4 * Math.max(30, j.y - 14 - e.y)) / r.plongeon;
    return;
  }
  if (Math.abs(ecart) > 8 && e.etat !== 'bond') e.dir = ecart > 0 ? 1 : -1;
  if (e.etat === 'bond') {
    e.dir = e.vx > 0 ? 1 : -1;
    e.x += e.vx;
    e.y = Math.min(SOL - 6, e.y + e.vy);
    // La vitesse s'inverse à mi-chemin.
    if (e.t === 1) e.tour = e.vy;
    e.vy -= (2 * e.tour) / r.plongeon;
    if (e.t >= r.plongeon) passer(e, 'marche');
    return;
  }
  const altitude = SOL - r.altitude + Math.sin(e.id * 2 + m.t / 15) * 10;
  // Il reste à l'écran : on doit pouvoir lui tirer dessus et le voir trembler.
  const but = Math.max(m.camera + 40, Math.min(m.camera + m.largeurVue - 40, j.x - e.dir * 100));
  e.vx = Math.max(-r.vitesse, Math.min(r.vitesse, (but - e.x) * 0.05));
  e.x += e.vx;
  e.y += Math.max(-2.4, Math.min(2.4, (altitude - e.y) * 0.08));
  if (m.fin > 0 || e.t < r.pause || Math.abs(ecart) > r.portee) return;
  if (Math.abs(e.y - altitude) < 14) passer(e, 'elan');
}

/** Se met en boule, fonce, rebondit au bord de l'écran, puis a le tournis. */
function avancerChourave(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'marche') {
    if (Math.abs(ecart) > 6) e.dir = ecart > 0 ? 1 : -1;
    e.x += e.dir * CHOURAVE.vitesse;
    if (Math.abs(ecart) < CHOURAVE.portee && e.t > 40) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    if (e.t >= CHOURAVE.elan) passer(e, 'charge');
  } else if (e.etat === 'charge') {
    e.x += e.dir * CHOURAVE.roule;
    if (e.x < m.camera + 18) e.dir = 1;
    else if (e.x > m.camera + m.largeurVue - 18) e.dir = -1;
    if (e.t >= CHOURAVE.duree) passer(e, 'attente');
  } else if (e.t >= CHOURAVE.tournis) passer(e, 'marche');
}

/** Garde ses distances et tire une boule de neige qui retombe puis roule. */
function avancerPoireau(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat !== 'canon') {
    e.dir = ecart > 0 ? 1 : -1;
    const visible = e.x < m.camera + m.largeurVue - 12 && e.x > m.camera + 12;
    e.vx = Math.abs(ecart) > POIREAU.distance || !visible ? e.dir * POIREAU.vitesse : 0;
    e.x += e.vx;
    if (e.t >= POIREAU.pause && visible && Math.abs(ecart) < POIREAU.portee) passer(e, 'canon');
    return;
  }
  e.vx = 0;
  if (e.t === POIREAU.visee && m.fin === 0) roulerNeige(m, e.x + e.dir * 28, e.y - 34, e.dir);
  if (e.t >= POIREAU.visee + 22) passer(e, 'marche');
}

export function roulerNeige(m: Monde, x: number, y: number, dir: number): void {
  ajouterTir(m, {
    type: 'neige',
    ami: false,
    x,
    y,
    vx: dir * NEIGE.vitesse,
    vy: 0,
    g: NEIGE.gravite,
    reste: NEIGE.duree,
    roule: true,
  });
  m.evenements.push({ type: 'tirEnnemi', quoi: 'neige', x, y });
}

/** Il retombe là où était le héros ; la chute elle-même est commune à tous les légumes. */
export function sauterSur(m: Monde, e: Ennemi, ecart: number, elan: number): void {
  const duree = (2 * elan) / (GRAVITE * (m.niveau.gravite ?? 1));
  e.vx = Math.max(-4.5, Math.min(4.5, ecart / duree));
  e.vy = -elan;
  e.y -= 1;
}

function avancerCeleri(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'marche') {
    if (Math.abs(ecart) > 6) e.dir = ecart > 0 ? 1 : -1;
    e.vx = 0;
    e.x += e.dir * CELERI.vitesse;
    if (Math.abs(ecart) < CELERI.portee && e.t > 36) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    if (e.t < CELERI.elan) return;
    if (e.tour++ % 2 === 0) return passer(e, 'charge');
    passer(e, 'bond');
    sauterSur(m, e, ecart, CELERI.saut);
  } else if (e.etat === 'charge') {
    e.x += e.dir * CELERI.glisse;
    const bord = e.x < m.camera + 16 || e.x > m.camera + m.largeurVue - 16;
    if (e.t >= CELERI.duree || (bord && e.t > 12)) passer(e, 'attente');
  } else if (e.etat === 'bond') {
    e.vx = 0;
    passer(e, 'attente');
  } else if (e.t >= CELERI.repos) passer(e, 'marche');
}

function avancerGlacon(m: Monde, e: Ennemi): void {
  if (e.bouclier <= 0) return avancerPatate(m, e);
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'elan') {
    if (e.t < GLACON.elan) return;
    passer(e, 'charge');
    e.vx = e.dir * GLACON.pousse;
  } else if (e.etat === 'charge') {
    e.x += e.vx;
    e.vx *= GLACON.freine;
    // Il rebondit sur les bords, comme un palet.
    if (e.x < m.camera + 20) e.vx = Math.abs(e.vx);
    else if (e.x > m.camera + m.largeurVue - 20) e.vx = -Math.abs(e.vx);
    if (Math.abs(e.vx) < 0.5) passer(e, 'marche');
  } else {
    if (Math.abs(ecart) > 6) e.dir = ecart > 0 ? 1 : -1;
    e.x += e.dir * GLACON.vitesse;
    if (Math.abs(ecart) < GLACON.portee && e.t > 45) passer(e, 'elan');
  }
}

/** Il s'approche jusqu'à `distance`, puis passe à l'attaque dès qu'il est prêt et à l'écran. */
export function approcher(
  m: Monde,
  e: Ennemi,
  r: { vitesse: number; distance: number; portee: number; pause: number },
): void {
  const ecart = m.joueur.x - e.x;
  e.dir = ecart > 0 ? 1 : -1;
  const visible = e.x < m.camera + m.largeurVue - 12 && e.x > m.camera + 12;
  e.vx = Math.abs(ecart) > r.distance || !visible ? e.dir * r.vitesse : 0;
  e.x += e.vx;
  if (e.t < r.pause || !visible || Math.abs(ecart) > r.portee) return;
  e.vx = 0;
  passer(e, 'lance');
}

function avancerEpi(m: Monde, e: Ennemi): void {
  if (e.etat !== 'lance') return approcher(m, e, EPI);
  if (e.t === EPI.visee && m.fin === 0)
    // Un grain sur le héros, deux autour : on bouge un peu, jamais entre les deux premiers.
    for (const ecart of [0, 70, -70])
      lancer(m, 'braise', e.x + e.dir * 14, e.y - 34, m.joueur.x + ecart, EPI.elan, EPI.gravite);
  if (e.t >= EPI.visee + 18) passer(e, 'marche');
}

function avancerEchalote(m: Monde, e: Ennemi): void {
  const ecart = m.joueur.x - e.x;
  if (e.etat !== 'elan') {
    if (Math.abs(ecart) > 10) e.dir = ecart > 0 ? 1 : -1;
    e.x += e.dir * ECHALOTE.vitesse;
    if (Math.abs(ecart) > ECHALOTE.portee || e.t < 20 || m.fin > 0) return;
    passer(e, 'elan');
    m.evenements.push({ type: 'meche', x: e.x, y: e.y });
    return;
  }
  if (e.t < ECHALOTE.elan || m.fin > 0) return;
  // Elle devient sa propre bombe : ni points, ni rage.
  lancer(m, 'echalote', e.x, e.y - 16, m.joueur.x, ECHALOTE.saut, ECHALOTE.gravite);
  e.vie = 0;
}

function avancerNavet(m: Monde, e: Ennemi): void {
  if (e.etat !== 'lance') return approcher(m, e, NAVET);
  const pas = e.t - NAVET.visee;
  if (pas >= 0 && pas % NAVET.ecart === 0 && m.fin === 0) frapperSol(m, e.x + e.dir * 26, e.dir);
  if (pas >= NAVET.ecart * (NAVET.coups - 1) + 24) passer(e, 'marche');
}

export function avancerBandit(m: Monde, e: Ennemi): void {
  const r = e.type === 'raptor' ? RAPTOR : BANDIT;
  const ecart = m.joueur.x - e.x;
  if (e.etat === 'marche') {
    if (Math.abs(ecart) > 6) e.dir = ecart > 0 ? 1 : -1;
    e.vx = 0;
    e.x += e.dir * r.vitesse;
    if (Math.abs(ecart) < r.portee && e.t > 24) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    if (e.t < r.elan) return;
    passer(e, 'bond');
    sauterSur(m, e, ecart, r.saut);
  } else if (e.etat === 'bond') {
    e.vx = 0;
    passer(e, 'attente');
  } else if (e.t >= r.repos) passer(e, 'marche');
}

function avancerDraisine(m: Monde, e: Ennemi): void {
  const [gauche, droite] = [m.camera + 34, m.camera + m.largeurVue - 34];
  if (e.etat === 'marche') {
    // Elle entre dans l'écran, puis prend son élan.
    e.dir = m.joueur.x > e.x ? 1 : -1;
    if (e.x < gauche || e.x > droite) e.x += e.dir * DRAISINE.vitesse;
    else if (e.t > 20) passer(e, 'elan');
  } else if (e.etat === 'elan') {
    // Sous une poutre on ne peut pas sauter : elle attend qu'elle soit passée.
    if (e.t >= DRAISINE.elan && !m.tirs.some((t) => t.type === 'poutre')) passer(e, 'charge');
  } else if (e.etat === 'charge') {
    e.x += e.dir * DRAISINE.charge;
    if (e.dir > 0 ? e.x < droite : e.x > gauche) return;
    e.x = e.dir > 0 ? droite : gauche;
    passer(e, 'pose');
  } else if (e.etat === 'pose') {
    if (e.t < DRAISINE.freine) return;
    e.dir = m.joueur.x > e.x ? 1 : -1;
    passer(e, 'canon');
  } else {
    const pas = e.t - DRAISINE.ecart;
    if (pas >= 0 && pas % DRAISINE.ecart === 0 && pas < DRAISINE.ecart * DRAISINE.rafale)
      cracherPois(m, e, 24, 36);
    if (e.t >= DRAISINE.ecart * DRAISINE.rafale + DRAISINE.repos) passer(e, 'elan');
  }
}

function avancerChauffeur(m: Monde, e: Ennemi): void {
  if (e.etat !== 'lance') return approcher(m, e, CHAUFFEUR);
  if (e.t === CHAUFFEUR.visee && m.fin === 0)
    // Un sur le héros, un entre eux deux : reculer suffit.
    for (const ecart of [0, -85 * e.dir]) {
      const { elan, gravite } = CHAUFFEUR;
      lancer(m, 'charbon', e.x + e.dir * 26, e.y - 26, m.joueur.x + ecart, elan, gravite);
    }
  if (e.t >= CHAUFFEUR.visee + 20) passer(e, 'marche');
}

/** Un tir en cloche qui retombe exactement sur `cible`, marquée au sol. */
export function lancer(
  m: Monde,
  type:
    | 'boulet'
    | 'bulbe'
    | 'fleuron'
    | 'pioche'
    | 'cube'
    | 'braise'
    | 'echalote'
    | 'meteore'
    | 'charbon'
    | 'boulet-fer'
    | 'gousse'
    | 'soupe'
    | 'bombe'
    | 'meteorite'
    | 'encre'
    | 'grenade'
    | 'perle'
    | 'coquille'
    | 'crachat'
    | 'vinaigre'
    | 'pointe'
    | 'cornichon'
    | 'feuille'
    | 'goudron'
    | 'etoile'
    | 'pousse'
    | 'boulon'
    | 'caillou'
    | 'or'
    | 'venin'
    | 'crouton'
    | 'potion'
    | 'cle'
    | 'petit-chou'
    | 'petard'
    | 'tarte'
    | 'noyau'
    | 'haltere'
    | 'fourche'
    | 'botte-foin'
    | 'moisi'
    | 'goutte'
    | 'boule-neige'
    | 'canette'
    | 'sauce',
  x: number,
  y: number,
  cible: number,
  elan: number,
  g: number,
): void {
  const vy = -elan;
  const duree = (-vy + Math.sqrt(vy * vy + 2 * g * (SOL - 2 - y))) / g;
  ajouterTir(m, {
    type,
    ami: false,
    x,
    y,
    vx: (cible - x) / duree,
    vy,
    g,
    reste: 400,
    cible,
  });
  m.evenements.push({ type: 'tirEnnemi', quoi: type, x, y });
}
