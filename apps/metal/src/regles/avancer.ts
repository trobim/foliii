import {
  ATTAQUES,
  ARME,
  AIDE_PLATEFORME,
  AVION,
  AUBERGINE,
  BATTEUR,
  BOITE_HEROS,
  BOUE,
  BOULE,
  BOULET,
  BRASIER,
  BULBE,
  CHAMP,
  CHARBON,
  CONSERVE,
  CHUTE_MAX,
  DIFFICULTES,
  DUREE_BONUS,
  DUREE_KO,
  DUREE_VICTOIRE,
  ECROUS,
  DUREE_FUSIL,
  ENNEMIS,
  FUSIL_TOUS_LES,
  FUSEES,
  FUSILS,
  FLAMMECHE,
  FOLLETS,
  EAU,
  FAILLE,
  KRAKEN,
  TENTACULE,
  TORPILLE,
  EMEUTIER,
  FAISCEAU,
  BOULE_OR,
  AVALANCHE,
  BALLES,
  BALLE_RONDE,
  CAGE,
  CERCEAU,
  DOUBLE,
  FLAMME_BLEUE,
  HALTERE,
  HOMME,
  NACELLE,
  CHOU,
  COURONNE,
  CROUTON,
  HERSE,
  MALEFICE,
  MAREE,
  MUR,
  CUILLERE,
  DARD,
  GARDIEN,
  LARME,
  MACHOIRE,
  POT,
  RUNE,
  MISSILE,
  ROULANT,
  MONTURE,
  PTERO,
  ROCHER,
  TREX,
  ELAN,
  FONCE,
  FRIGO,
  GEL,
  GLACE,
  GEYSER,
  GLACON,
  GLISSE,
  GRAVITE,
  GROS_TIR,
  HEROS,
  INVINCIBLE_APRES_COUP,
  LAVE,
  MAIS,
  MIXEUR,
  EMPEREUR,
  MEMOIRE_SAUT,
  NUAGE,
  ONDE,
  ORBE,
  PLAFOND,
  SOUCOUPE,
  AIL,
  PIMENT,
  PIOCHE,
  STALACTITE,
  TONNEAU,
  POUTRE,
  PRESSE,
  RAGE,
  TAMPON,
  VAPEUR,
  ROI,
  ROQUETTE,
  SOIN_CAROTTE,
  SOL,
  TOLERANCE_BORD,
  TOMATE,
  VISEE,
} from './reglages';
import type { Fusil, TypeEnnemi } from './reglages';
import { frapperSol, trouverBoss } from './boss';
import { avancerEnnemi, boite, absent } from './ennemis';
import {
  borner,
  bouche,
  cranArme,
  fonce,
  glisse,
  hasard,
  mettreFusilDeCote,
  sortirFusilCadeau,
  tenue,
} from './monde';
import { enPierre } from './legumesChateau';
import { viserBond } from './bossFete';
import { enSelle, galoper } from './legumesDinos';
import { grandOuvert } from './bossEnPlus';
import { enBoule } from './legumesEspace';
import { sauterMine } from './legumesMer';
import { enVol, piloter } from './vol';
import { avancerPieges, ecraser, porte, tapisSous } from './pieges';
import type { Renfort } from './niveau';
import type { Bonus, Commande, Ennemi, Monde, Obstacle, Tir } from './types';

/**
 * Fait avancer le monde d'un pas (1/60 s). Règles pures : ni écran, ni son, ni heure, ni hasard
 * système. Le monde est modifié sur place (60 fois par seconde : pas de copie).
 */
export function avancer(m: Monde, c: Commande): void {
  m.evenements = [];
  m.t++;
  if (m.phase !== 'jeu') return;
  if (m.fin > 0) {
    avancerFin(m);
  } else {
    avancerJoueur(m, c);
    avancerNiveau(m);
    avancerPieges(m);
  }
  for (const e of m.ennemis) animer(m, e);
  avancerTirs(m);
  avancerBonus(m);
  // Un légume derrière l'écran est oublié ; un légume écrasé disparaît.
  m.ennemis = m.ennemis.filter((e) => e.vie > 0 && e.x > m.camera - 160);
  for (const o of m.obstacles) if (o.touche > 0) o.touche--;
  m.obstacles = m.obstacles.filter((o) => o.vie > 0);
  m.avant = { ...c };
}

/**
 * Un légume qui bouge va toujours à la même allure ; immobile, il se décide plus ou moins vite
 * selon la difficulté. Un boss ne se presse jamais : ses coups sont comptés pour qu'on les évite.
 */
function animer(m: Monde, e: Ennemi): void {
  const { hate } = DIFFICULTES[m.difficulte];
  const cale = e.pose && e.gele <= 0 && hate !== 0 && m.t % hate === 0;
  if (cale && hate < 0) return;
  const [x, y] = [e.x, e.y];
  avancerEnnemi(m, e);
  if (cale && !ENNEMIS[e.type].boss) avancerEnnemi(m, e);
  e.pose = Math.hypot(e.x - x, e.y - y) < 0.6;
}

function avancerFin(m: Monde): void {
  m.fin++;
  m.vent = 0;
  const j = m.joueur;
  if (j.ko) {
    j.vx *= 0.94;
    j.x += j.vx;
    tomber(m);
    if (m.fin > DUREE_KO) m.phase = 'perdu';
  } else {
    j.vx = 0;
    j.visee = 0;
    j.elan = 0;
    tomber(m);
    if (m.fin > DUREE_VICTOIRE) m.phase = 'gagne';
  }
}

// --- Le héros ---------------------------------------------------------------------------------

function avancerJoueur(m: Monde, c: Commande): void {
  const j = m.joueur;
  const reglage = HEROS[j.heros];
  if (j.invincible > 0) j.invincible--;
  if (j.bonus > 0) j.bonus--;
  if (j.resteFusil > 0 && --j.resteFusil === 0) sortirFusilCadeau(j);
  j.ecrous = Math.max(0, j.ecrous - ECROUS.fuite);
  if (j.palier > 0 && j.ecrous < ECROUS.paliers[j.palier - 1]! - ECROUS.marge) j.palier--;
  if (j.attenteTir > 0) j.attenteTir--;
  if (j.descend > 0) j.descend--;
  if (j.attenteElan > 0) j.attenteElan--;
  j.depuisTir++;

  if (enVol(m)) {
    piloter(m, c);
    agir(m, c);
    return;
  }
  if (j.avion > 0) j.avion = j.avion < AVION.part ? j.avion + 1 : 0;

  const sens = (c.droite ? 1 : 0) - (c.gauche ? 1 : 0);
  const dansLaBoue =
    j.auSol && j.y >= SOL && m.niveau.boue.some((b) => j.x > b.x + 8 && j.x < b.x + b.l - 8);
  const vitesse = sens * reglage.vitesse * (dansLaBoue ? BOUE.ralenti : 1);
  const surGlace =
    j.auSol && j.y >= SOL && (m.niveau.glace ?? []).some((g) => j.x > g.x && j.x < g.x + g.l);
  j.vx += (vitesse - j.vx) * (surGlace ? GLACE : j.auSol ? 0.35 : 0.2);
  if (sens !== 0) j.dir = sens > 0 ? 1 : -1;
  else if (Math.abs(j.vx) < 0.05) j.vx = 0;
  // En selle, il se retourne pour tirer derrière, puis regarde de nouveau devant lui.
  if (j.selle && sens === 0) j.dir = 1;
  j.visee = viser(m, c, sens);
  if (m.niveau.monture && j.x >= m.niveau.monture.a) j.descendu = true;
  if (enSelle(m)) galoper(m);
  else j.selle = false;
  if (j.elan > 0) avancerElan(m);

  const ressort = m.niveau.lave
    ? LAVE
    : m.niveau.trou === 'ciel'
      ? NUAGE
      : m.niveau.trou === 'espace'
        ? CHAMP
        : m.niveau.trou === 'faille'
          ? FAILLE
          : m.niveau.trou
            ? TAMPON
            : null;
  if (dansLaBoue && ressort) {
    blesser(m, 1, 0);
    j.elan = 0;
    j.vy = -ressort.rebond;
    j.auSol = false;
    j.enLair = TOLERANCE_BORD + 1;
    j.sautsFaits = 1;
    const { lave, trou } = m.niveau;
    const type = lave
      ? lave === 'soupe'
        ? 'soupe'
        : 'lave'
      : (
          {
            mer: 'plouf',
            ciel: 'nuage',
            espace: 'champ',
            faille: 'bulles',
            wagons: 'tampon',
          } as const
        )[trou!];
    m.evenements.push({ type, x: j.x, y: SOL });
  }
  // La boue pique un peu quand on y traîne ; en ressortir remet le compteur à zéro.
  j.boue = dansLaBoue && !ressort ? j.boue + 1 : 0;
  if (j.boue >= BOUE.delai) {
    j.boue = 0;
    blesser(m, 1, 0);
  }

  if (c.saut && !m.avant.saut) j.memoireSaut = MEMOIRE_SAUT;
  else if (j.memoireSaut > 0) j.memoireSaut--;
  if (j.memoireSaut > 0) sauter(m, c);

  const avantX = j.x;
  j.x +=
    j.vx +
    m.vent +
    (j.selle ? MONTURE.defile : 0) +
    (j.auSol && j.y >= SOL ? tapisSous(m, j.x) : 0);
  const surObstacle = (o: Obstacle): boolean => Math.abs(j.x - o.x) < (o.l + BOITE_HEROS.l) / 2 - 4;
  for (const o of m.obstacles)
    if (surObstacle(o) && j.y > SOL - o.h + 6) {
      const dehors = Math.abs(avantX - o.x) >= (o.l + BOITE_HEROS.l) / 2 - 5;
      if (dehors) {
        j.x = avantX;
        // Poussé par le vent contre une caisse, il garde l'élan pris dans l'autre sens.
        if (j.vx * (o.x - avantX) > 0) j.vx = 0;
      }
    }
  // Personne ne passe derrière un boss : il pousse le héros devant lui.
  const boss = trouverBoss(m);
  const passe =
    !boss ||
    enBoule(boss) ||
    (boss.y !== SOL &&
      !['empereur', 'commandant', 'reine', 'baudroie', 'genie', 'sorciere'].includes(boss.type)) ||
    // Le Commandant passe au-dessus, ou fonce : on file dessous ou dessus.
    (['commandant', 'reine', 'baudroie'].includes(boss.type) &&
      ['lance', 'charge', 'recule'].includes(boss.etat)) ||
    // Le maître ninja passe dans notre dos : on se retourne sur place.
    // Le crocodile nage sous le sable.
    (['sensei', 'croco'].includes(boss.type) && boss.etat === 'disparait') ||
    // La sorcière passe là-haut, sur son balai.
    (boss.type === 'sorciere' && boss.etat === 'rugit') ||
    (boss.type === 'comte' && boss.etat === 'charge') ||
    ['perce', 'pose', 'saute', 'tombe', 'remonte'].includes(boss.etat);
  const limite = passe ? Infinity : boss.x - ENNEMIS[boss.type].boss!.garde;
  // Il le repousse sans jamais le téléporter.
  const marge = j.selle ? MONTURE.marge : 22;
  // Au galop, on garde de quoi voir venir.
  const bord = j.selle
    ? Math.max(m.camera + m.largeurVue * MONTURE.devant, j.x - 5)
    : m.camera + m.largeurVue - marge;
  const droite = Math.min(bord, Math.max(limite, j.x - 7));
  j.x = borner(j.x, m.camera + marge, Math.max(m.camera + marge, droite));
  tomber(m);
  agir(m, c);
}

/** Le tir et le solo, à pied comme en avion. */
function agir(m: Monde, c: Commande): void {
  const j = m.joueur;
  const boss = trouverBoss(m);
  if (c.tir && j.attenteTir <= 0) tirer(m);
  // Le boss est sous terre ou dans les airs : le solo ne servirait à rien, on le garde.
  const perdu = boss !== undefined && (absent(boss) || enBoule(boss));
  if (c.solo && !m.avant.solo && j.rage >= RAGE.max && !perdu) soloDeGuitare(m);
}

/** L'angle du canon, exactement celui du stick ; sans stick, huit directions. */
function viser(m: Monde, c: Commande, sens: number): number {
  const j = m.joueur;
  const auSol = j.auSol && j.y >= SOL;
  if (c.angle !== null) {
    const x = Math.cos(c.angle);
    if (Math.abs(x) > VISEE.demiTour) j.dir = x > 0 ? 1 : -1;
    const a = Math.atan2(Math.sin(c.angle), x * j.dir);
    if (Math.abs(a) < VISEE.aPlat) return 0;
    return auSol ? Math.min(a, VISEE.auSol) : a;
  }
  if (c.haut) return sens !== 0 ? -VISEE.diagonale : VISEE.haut;
  if (!c.bas) return 0;
  if (auSol) return VISEE.auSol;
  return sens === 0 ? VISEE.bas : VISEE.diagonale;
}

function sauter(m: Monde, c: Commande): void {
  const j = m.joueur;
  const reglage = HEROS[j.heros];
  // Bas + saut, sans courir : on descend de la plateforme. En courant, on saute en visant en bas.
  if (c.bas && !c.gauche && !c.droite && j.auSol && j.y < SOL && !m.avant.saut) {
    j.descend = 12;
    j.memoireSaut = 0;
    j.auSol = false;
    j.enLair = TOLERANCE_BORD + 1;
    j.sautsFaits = 1;
    return;
  }
  // La glissade s'arrête quand on veut : on saute.
  if (glisse(j) && j.auSol) j.elan = 0;
  const duSol = j.auSol || (j.enLair <= TOLERANCE_BORD && j.sautsFaits === 0);
  if (!duSol && !m.avant.saut && sElancer(m, c)) return;
  if (!duSol && m.niveau.nage) return brasser(m);
  if (!duSol && j.sautsFaits >= reglage.sauts) return;
  if (!duSol && j.sautsFaits === 0) j.sautsFaits = 1; // tombé d'un bord : le premier saut est perdu
  if (!duSol && j.sautsFaits >= reglage.sauts) return;
  j.vy = -reglage.saut * (duSol ? 1 : 0.92);
  j.auSol = false;
  j.memoireSaut = 0;
  j.sautsFaits++;
  m.evenements.push({ type: 'saut', x: j.x, y: j.y, double: !duSol });
}

/** Une brasse : on remonte un peu, autant de fois qu'on veut. */
function brasser(m: Monde): void {
  const j = m.joueur;
  // Poupi plonge encore : sa brasse le relève.
  j.elan = 0;
  j.vy = Math.min(j.vy, -EAU.brasse);
  j.memoireSaut = 0;
  m.evenements.push({ type: 'saut', x: j.x, y: j.y, double: true });
}

/**
 * Mimou et Poupi n'ont qu'un saut : le deuxième appui, en l'air, lance leur élan. Tout près du sol,
 * l'appui est gardé pour resauter en touchant terre, comme avec les autres.
 */
function sElancer(m: Monde, c: Commande): boolean {
  const j = m.joueur;
  if (j.heros !== 'mimou' && j.heros !== 'poupi') return false;
  if (j.elanFait || j.attenteElan > 0) return false;
  if (j.vy > 0 && !surUnTrou(m) && solSous(m, j.y) - j.y < ELAN.bas) return false;
  j.sensElan = c.droite ? 1 : c.gauche ? -1 : j.dir;
  j.elan = j.heros === 'mimou' ? FONCE.duree + FONCE.reste : GLISSE.duree;
  j.elanFait = true;
  j.touchesElan = [];
  j.memoireSaut = 0;
  j.sautsFaits = 1;
  if (j.heros === 'poupi') j.vy = GLISSE.plonge;
  m.evenements.push({ type: 'elan', heros: j.heros, x: j.x, y: j.y });
  return true;
}

const surUnTrou = ({ niveau, joueur: j }: Monde): boolean =>
  niveau.boue.some((b) => j.x > b.x - 20 && j.x < b.x + b.l + 20);

/** L'élan mène le héros, et touche une fois chaque légume qu'il traverse. */
function avancerElan(m: Monde): void {
  const j = m.joueur;
  const mimou = j.heros === 'mimou';
  // Poupi plonge d'abord : sa glissade ne compte qu'à partir du sol.
  if (mimou || j.auSol) j.elan--;
  if (j.elan === 0) {
    j.attenteElan = mimou ? FONCE.repos : 0;
    return;
  }
  if (mimou && j.elan < FONCE.reste) return;
  j.vx = j.sensElan * (mimou ? FONCE.vitesse : GLISSE.vitesse);
  // Elle pique un peu vers les légumes, jamais vers un trou.
  if (mimou) j.vy = surUnTrou(m) ? 0 : FONCE.pique;
  for (const e of m.ennemis) {
    const { l, h } = boite(e);
    if (e.vie <= 0 || absent(e) || j.touchesElan.includes(e.id)) continue;
    if (
      Math.abs(e.x - j.x) > l / 2 + ELAN.portee ||
      e.y < j.y - BOITE_HEROS.h ||
      e.y - h > j.y + ELAN.dessous
    )
      continue;
    j.touchesElan.push(e.id);
    if (mimou) {
      enflammer(e);
      frapper(m, e, FONCE.degats);
    } else givrer(m, e, GLISSE.degats, GLISSE.gel);
    m.evenements.push({ type: 'impact', x: e.x, y: e.y - h / 2 });
  }
}

/** Le feu et la glace ne vont pas ensemble : l'un éteint l'autre. */
function enflammer(e: Ennemi): void {
  e.feu = BRASIER.feu;
  e.gele = 0;
}

/**
 * Un légume pris dans la glace ne fait plus rien, et Poupi peut monter dessus. Le premier coup ne
 * l'écrase jamais : il en fait un bloc. Un boss a trop chaud pour geler.
 */
function givrer(m: Monde, e: Ennemi, degats: number, gel: number): void {
  if (ENNEMIS[e.type].boss) return frapper(m, e, degats);
  const neuf = e.gele <= 0;
  frapper(m, e, neuf ? Math.min(degats, Math.max(0, e.vie - 1)) : degats);
  if (e.vie <= 0) return;
  if (neuf) m.evenements.push({ type: 'gele', x: e.x, y: e.y - ENNEMIS[e.type].h / 2 });
  e.gele = Math.max(e.gele, gel);
  e.feu = 0;
}

/** Le premier appui sous les pattes du héros : la terre, une plateforme, une caisse, un bloc. */
function solSous(m: Monde, avantY: number): number {
  const j = m.joueur;
  let sol = SOL;
  if (j.descend === 0) {
    for (const p of m.plateformes)
      if (porte(p) && j.x > p.x - 8 && j.x < p.x + p.l + 8 && avantY <= p.y + AIDE_PLATEFORME)
        sol = Math.min(sol, p.y);
    if (j.heros === 'poupi')
      for (const e of m.ennemis) {
        const { l, h } = boite(e);
        const haut = e.y - h - 3;
        if (e.gele > 0 && e.vie > 0 && Math.abs(j.x - e.x) < l / 2 + 12 && avantY <= haut + 4)
          sol = Math.min(sol, haut);
      }
  }
  for (const o of m.obstacles)
    if (Math.abs(j.x - o.x) < (o.l + BOITE_HEROS.l) / 2 - 4 && avantY <= SOL - o.h + 6)
      sol = Math.min(sol, SOL - o.h);
  return sol;
}

function tomber(m: Monde): void {
  const j = m.joueur;
  const avantY = j.y;
  const { gravite, nage } = m.niveau;
  // Lancée, Mimou ne tombe pas.
  const file = fonce(j) && j.elan >= FONCE.reste;
  if (!file) j.vy = Math.min(nage ? EAU.chute : CHUTE_MAX, j.vy + GRAVITE * (gravite ?? 1));
  j.y += j.vy;
  // Un nageur monte sans fin : il s'arrête sous la guitare et le score.
  const plafond = nage ? EAU.plafond : PLAFOND;
  if (gravite && j.y < plafond) {
    j.y = plafond;
    j.vy = 0;
  }
  const sol = j.vy >= 0 ? solSous(m, avantY) : SOL;
  if (j.y >= sol && j.vy >= 0) {
    if (!j.auSol && j.vy > 4) m.evenements.push({ type: 'atterrit', x: j.x, y: sol });
    j.y = sol;
    j.vy = 0;
    j.auSol = true;
    j.enLair = 0;
    j.sautsFaits = 0;
    j.elanFait = false;
  } else {
    j.auSol = false;
    j.enLair++;
  }
}

/**
 * D'où part le tir : du canon, ou d'avant s'il est déjà dans un légume ou une caisse, sinon le tir
 * naîtrait derrière et les traverserait. Une caisse que le canon dépasse par le haut ne gêne pas.
 */
function depart(m: Monde): { x: number; y: number } {
  const j = m.joueur;
  const canon = bouche(j);
  const arme = tenue(j);
  const [ex, ey] = [j.x + arme.x * j.dir, j.y + arme.y];
  const pris = (x: number, y: number): boolean =>
    m.obstacles.some(
      (o) => o.vie > 0 && canon.y >= SOL - o.h && y >= SOL - o.h && Math.abs(x - o.x) <= o.l / 2,
    ) ||
    m.ennemis.some((e) => {
      const { l, h } = boite(e);
      if (e.vie <= 0 || absent(e)) return false;
      return Math.abs(x - e.x) <= l / 2 && y >= e.y - h && y <= e.y;
    });
  for (let d = 0; d < arme.l; d += 4) {
    const [x, y] = [ex + ((canon.x - ex) * d) / arme.l, ey + ((canon.y - ey) * d) / arme.l];
    if (pris(x, y)) return { x, y };
  }
  return canon;
}

function tirer(m: Monde): void {
  const j = m.joueur;
  const reglage = HEROS[j.heros];
  const { x, y } = depart(m);
  const angle = j.visee;
  const cran = cranArme(j);
  // Une arme ramassée gagne aussi à être améliorée, sans jamais devenir une tondeuse à boss.
  const cadence = j.fusil
    ? FUSILS[j.fusil].cadence * (j.bonus > 0 ? 0.75 : 1) * 0.92 ** cran
    : (j.bonus > 0 ? reglage.cadenceBonus : reglage.cadence) *
      (cran >= ARME.rapide ? ARME.cadence : 1);
  j.attenteTir = Math.max(3, Math.round(cadence));
  j.depuisTir = 0;
  j.tirsFaits++;
  const gros = cran > 0 && j.tirsFaits % Math.max(2, GROS_TIR[j.heros].tous - cran + 1) === 0;
  const double = cran >= ARME.double && j.tirsFaits % 2 === 1;
  if (j.fusil) tirerFusil(m, j.fusil, x, y, angle);
  else if (j.heros === 'popcorn') {
    const eventail = j.bonus > 0 ? [-MAIS.eventail, 0, MAIS.eventail] : [0];
    if (double) eventail.push(ARME.ecart);
    for (const ecart of eventail) {
      const a = angle + ecart + (hasard(m) - 0.5) * 2 * MAIS.dispersion;
      ajouterTir(m, {
        type: 'mais',
        ami: true,
        x,
        y,
        vx: Math.cos(a) * MAIS.vitesse * j.dir,
        vy: Math.sin(a) * MAIS.vitesse,
        g: 0,
        reste: MAIS.duree,
        gros: gros && ecart === 0,
      });
    }
  } else if (j.heros === 'mimou') {
    for (const ecart of double ? [0, -ARME.ecart * 2] : [0]) {
      const a = angle + ecart + (hasard(m) - 0.5) * 2 * BRASIER.dispersion;
      ajouterTir(m, {
        type: 'brasier',
        ami: true,
        x,
        y,
        vx: Math.cos(a) * BRASIER.vitesse * j.dir + j.vx * 0.5,
        vy: Math.sin(a) * BRASIER.vitesse,
        g: 0,
        reste: enVol(m) ? BRASIER.enAvion : BRASIER.duree,
        gros: gros && ecart === 0,
        touches: [],
      });
    }
  } else if (j.heros === 'poupi') {
    // En avion, la boule part tout droit.
    const plat = enVol(m);
    for (const ecart of double ? [0, -ARME.ecart] : [0])
      ajouterTir(m, {
        type: 'boule',
        ami: true,
        x,
        y,
        vx: Math.cos(angle + ecart) * BOULE.vitesse * j.dir,
        vy: Math.sin(angle + ecart) * BOULE.vitesse - (plat ? 0 : BOULE.elan * Math.cos(angle)),
        g: plat ? 0 : BOULE.gravite,
        reste: BOULE.duree,
        // La boule géante roule à travers toute la file.
        ...(gros && ecart === 0 && { gros: true, roule: true, touches: [] }),
      });
  } else {
    for (const ecart of double ? [0, -ARME.ecart] : [0])
      ajouterTir(m, {
        type: 'roquette',
        ami: true,
        x,
        y,
        vx: Math.cos(angle + ecart) * ROQUETTE.vitesse * j.dir,
        vy: Math.sin(angle + ecart) * ROQUETTE.vitesse,
        g: 0,
        reste: ROQUETTE.duree,
        gros: gros && ecart === 0,
      });
    if (j.auSol && Math.abs(j.visee) < VISEE.recul) j.vx -= 1.2 * j.dir;
  }
  m.evenements.push({
    type: 'tir',
    heros: j.heros,
    fusil: j.fusil,
    ...bouche(j),
    angle: j.dir > 0 ? angle : Math.PI - angle,
  });
}

/** Celles dont le tir retombe. */
const CLOCHES: Partial<Record<Fusil, { gravite: number; elan: number }>> = {
  bulbes: BULBE,
  pioche: PIOCHE,
  canon: BOULET,
  conserve: CONSERVE,
};

/** Les armes ramassées tirent pareil avec les deux héros. */
function tirerFusil(m: Monde, fusil: Fusil, x: number, y: number, angle: number): void {
  const { dir } = m.joueur;
  const { vitesse, reste, eventail } = FUSILS[fusil];
  const cloche = CLOCHES[fusil];
  for (const ecart of eventail) {
    const a = angle + ecart + (fusil === 'flammes' ? (hasard(m) - 0.5) * 0.3 : 0);
    ajouterTir(m, {
      type: fusil === 'bulbes' ? 'bulbe' : fusil,
      ami: true,
      x,
      y,
      vx: Math.cos(a) * vitesse * dir,
      vy: Math.sin(a) * vitesse - (cloche?.elan ?? 0),
      g: cloche?.gravite ?? 0,
      reste,
      ...(traverse(fusil) && { touches: [] }),
    });
  }
}

const traverse = (type: Tir['type'] | Fusil): boolean =>
  type === 'flammes' ||
  type === 'brasier' ||
  type === 'couvercle' ||
  type === 'pioche' ||
  type === 'guitare' ||
  type === 'vapeur' ||
  type === 'canon' ||
  type === 'conserve' ||
  type === 'laser' ||
  type === 'harpon';

function soloDeGuitare(m: Monde): void {
  const j = m.joueur;
  j.rage = 0;
  j.invincible = Math.max(j.invincible, RAGE.invincible);
  // Les croûtons restent : sans eux, plus moyen d'échapper à la soupe.
  m.tirs = m.tirs.filter((t) => t.ami || t.type === 'crouton');
  m.evenements.push({ type: 'solo', x: j.x, y: j.y });
  for (const e of m.ennemis)
    if (e.vie > 0 && Math.abs(e.x - j.x) < RAGE.rayon) frapper(m, e, RAGE.degats, false);
}

/** `cote` : d'où vient le coup (le héros recule de l'autre côté), 0 = sans recul. */
export function blesser(m: Monde, degats: number, cote: number): void {
  const j = m.joueur;
  if (j.invincible > 0 || fonce(j) || j.ko || m.fin > 0) return;
  j.elan = 0;
  j.vie = Math.max(0, j.vie - degats * DIFFICULTES[m.difficulte].degats);
  j.invincible = INVINCIBLE_APRES_COUP;
  if (cote !== 0) {
    j.vx = cote > 0 ? -3.4 : 3.4;
    j.vy = -3;
    j.auSol = false;
  }
  if (j.vie > 0) {
    m.evenements.push({ type: 'aie', x: j.x, y: j.y });
    return;
  }
  j.ko = true;
  j.vy = -5;
  j.auSol = false;
  m.fin = 1;
  m.chutes++;
  m.evenements.push({ type: 'ko', x: j.x, y: j.y });
}

// --- Le niveau : caméra, apparitions, arènes ----------------------------------------------------

function avancerNiveau(m: Monde): void {
  const j = m.joueur;
  const { niveau } = m;
  // La caméra ne revient jamais en arrière et laisse voir ce qui arrive.
  let but = Math.min(j.x - m.largeurVue * 0.38, niveau.longueur - m.largeurVue);
  const prochaine = niveau.arenes[m.arenesFaites];
  if (prochaine) but = Math.min(but, prochaine.x);
  if (enVol(m)) m.camera = Math.min(m.camera + AVION.defile, niveau.longueur - m.largeurVue);
  else if (j.selle) m.camera += MONTURE.defile;
  else if (but > m.camera) m.camera += Math.min(6, (but - m.camera) * 0.12 + 0.05);
  if (m.camera > but && but > m.camera - 0.1) m.camera = but;

  while (true) {
    const a = niveau.apparitions[m.apparitionsFaites];
    if (!a || a.x > m.camera + m.largeurVue + 30) break;
    m.apparitionsFaites++;
    ajouterEnnemi(m, a.type, a.x, a.y);
  }

  // Un point de reprise se prend en le dépassant, hors combat bloqué.
  const suivante = niveau.reprises[m.reprise + 1];
  if (!m.arene && suivante !== undefined && j.x > suivante) {
    const bloque = prochaine !== undefined && prochaine.x < suivante;
    if (!bloque) {
      m.reprise++;
      m.evenements.push({ type: 'reprise' });
    }
  }

  if (!m.arene) {
    if (prochaine && m.camera >= prochaine.x - 0.5) {
      m.camera = prochaine.x;
      m.arene = {
        index: m.arenesFaites,
        vague: 0,
        t: 0,
        attendus: renforts(m, prochaine.vagues[0] ?? []),
      };
      m.evenements.push({ type: 'arene' });
    }
    return;
  }
  const arene = m.arene;
  arene.t++;
  const gauche = m.camera;
  arene.attendus = arene.attendus.filter((r) => {
    if (r.apres > arene.t) return true;
    if (r.cote === 'terre') {
      ajouterEnnemi(m, r.type, gauche + (r.place ?? 0.5) * m.largeurVue);
    } else if (r.cote === 'ciel') {
      ajouterEnnemi(m, r.type, gauche + (r.place ?? 0.5) * m.largeurVue, -20);
    } else {
      const x = r.cote === 'gauche' ? gauche - 24 : gauche + m.largeurVue + 24;
      const { boss } = ENNEMIS[r.type];
      const e = ajouterEnnemi(m, r.type, boss ? x + 70 : x);
      if (boss) {
        e.etat = 'arrive';
        m.evenements.push({ type: 'boss', quoi: r.type });
      }
    }
    return false;
  });
  if (arene.attendus.length > 0 || m.ennemis.some((e) => aBattre(m, e))) return;
  const vagues = niveau.arenes[arene.index]!.vagues;
  arene.vague++;
  arene.t = 0;
  const vague = vagues[arene.vague];
  if (vague) {
    arene.attendus = renforts(m, vague);
    return;
  }
  m.arene = null;
  m.arenesFaites++;
  if (m.arenesFaites < niveau.arenes.length) m.evenements.push({ type: 'avance' });
  else finirNiveau(m);
}

/** Tout ce qui reste éclate, et le héros fête ça. */
function finirNiveau(m: Monde): void {
  m.fin = 1;
  m.tirs = [];
  for (const autre of m.ennemis) {
    // Même ceux qui attendaient sous la terre.
    if (autre.etat === 'enterre') autre.etat = 'marche';
    frapper(m, autre, 999, false);
  }
  m.evenements.push({ type: 'victoire' });
}

/**
 * Pois, oignons et ails endormis ne bougent pas : dépassé sans être écrasé, ou trop loin devant, il est hors d'atteinte et
 * ne doit pas bloquer l'arène. Les autres légumes viennent toujours au contact.
 */
function aBattre(m: Monde, e: Ennemi): boolean {
  // Une mine se contourne : elle ne bloque jamais personne.
  if (e.vie <= 0 || e.type === 'mine') return false;
  const immobile = ['pois', 'oignon', 'oeuf'].includes(e.type) || e.etat === 'dort';
  return !immobile || (e.x > m.camera - 8 && e.x < m.camera + m.largeurVue);
}

/** Ceux qui nagent arrivent à mi-hauteur. */
const NAGEURS: readonly TypeEnnemi[] = ['requin', 'meduse', 'ballon', 'mine'];
const ALTITUDE_NAGE = 70;

/** La vague du niveau, et en difficile quelques légumes venus en plus. */
function renforts(m: Monde, vague: readonly Renfort[]): Renfort[] {
  const { renfortTousLes: n } = DIFFICULTES[m.difficulte];
  return vague.flatMap((r, i) => {
    if (n === 0 || i % n !== n - 1 || ENNEMIS[r.type].boss) return [r];
    const copain = { ...r, apres: r.apres + 45 };
    return [r, r.place === undefined ? copain : { ...copain, place: 1 - r.place }];
  });
}

export function ajouterEnnemi(m: Monde, type: TypeEnnemi, x: number, hauteur?: number): Ennemi {
  const pend = type === 'ail' || type === 'vampire';
  const altitude =
    type === 'piment'
      ? PIMENT.altitude
      : type === 'batteur'
        ? BATTEUR.altitude
        : type === 'soucoupe'
          ? SOUCOUPE.altitude
          : pend
            ? AIL.altitude
            : NAGEURS.includes(type)
              ? ALTITUDE_NAGE
              : type === 'ptero'
                ? PTERO.altitude
                : 0;
  const y = hauteur ?? (type === 'para' ? -20 : SOL - altitude);
  // Accroché au plafond, l'ail dort ; envoyé en renfort, il est bien réveillé.
  const dort = pend && hauteur !== undefined && hauteur > 0;
  const reglage = ENNEMIS[type];
  const { vie: normale, vieBoss } = DIFFICULTES[m.difficulte];
  const vie = Math.max(1, Math.round(reglage.vie * (reglage.boss ? vieBoss : normale)));
  const e: Ennemi = {
    id: m.prochainId++,
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    dir: x > m.joueur.x ? -1 : 1,
    vie,
    vieMax: vie,
    etat:
      type === 'matelot'
        ? 'balance'
        : type === 'zombie'
          ? 'enterre'
          : type === 'para'
            ? 'parachute'
            : dort
              ? 'dort'
              : type === 'mine' || (type === 'oeuf' && !m.arene)
                ? 'dort'
                : type === 'pois' || type === 'oignon'
                  ? 'attente'
                  : 'marche',
    t: 0,
    tour: 0,
    coups: 0,
    touche: 0,
    bouclier:
      { aubergine: AUBERGINE, emeutier: EMEUTIER, gardien: GARDIEN }[type as 'aubergine']
        ?.bouclier ?? (type === 'glacon' ? GLACON.glace : 0),
    gele: 0,
    pose: false,
    feu: 0,
  };
  m.ennemis.push(e);
  return e;
}

// --- Dégâts aux légumes -------------------------------------------------------------------------

/** Le frigo, porte ouverte, le mixeur sans couvercle et le chou qui a le tournis : c'est le moment de tirer. */
function ouvert(e: Ennemi): number {
  if (grandOuvert(e)) return ATTAQUES.ouvert;
  if (e.type === 'empereur') return e.etat === 'pose' ? EMPEREUR.tournisMal : 1;
  if (e.etat !== 'aspire' && e.etat !== 'lance') return 1;
  if (e.type === 'frigo') return FRIGO.porteOuverte;
  if (e.type === 'trex') return e.etat === 'aspire' ? TREX.gueuleOuverte : 1;
  if (e.type === 'kraken') return e.etat === 'aspire' ? KRAKEN.boucheOuverte : 1;
  return e.type === 'mixeur' ? MIXEUR.couvercleOuvert : 1;
}

/** Tous les points passent par ici : plus c'est dur, plus ça rapporte (demande de Fabio). */
function marquer(m: Monde, points: number): void {
  m.score += Math.round(points * DIFFICULTES[m.difficulte].points);
}

export function frapper(m: Monde, e: Ennemi, degats: number, rage = true): void {
  if (e.vie <= 0 || absent(e) || enBoule(e)) return;
  const j = m.joueur;
  // Le héros est tombé : ses derniers tirs ne gagnent plus la partie à sa place.
  if (j.ko && ENNEMIS[e.type].boss) return;
  e.vie -= degats * ouvert(e);
  e.touche = 6;
  if (rage && j.rage < RAGE.max) {
    j.rage = Math.min(RAGE.max, j.rage + degats * RAGE.parDegat);
    if (j.rage >= RAGE.max) m.evenements.push({ type: 'ragePleine' });
  }
  if (e.vie > 0) return;
  marquer(m, ENNEMIS[e.type].points);
  m.legumes++;
  m.evenements.push({ type: 'ecrase', quoi: e.type, x: e.x, y: e.y - ENNEMIS[e.type].h / 2 });
  if (ENNEMIS[e.type].boss) {
    return finirNiveau(m);
  }
  if (e.type === 'mine') sauterMine(m, e);
  if (e.type === 'tomate') souffler(m, e.x, e.y - 16, TOMATE.rayon * 0.8, TOMATE.degatsLegumes, e);
  lacherEcrous(m, e.x, e.y - 20, ENNEMIS[e.type].ecrous ?? 1);
  const { fusil } = ENNEMIS[e.type];
  m.sansFusil++;
  if (fusil && m.sansFusil >= FUSIL_TOUS_LES) {
    m.sansFusil = 0;
    ajouterBonus(m, fusil, e.x, e.y - 20, -0.8);
  }
  m.sansCarotte++;
  if (m.sansCarotte >= DIFFICULTES[m.difficulte].carotteTousLes) {
    m.sansCarotte = 0;
    ajouterBonus(m, 'carotte', e.x, e.y - 20, 0.8);
  }
}

/** Explosion qui abîme les légumes, les sacs et les caisses autour. */
export function souffler(
  m: Monde,
  x: number,
  y: number,
  rayon: number,
  degats: number,
  sauf?: Ennemi,
): void {
  for (const e of m.ennemis) {
    if (e === sauf || e.vie <= 0) continue;
    const { l, h } = boite(e);
    const dx = Math.max(0, Math.abs(e.x - x) - l / 2);
    const dy = Math.max(0, Math.abs(e.y - h / 2 - y) - h / 2);
    if (Math.hypot(dx, dy) < rayon) frapper(m, e, degats);
  }
  for (const o of m.obstacles)
    if (Math.abs(o.x - x) < rayon + o.l / 2 && y > SOL - o.h - rayon) abimer(m, o, degats);
}

export function abimer(m: Monde, o: Obstacle, degats: number): void {
  if (o.vie <= 0) return;
  o.vie -= degats;
  o.touche = 5;
  if (o.vie > 0) return;
  m.evenements.push({ type: 'casse', quoi: o.type, x: o.x, y: SOL - o.h / 2 });
  if (o.contenu) ajouterBonus(m, o.contenu, o.x, SOL - 24);
  if (o.type === 'caisse') lacherEcrous(m, o.x, SOL - 24, 2);
}

function ajouterBonus(m: Monde, type: Bonus['type'], x: number, y: number, vx = 0): void {
  m.bonus.push({ id: m.prochainId++, type, x, y, vx, vy: -4, t: 0 });
}

function lacherEcrous(m: Monde, x: number, y: number, nombre: number): void {
  for (let i = 0; i < nombre; i++)
    ajouterBonus(m, 'ecrou', x, y, (i - (nombre - 1) / 2) * 1.6 + (hasard(m) - 0.5) * 1.2);
}

function ramasserEcrou(m: Monde): void {
  const j = m.joueur;
  j.ecrous = Math.min(ECROUS.max, j.ecrous + 1);
  marquer(m, ECROUS.points);
  const suivant = ECROUS.paliers[j.palier];
  if (suivant === undefined || j.ecrous < suivant) return;
  j.palier++;
  m.evenements.push({ type: 'armePlus', x: j.x, y: j.y });
}

function avancerBonus(m: Monde): void {
  const j = m.joueur;
  m.bonus = m.bonus.filter((b) => {
    b.t++;
    // En avion, le butin flotte : on a le temps d'aller le chercher.
    b.vy = enVol(m) ? Math.min(0.5, b.vy + 0.25) : b.vy + 0.25 * (m.niveau.gravite ?? 1);
    b.y = Math.min(SOL, b.y + b.vy);
    b.x += b.vx + (b.y >= SOL ? tapisSous(m, b.x) : 0);
    b.vx *= b.y >= SOL ? 0.8 : 0.99;
    if (b.type === 'ecrou') {
      if (b.t > ECROUS.duree) return false;
      // Les écrous sont en métal, le héros aussi : ils viennent à lui.
      const [dx, dy] = [j.x - b.x, j.y - 20 - b.y];
      const d = Math.hypot(dx, dy);
      if (b.t > 18 && !j.ko && d < ECROUS.aimant && d > 1) {
        b.x += (dx / d) * 5;
        b.y += (dy / d) * 5;
        b.vy = 0;
      }
    }
    const proche = Math.abs(b.x - j.x) < 26 && b.y > j.y - 60 && b.y < j.y + 22;
    if (b.t > 15 && proche && m.fin === 0) {
      if (b.type === 'carotte') j.vie = Math.min(HEROS[j.heros].vie, j.vie + SOIN_CAROTTE);
      else if (b.type === 'mais') j.bonus = DUREE_BONUS;
      else if (b.type === 'ecrou') ramasserEcrou(m);
      else {
        mettreFusilDeCote(j);
        j.fusil = b.type;
        j.resteFusil = j.dureeFusil = DUREE_FUSIL;
        j.attenteTir = 0;
      }
      if (b.type !== 'ecrou') marquer(m, 50);
      m.evenements.push({ type: 'bonus', quoi: b.type, x: b.x, y: b.y - 12 });
      return false;
    }
    return b.x > m.camera - 40;
  });
}

// --- Les tirs -----------------------------------------------------------------------------------

/** Ceux dont la durée est réglée au pas près : ils gardent leur allure. */
const REGLES: readonly Tir['type'][] = [
  'geyser',
  'tentacule',
  'presse',
  'poutre',
  'stalactite',
  'faisceau',
  'dard',
  'machoire',
  'rune',
  'pot',
  'herse',
  'cage',
  'maree',
  'trait',
  'couronne',
  'double',
];

export function ajouterTir(m: Monde, tir: Omit<Tir, 'id'>): void {
  const t: Tir = { id: m.prochainId++, ...tir };
  const k = DIFFICULTES[m.difficulte].tirs;
  if (!t.ami && k !== 1 && !REGLES.includes(t.type)) {
    // Le même chemin, parcouru plus ou moins vite : il tombe toujours sur son repère.
    t.vx *= k;
    t.vy *= k;
    t.g *= k * k;
    if (t.rappel) t.rappel *= k * k;
    t.reste = Math.round(t.reste / k);
  }
  m.tirs.push(t);
}

function avancerTirs(m: Monde): void {
  // Les tirs ajoutés pendant la boucle (il n'y en a pas) ou retirés par un solo restent cohérents :
  // on parcourt une liste figée.
  const gardes: Tir[] = [];
  const liste = m.tirs;
  for (const t of liste) if (avancerTir(m, t)) gardes.push(t);
  m.tirs = m.fin > 0 && !m.joueur.ko ? gardes.filter((t) => t.ami) : gardes;
}

function avancerTir(m: Monde, t: Tir): boolean {
  if (t.type === 'roquette' || t.type === 'fusees') {
    const v = Math.hypot(t.vx, t.vy);
    const k = Math.min(ROQUETTE.vitesseMax, v + ROQUETTE.acceleration) / v;
    t.vx *= k;
    t.vy *= k;
  }
  if (t.type === 'cage' && t.reste > CAGE.fige + CAGE.duree) {
    // L'ombre suit le héros, sans jamais aller sous les pattes du boss.
    const but = borner(m.joueur.x, m.camera + 24, (trouverBoss(m)?.x ?? Infinity) - 70);
    t.x += borner(but - t.x, -CAGE.v, CAGE.v);
    t.cible = t.x;
  }
  const jet = JETS[t.type];
  if (jet) {
    const { duree, h } = jet;
    const l = t.large ?? jet.l;
    t.reste--;
    // Les dalles s'allument (et les herses tombent) ensemble : un seul son pour toutes.
    const deja =
      (t.type === 'rune' || t.type === 'herse') &&
      m.evenements.some((e) => 'quoi' in e && e.quoi === t.type);
    if (t.reste === duree && !deja)
      m.evenements.push({ type: 'tirEnnemi', quoi: t.type, x: t.x, y: SOL });
    // La bonne dalle de l'énigme ne brûle pas.
    if (t.reste <= duree && !t.gros && toucheHeros(m, t.x, SOL - h / 2, l / 2 - 3, h / 2))
      blesser(m, 1, Math.sign(t.x - m.joueur.x) || 1);
    return t.reste > 0;
  }
  if (t.type === 'presse') {
    ecraser(m, t.x, --t.reste - PRESSE.pose - PRESSE.monte);
    return t.reste > 0;
  }
  if (t.type === 'poutre') return avancerPoutre(m, t);
  if (t.type === 'mur') return avancerMur(m, t);
  if (t.type === 'couronne') return avancerCouronne(m, t);
  if (t.type === 'nacelle') return avancerNacelle(m, t);
  if (t.type === 'homme') return avancerHomme(m, t);
  if (t.type === 'double') return avancerDouble(m, t);
  if (t.type === 'cerceau') return avancerCerceau(m, t);
  // Le duel : l'étincelle d'abord, la balle ensuite.
  if (t.type === 'balle' && t.attend) {
    t.attend--;
    return trouverBoss(m) !== undefined;
  }
  // Une auto vide rebondit sur le bord de l'écran, et rentre au garage.
  if (t.type === 'auto') {
    if (t.vx < 0 && t.x < m.camera + 26) {
      t.vx *= -1;
      m.evenements.push({ type: 'tampon', x: t.x - 18, y: t.y });
    } else if (t.vx > 0 && t.x > (trouverBoss(m)?.x ?? 0) - 56) return false;
  }
  // Le pot du génie flotte encore : il ne tombe qu'à son tour.
  if (t.type === 'pot' && t.reste > POT_TOMBE) {
    if (--t.reste === POT_TOMBE) t.g = POT.gravite;
    return true;
  }
  if (t.type === 'boule-or') {
    if (t.vx < 0 && t.x < m.camera + BOULE_OR.r + 6) {
      t.vx *= -1;
      m.evenements.push({ type: 'frappe', x: t.x, y: SOL });
    } else if (t.vx > 0 && t.x > (trouverBoss(m)?.x ?? 0) - 50) return false;
  }
  // La cuillère redescend au bout de sa course, et revient dans le dos du héros.
  if (t.type === 'cuillere' && t.vx > 0) t.y = Math.min(SOL - CUILLERE.bas, t.y + 2.6);
  if (t.type === 'onde') {
    t.y = SOL - 3;
    // L'haltère vient de tomber : la terre gronde un peu avant de trembler.
    if (t.attend) return --t.attend >= 0;
  }
  // Le couvercle revient, et retape au passage.
  if (t.type === 'couvercle' && t.reste === FUSILS.couvercle.reste / 2) {
    t.vx *= -1;
    t.vy *= -1;
    t.touches = [];
  }
  if (t.type === 'chou-geant' && t.vie !== undefined && t.vie <= 0) {
    // Renvoyé : il repart en l'air, droit sur la catapulte.
    delete t.vie;
    const boss = trouverBoss(m);
    const [vx, g] = [6, 0.14];
    const duree = Math.max(6, ((boss?.x ?? t.x + 300) - t.x) / vx);
    const vy = (SOL - 44 - t.y) / duree - (g * duree) / 2;
    Object.assign(t, { ami: true, roule: false, vx, vy, g, reste: 200 });
    m.evenements.push({ type: 'explosion', x: t.x, y: t.y, rayon: 34 });
  }
  if (t.vie !== undefined && t.vie <= 0) return false;
  // Le crochet du capitaine va jusqu'au bord, puis rentre à la main.
  if (t.type === 'crochet') {
    if (t.vx < 0 && t.x < m.camera + 26) t.vx *= -1;
    else if (t.vx > 0 && t.x > (trouverBoss(m)?.x ?? 0) - 50) return false;
  }
  if (t.rappel) t.vx += t.rappel;
  // L'ancre du capitaine rentre au bout de sa chaîne.
  if (
    ['ancre', 'vinyle', 'cuillere', 'lasso'].includes(t.type) &&
    t.vx > 0 &&
    t.x > (trouverBoss(m)?.x ?? 0) - 50
  )
    return false;
  if (t.type === 'flammeche') tourner(t, m.joueur.x, m.joueur.y - 24, FLAMMECHE.virage);
  if (t.type === 'flamme-bleue') tourner(t, m.joueur.x, m.joueur.y - 24, FLAMME_BLEUE.virage);
  if (t.type === 'orbe') tourner(t, m.joueur.x, m.joueur.y - 24, ORBE.virage);
  if (t.type === 'torpille') tourner(t, m.joueur.x, m.joueur.y - 24, TORPILLE.virage);
  if (t.type === 'missile') tourner(t, m.joueur.x, m.joueur.y - 24, MISSILE.virage);
  if (t.type === 'follets') {
    const cible = plusProche(m, t);
    if (cible) tourner(t, cible.x, cible.y - ENNEMIS[cible.type].h / 2, FOLLETS.virage);
  }
  t.vy += t.g;
  t.x += t.vx;
  t.y += t.vy;
  // Son chemin ne dépend que de l'endroit : le même, facile ou difficile.
  if (t.type === 'malefice') t.y = onduler(t.x, t.phase ?? 0);
  t.reste--;
  if (t.reste <= 0) {
    if (explose(t)) exploser(m, t);
    return false;
  }
  if (t.x < m.camera - 30 || t.x > m.camera + m.largeurVue + 30 || t.y < -260) return false;

  const dansUnTrou = (): boolean =>
    m.niveau.trou !== undefined && m.niveau.boue.some((b) => t.x > b.x && t.x < b.x + b.l);
  const r =
    {
      tonneau: TONNEAU.r,
      rocher: ROCHER.r,
      'boule-or': BOULE_OR.r,
      'chou-geant': CHOU.r,
      'balle-ronde': BALLE_RONDE.r,
      avalanche: AVALANCHE.r,
    }[t.type as 'rocher'] ?? (roulant(t) ? ROULANT.r : 9);
  if (t.roule && t.y >= SOL - r) {
    if (!t.ami && dansUnTrou()) {
      const type = m.niveau.trou === 'mer' ? 'plouf' : 'impact';
      m.evenements.push({ type, x: t.x, y: SOL });
      return false;
    }
    t.y = SOL - r;
    // Le rebond suit la difficulté comme le reste du tir : toujours la même hauteur.
    const allure = t.ami ? 1 : DIFFICULTES[m.difficulte].tirs;
    t.vy =
      t.type === 'feu'
        ? -ROI.rebond
        : t.type === 'pneu' && t.gros
          ? -ROULANT.rebond * allure
          : t.type === 'larme'
            ? -(t.gros ? LARME.grand : LARME.petit) * allure
            : t.type === 'jongle'
              ? -(t.gros ? BALLES.grand : BALLES.petit) * allure
              : t.vy > 1.2
                ? -t.vy * 0.35
                : 0;
  }
  if (t.y >= SOL - 2) {
    if (explose(t)) exploser(m, t);
    else if (t.type === 'stalactite')
      m.evenements.push({ type: 'casse', quoi: 'pierre', x: t.x, y: SOL - 8 });
    else if (traverse(t.type) && t.type !== 'pioche') {
      if (t.type === 'conserve') {
        t.y = SOL - 6;
        t.vy = -CONSERVE.rebond;
        return true;
      }
      // Ils glissent au ras du sol au lieu de s'y enfoncer.
      t.y = SOL - 6;
      t.vy = 0;
      return true;
    } else if (['charbon', 'soupe', 'vinaigre', 'goudron'].includes(t.type)) {
      // Dans un trou entre deux wagons, il s'éteint sur la voie ; la soupe rejoint la soupe.
      const dansLaSoupe =
        m.niveau.lave === 'soupe' && m.niveau.boue.some((b) => t.x > b.x && t.x < b.x + b.l);
      if (dansUnTrou() || dansLaSoupe) return false;
      // Il reste à brûler là où il est tombé.
      m.evenements.push({ type: 'impact', x: t.x, y: SOL - 2 });
      Object.assign(t, { y: SOL - CHARBON.h, vx: 0, vy: 0, g: 0, reste: CHARBON.brule });
      delete t.cible;
      return true;
    } else if (t.type === 'trait') {
      // Tout un rideau se plante : une bouffée par flèche ferait un vacarme.
    } else if (estBombe(t)) {
      eclater(m, t);
      if (t.type === 'crouton') poserCrouton(m, t);
      // L'haltère fait trembler la terre des deux côtés.
      if (t.type === 'haltere')
        for (const sens of [-1, 1] as const) {
          frapperSol(m, t.x + sens * 24, sens);
          m.tirs.at(-1)!.attend = HALTERE.secousse;
        }
    } else m.evenements.push({ type: 'impact', x: t.x, y: SOL - 2 });
    return false;
  }
  // Sacs et caisses arrêtent tout ce qui vole bas (sauf les boulets, qui les pulvérisent).
  for (const o of m.obstacles) {
    if (o.vie <= 0 || Math.abs(t.x - o.x) > o.l / 2 || t.y < SOL - o.h) continue;
    if (t.ami && (traverse(t.type) || (t.gros === true && t.type === 'boule'))) {
      if (t.reste % 6 === 0) abimer(m, o, force(t).degats);
      continue;
    }
    if (
      [
        'crochet',
        'ancre',
        'vinyle',
        'cuillere',
        'boule-or',
        'chou-geant',
        'auto',
        'lasso',
      ].includes(t.type)
    )
      continue;
    if (t.type === 'tonneau') {
      abimer(m, o, 99);
      casserTonneau(m, t);
      return false;
    }
    if (t.type === 'onde' || (estBombe(t) && !t.ami)) {
      abimer(m, o, 99);
      continue;
    }
    if (explose(t)) exploser(m, t);
    else {
      if (t.ami) abimer(m, o, force(t).degats);
      m.evenements.push({ type: 'impact', x: t.x, y: t.y });
    }
    return false;
  }

  if (t.ami) {
    for (const o of m.tirs) {
      if (o.ami || !o.vie || o.vie <= 0) continue;
      const r =
        {
          tonneau: TONNEAU.r,
          'chou-geant': CHOU.r,
          'balle-ronde': BALLE_RONDE.r,
          avalanche: AVALANCHE.r + 4,
        }[o.type as 'tonneau'] ?? FLAMMECHE.r;
      if (Math.hypot(t.x - o.x, t.y - o.y) > r + 5 || t.touches?.includes(o.id)) continue;
      o.vie -= force(t).degats;
      m.evenements.push({ type: 'impact', x: t.x, y: t.y });
      if (o.vie <= 0 && o.type === 'tonneau') casserTonneau(m, o);
      if (explose(t)) exploser(m, t);
      if (!t.touches) return false;
      t.touches.push(o.id);
    }
    for (const e of m.ennemis) {
      const { l, h } = boite(e);
      if (e.vie <= 0 || absent(e) || e.x - l / 2 > m.camera + m.largeurVue) continue;
      if (Math.abs(t.x - e.x) > l / 2 + 4 || t.y < e.y - h - 4 || t.y > e.y + 2) continue;
      if (t.touches) {
        // Flammes et couvercle passent à travers tout, boucliers compris.
        if (t.touches.includes(e.id)) continue;
        t.touches.push(e.id);
        // Sauf la pierre d'une gargouille endormie, que rien n'abîme.
        if (enPierre(e)) {
          parer(m, e, t);
          continue;
        }
        if (t.type === 'boule') givrer(m, e, force(t).degats, BOULE.gel);
        else frapper(m, e, force(t).degats);
        if (t.type === 'brasier') enflammer(e);
        // La boîte repart en l'air vers le légume suivant.
        if (t.type === 'conserve') t.vy = -CONSERVE.rebond * 0.8;
        if (t.type === 'vapeur' && !ENNEMIS[e.type].boss) e.x += Math.sign(t.vx) * VAPEUR.pousse;
        m.evenements.push({ type: 'impact', x: t.x, y: t.y });
        continue;
      }
      if (parer(m, e, t)) return false;
      if (explose(t)) {
        frapper(m, e, force(t).degats - force(t).souffle);
        exploser(m, t);
      } else {
        if (t.type === 'boule') givrer(m, e, force(t).degats, BOULE.gel);
        else frapper(m, e, force(t).degats);
        if (t.type === 'givre' && !ENNEMIS[e.type].boss) e.gele = GEL;
        m.evenements.push({ type: 'impact', x: t.x, y: t.y });
      }
      return false;
    }
    return true;
  }
  if (t.type === 'stalactite')
    // Elle ne choisit pas son camp : attirer un légume dessous est une bonne idée.
    for (const e of m.ennemis) {
      const { l, h } = boite(e);
      if (ENNEMIS[e.type].boss || t.touches?.includes(e.id)) continue;
      if (Math.abs(t.x - e.x) > l / 2 + 8 || t.y < e.y - h || t.y > e.y + 20) continue;
      t.touches?.push(e.id);
      frapper(m, e, STALACTITE.degats, false);
    }
  const bombe = estBombe(t);
  const rayon = ['tonneau', 'rocher', 'balle-ronde', 'avalanche'].includes(t.type)
    ? TONNEAU.r - 2
    : t.type === 'boule-or' || t.type === 'chou-geant'
      ? BOULE_OR.r - 5
      : roulant(t)
        ? ROULANT.r - 3
        : bombe ||
            ['crochet', 'ancre', 'cuillere', 'malefice', 'auto', 'lasso', 'spore'].includes(t.type)
          ? 8
          : 4;
  const touche =
    t.type === 'onde'
      ? toucheHeros(m, t.x, SOL - ONDE.h / 2, 12, ONDE.h / 2)
      : ['charbon', 'soupe', 'vinaigre', 'goudron'].includes(t.type)
        ? toucheHeros(m, t.x, t.y, CHARBON.l, CHARBON.h)
        : toucheHeros(m, t.x, t.y, rayon, rayon);
  if (touche) {
    if (m.joueur.invincible > 0 || fonce(m.joueur)) return true;
    blesser(m, t.type === 'boulet' || t.type === 'fleuron' ? 2 : 1, -Math.sign(t.vx));
    if (bombe) m.evenements.push({ type: 'explosion', x: t.x, y: t.y, rayon: 30 });
    // Reçu sur la tête, le croûton finit au sol quand même : c'est l'abri contre la soupe.
    if (t.type === 'crouton') poserCrouton(m, t);
    return false;
  }
  return true;
}

/** Tourne la course d'un tir vers un point, d'au plus `virage` radians. */
function tourner(t: Tir, x: number, y: number, virage: number): void {
  const v = Math.hypot(t.vx, t.vy);
  const a = Math.atan2(t.vy, t.vx);
  const ecart = Math.atan2(y - t.y, x - t.x) - a;
  const b = a + borner(Math.atan2(Math.sin(ecart), Math.cos(ecart)), -virage, virage);
  t.vx = Math.cos(b) * v;
  t.vy = Math.sin(b) * v;
}

function plusProche(m: Monde, t: Tir): Ennemi | undefined {
  let [proche, d]: [Ennemi | undefined, number] = [undefined, FOLLETS.portee];
  for (const e of m.ennemis) {
    const l = Math.hypot(e.x - t.x, e.y - 20 - t.y);
    const vu = e.x > m.camera && e.x < m.camera + m.largeurVue;
    if (e.vie > 0 && !absent(e) && vu && l < d) [proche, d] = [e, l];
  }
  return proche;
}

function casserTonneau(m: Monde, t: Tir): void {
  m.evenements.push({ type: 'casse', quoi: 'caisse', x: t.x, y: t.y });
  lacherEcrous(m, t.x, t.y, 1);
}

/** Elle attend au bord de l'écran, puis balaie tout ce qui dépasse, légumes compris. */
function avancerPoutre(m: Monde, t: Tir): boolean {
  if (t.reste > 0) {
    t.reste--;
    t.x = m.camera + m.largeurVue + POUTRE.l / 2 + 10;
    return true;
  }
  t.x += t.vx;
  const [dl, dh] = [POUTRE.l / 2, POUTRE.h / 2];
  if (toucheHeros(m, t.x, t.y, dl, dh)) blesser(m, 1, 1);
  for (const e of m.ennemis) {
    const { l, h } = boite(e);
    if (ENNEMIS[e.type].boss || t.touches?.includes(e.id)) continue;
    if (Math.abs(t.x - e.x) > dl + l / 2 || t.y - dh > e.y || t.y + dh < e.y - h) continue;
    t.touches?.push(e.id);
    frapper(m, e, POUTRE.degats, false);
  }
  return t.x > m.camera - dl - 20;
}

/** Un mur de feu : il se dresse, puis avance jusqu'au bord. On passe par l'ouverture. */
function avancerMur(m: Monde, t: Tir): boolean {
  if (t.attend) {
    t.attend--;
    return true;
  }
  t.x += t.vx;
  for (const { haut, bas } of flammesDuMur(t))
    if (toucheHeros(m, t.x, SOL - (haut + bas) / 2, MUR.l / 2 - 5, (haut - bas) / 2))
      blesser(m, 1, 1);
  return t.x > m.camera - 30;
}
/** Ce qui brûle dans un mur, en hauteurs au-dessus du sol. */
export const flammesDuMur = (t: Tir): { bas: number; haut: number }[] =>
  t.gros
    ? [
        { bas: 0, haut: MUR.marche },
        { bas: MUR.haut, haut: SOL },
      ]
    : [{ bas: MUR.bas, haut: SOL }];

/** La couronne rebondit sur les murs, le plafond et le sol, puis rentre sans plus blesser. */
function avancerCouronne(m: Monde, t: Tir): boolean {
  const roi = trouverBoss(m);
  if (!roi) return false;
  const { v, retour, r } = COURONNE;
  if (--t.reste <= retour) {
    const [dx, dy] = [roi.x - t.x, roi.y - ENNEMIS[roi.type].h - t.y];
    const d = Math.hypot(dx, dy);
    if (d < 12 || t.reste < -200) return false;
    t.x += (dx / d) * v * 1.8;
    t.y += (dy / d) * v * 1.8;
    return true;
  }
  t.x += t.vx;
  t.y += t.vy;
  const [gauche, droite, haut, bas] = [m.camera + r, roi.x - 56, 40, SOL - r];
  const avant = [t.vx, t.vy];
  if (t.x < gauche) t.vx = Math.abs(t.vx);
  if (t.x > droite) t.vx = -Math.abs(t.vx);
  if (t.y < haut) t.vy = Math.abs(t.vy);
  if (t.y > bas) t.vy = -Math.abs(t.vy);
  if (avant[0] !== t.vx || avant[1] !== t.vy)
    m.evenements.push({ type: 'bouclier', x: t.x, y: t.y, casse: false });
  if (toucheHeros(m, t.x, t.y, r - 3, r - 4)) blesser(m, 1, -Math.sign(t.vx));
  return true;
}

/** Une nacelle s'éloigne en tournant autour de la grande roue. Sous le sol, elle ne touche rien. */
function avancerNacelle(m: Monde, t: Tir): boolean {
  if (!trouverBoss(m)) return false;
  t.large! += NACELLE.v;
  t.phase! += NACELLE.tour * (t.sens ?? 1);
  t.x = t.pivot! + Math.cos(t.phase!) * t.large!;
  t.y = SOL - NACELLE.centre + Math.sin(t.phase!) * t.large!;
  const { r } = NACELLE;
  if (t.y < SOL && toucheHeros(m, t.x, t.y, r, r)) blesser(m, 1, 1);
  return t.large! < t.pivot! - m.camera + 30;
}

/** L'homme-canon rebondit là où était le héros, puis rentre dans son canon. */
function avancerHomme(m: Monde, t: Tir): boolean {
  const canon = trouverBoss(m);
  if (!canon) return false;
  t.vy += t.g;
  t.x += t.vx;
  t.y += t.vy;
  if (toucheHeros(m, t.x, t.y, HOMME.r - 4, HOMME.r - 4)) blesser(m, 1, -Math.sign(t.vx));
  if (t.vy < 0 || t.y < SOL - HOMME.r) return --t.reste > 0;
  if (t.x > canon.x - 40) return false;
  t.y = SOL - HOMME.r;
  m.evenements.push({ type: 'frappe', x: t.x, y: SOL });
  t.attend = (t.attend ?? 1) - 1;
  viserBond(t, t.attend > 0 ? Math.min(m.joueur.x, canon.x - 100) : canon.x - 20);
  return true;
}

/** Le double refait le chemin du héros, `retard` pas plus tard. */
function avancerDouble(m: Monde, t: Tir): boolean {
  const j = m.joueur;
  t.trace!.push(j.x, j.y);
  if (t.trace!.length > DOUBLE.retard * 2) {
    const x = t.trace!.shift()!;
    if (Math.abs(x - t.x) > 0.2) t.vx = Math.sign(x - t.x);
    [t.x, t.y] = [x, t.trace!.shift()!];
    delete t.attend;
    // En l'air il ne touche pas : il suffit de sauter par-dessus lui.
    if (t.y >= SOL - 1 && toucheHeros(m, t.x, t.y - 22, 7, 14))
      blesser(m, 1, Math.sign(t.x - j.x) || 1);
  }
  return --t.reste > 0;
}

/** Un cerceau en feu : seul son bas brûle, et ses bords quand on arrive de travers. */
function avancerCerceau(m: Monde, t: Tir): boolean {
  t.x += t.vx;
  if (toucheHeros(m, t.x, t.y + CERCEAU.r, 7, 7)) blesser(m, 1, 1);
  return t.x > m.camera - 50;
}

/** La hauteur d'un sortilège à cet endroit. */
export const onduler = (x: number, phase: number): number =>
  SOL - MALEFICE.milieu + Math.sin(x / MALEFICE.onde + phase) * MALEFICE.haut;

/** Le croûton s'est posé : on peut monter dessus. */
function poserCrouton(m: Monde, t: Tir): void {
  const { l, h, reste } = CROUTON;
  m.plateformes.push({ x: t.x - l / 2, y: SOL - h, l, verre: false, casse: 0, reste });
}

/** Il reste tant de pas au pot du génie quand il se met à tomber. */
export const POT_TOMBE = 300;

/** Ce que fait un tir du héros, normal ou énorme. */
function force(t: Tir): { degats: number; souffle: number; rayon: number } {
  if (t.type === 'roquette') return t.gros ? GROS_TIR.chocolat : ROQUETTE;
  if (t.type === 'brasier')
    return { degats: t.gros ? GROS_TIR.mimou.degats : BRASIER.degats, souffle: 0, rayon: 0 };
  if (t.type === 'boule')
    return { degats: t.gros ? GROS_TIR.poupi.degats : BOULE.degats, souffle: 0, rayon: 0 };
  if (t.type === 'chou-geant') return { degats: CHOU.degats, souffle: 0, rayon: 0 };
  if (t.type === 'fusees') return { degats: FUSILS.fusees.degats, ...FUSEES };
  if (t.type === 'bulbe') return { degats: FUSILS.bulbes.degats, ...BULBE };
  if (['pois', 'givre', 'follets'].includes(t.type) || (t.type !== 'mais' && traverse(t.type)))
    return { degats: FUSILS[t.type as Fusil].degats, souffle: 0, rayon: 0 };
  return { degats: t.gros ? GROS_TIR.popcorn.degats : MAIS.degats, souffle: 0, rayon: 0 };
}

/** Roquettes et bulbes du héros : une explosion qui n'abîme que les légumes. */
const explose = (t: Tir): boolean => t.ami && ['roquette', 'bulbe', 'fusees'].includes(t.type);

const estBombe = (t: Tir): boolean =>
  [
    'boulet',
    'bulbe',
    'fleuron',
    'cube',
    'echalote',
    'meteore',
    'meteorite',
    'boulet-fer',
    'gousse',
    'bombe',
    'encre',
    'grenade',
    'perle',
    'torpille',
    'rocher',
    'coquille',
    'crachat',
    'pointe',
    'cornichon',
    'pousse',
    'missile',
    'boulon',
    'petit-roulant',
    'pneu',
    'bandelette',
    'caillou',
    'or',
    'pot',
    'larme',
    'venin',
    'crouton',
    'potion',
    'cle',
    'petit-chou',
    'petard',
    'tarte',
    'noyau',
    'haltere',
    'jongle',
    'fourche',
    'botte-foin',
    'moisi',
    'goutte',
    'boule-neige',
    'canette',
    'sauce',
  ].includes(t.type);

/** Les pois du métro et les pneus du dragster. */
const roulant = (t: Tir): boolean =>
  ['petit-roulant', 'pneu', 'bandelette', 'larme', 'jongle'].includes(t.type);
/** Un projecteur éclaire du plafond jusqu'au sol. */
const PISTE = { duree: FAISCEAU.duree, l: FAISCEAU.l, h: SOL };
/** Ce qui sort du sol (ou tombe droit) sur son repère, et ne bouge plus. */
const JETS: Partial<Record<Tir['type'], { duree: number; l: number; h: number }>> = {
  geyser: GEYSER,
  tentacule: TENTACULE,
  faisceau: PISTE,
  dard: DARD,
  machoire: MACHOIRE,
  rune: RUNE,
  herse: HERSE,
  cage: CAGE,
  maree: MAREE,
};

/** La chourave en boule et l'oignon dans sa conserve renvoient tout ; le couvercle de l'aubergine arrête un tir venu de face, sauf pendant qu'elle cogne. */
function parer(m: Monde, e: Ennemi, t: Tir): boolean {
  if (enBoule(e)) {
    m.evenements.push({ type: 'bouclier', x: t.x, y: t.y, casse: false });
    return true;
  }
  if (e.type === 'chourave' || e.type === 'ankylo' || e.type === 'soldat') {
    if (e.etat !== (e.type === 'soldat' ? 'elan' : 'charge') || explose(t)) return false;
    m.evenements.push({ type: 'bouclier', x: t.x, y: t.y, casse: false });
    return true;
  }
  // Une jarre fermée est dure comme la pierre, et une gargouille endormie est en pierre.
  if (enPierre(e) || (e.type === 'jarre' && e.etat === 'marche')) {
    m.evenements.push({ type: 'bouclier', x: t.x, y: t.y, casse: false });
    return true;
  }
  // L'agent essoufflé baisse son bouclier.
  if (e.bouclier <= 0 || e.etat === 'frappe') return false;
  if (e.type === 'emeutier' && e.etat === 'attente') return false;
  // La glace entoure le pois de tous les côtés ; le couvercle n'arrête que de face.
  if (e.type !== 'glacon' && (t.vx * e.dir >= -1 || t.y < e.y - ENNEMIS[e.type].h + 4))
    return false;
  e.bouclier -= force(t).degats;
  m.evenements.push({ type: 'bouclier', x: t.x, y: t.y, casse: e.bouclier <= 0 });
  return true;
}

function exploser(m: Monde, t: Tir): void {
  const { rayon, souffle } = force(t);
  m.evenements.push({ type: 'explosion', x: t.x, y: t.y, rayon });
  souffler(m, t.x, t.y, rayon, souffle);
}

function eclater(m: Monde, t: Tir): void {
  m.evenements.push({ type: 'explosion', x: t.x, y: SOL - 10, rayon: 34 });
  if (toucheHeros(m, t.x, SOL - 6, 24, 12))
    blesser(
      m,
      t.type === 'boulet' || t.type === 'fleuron' ? 2 : 1,
      Math.sign(t.x - m.joueur.x) || 1,
    );
}

/** Une boîte centrée en (x, y) touche-t-elle le héros ? La boîte du héros est un peu clémente. */
export function toucheHeros(m: Monde, x: number, y: number, dl: number, dh: number): boolean {
  const j = m.joueur;
  if (j.ko) return false;
  const l = BOITE_HEROS.l / 2 - 3;
  const h = (glisse(j) && j.auSol ? GLISSE.h : BOITE_HEROS.h) - 8;
  return Math.abs(x - j.x) < l + dl && y + dh > j.y - h && y - dh < j.y;
}
