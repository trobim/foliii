import { trouverBoss } from './boss';
import { avantFlamme, boule, avantPresse, sousPresse, tapisSous } from './pieges';
import { enBoule, rayon } from './legumesEspace';
import { morsure } from './bossEnPlus';
import { phare } from './bossNeon';
import { bande } from './bossPyramides';
import { chuteFusee } from './legumesFete';
import {
  ATTAQUES,
  BALLES,
  CAGE,
  CERCEAU,
  COMMANDANT,
  COU,
  DIFFICULTES,
  ENNEMIS,
  HERSE,
  NACELLE,
  MURENE,
  PINCE,
  PRESSE,
  REINE,
  SOL,
} from './reglages';
import { enVol } from './vol';
import type { Commande, Monde, Tir } from './types';
import { RIEN } from './types';

/**
 * Un joueur robot tout simple : il sert aux tests (le niveau se finit-il avec chaque héros ?) et
 * à la démonstration. Il ne triche pas : il ne rend que des boutons.
 */
export function robot(m: Monde): Commande {
  if (enVol(m)) return pilote(m);
  const j = m.joueur;
  const c: Commande = { ...RIEN };
  const court = j.heros === 'mimou' && !j.fusil;
  const cibles = m.ennemis
    .filter((e) => e.vie > 0 && e.x < m.camera + m.largeurVue + 10)
    // Hors d'une arène, on oublie ce qui sort de l'écran par la gauche.
    .filter((e) => e.x > m.camera + (m.arene ? -10 : 24))
    // Le feu de Mimou n'atteint pas ce qui est perché tout là-haut.
    .filter((e) => !court || j.y - e.y < 156)
    .sort((a, b) => Math.abs(a.x - j.x) - Math.abs(b.x - j.x));
  const cible = cibles[0];
  const saute = (): void => {
    c.saut = !m.avant.saut || (j.vy < 0 && !j.auSol);
  };
  if (j.rage >= 100 && (cibles.length > 2 || trouverBoss(m))) c.solo = !m.avant.solo;
  if (!cible) {
    c.droite = true;
  } else {
    const ecart = cible.x - j.x;
    const face = ecart > 0 ? 1 : -1;
    // Les flammes ne portent pas loin.
    const loin =
      // Un coffre qui dort ne se réveille que de près.
      (j.fusil === 'flammes' ||
        j.fusil === 'vapeur' ||
        court ||
        (cible.type === 'mimic' && cible.etat === 'marche')) &&
      !ENNEMIS[cible.type].boss
        ? 60
        : ENNEMIS[cible.type].boss
          ? court
            ? 110
            : 200
          : cible.type === 'tomate'
            ? 130
            : 95;
    if (Math.abs(ecart) > loin + 40) c[face > 0 ? 'droite' : 'gauche'] = true;
    else if (
      Math.abs(ecart) < loin - 30 &&
      j.x > m.camera + 50 &&
      j.x < m.camera + m.largeurVue - 50
    )
      c[face > 0 ? 'gauche' : 'droite'] = m.t % 40 < 26;
    if (j.dir !== face && !c.gauche && !c.droite) c[face > 0 ? 'droite' : 'gauche'] = true;
    c.tir = true;
    const dessus = j.y - cible.y;
    if (dessus > 40) {
      if (Math.abs(ecart) < 30) {
        c.haut = true;
        c.gauche = c.droite = false;
        if (ecart > 14) c.droite = true;
        if (ecart < -14) c.gauche = true;
      } else if (Math.abs(ecart) <= loin + 40) {
        c.haut = true;
        c[face > 0 ? 'droite' : 'gauche'] = true;
      } else saute();
    }
    // Perché, la cible en bas : on redescend à travers la plateforme.
    if (dessus < -40 && j.auSol && m.t % 30 === 0) {
      c.haut = false;
      c.bas = c.saut = true;
      c.gauche = c.droite = false;
    } else if (dessus < -30 && Math.abs(ecart) < 90) {
      // Une cible plus bas, tout près : on lui tire dessus.
      c.bas = true;
      if (Math.abs(ecart) < 24) c.gauche = c.droite = false;
      else c[face > 0 ? 'droite' : 'gauche'] = true;
    }
    if (cible.type === 'patate' && cible.etat === 'elan' && cible.t > 14) saute();
  }
  for (const e of m.ennemis) {
    const ecart = j.x - e.x;
    const vient = e.etat === 'charge' && !ENNEMIS[e.type].boss && ecart * e.dir > 0;
    if (vient && Math.abs(ecart) < 62) saute();
    // La terre tremble sous nos pattes, ou le ciel va nous tomber dessus : on file.
    const sous = e.etat === 'creuse' || e.etat === 'perce' || e.etat === 'remonte' || e.y < 0;
    const pique = e.type === 'artichaut' && ['charge', 'tombe'].includes(e.etat);
    if (pique && e.t > 40 && Math.abs(j.x - e.ancre!) < 84) {
      c.droite = j.x < m.camera + 100 || (j.x > e.ancre! && j.x < m.camera + m.largeurVue - 60);
      c.gauche = !c.droite;
    }
    if (sous && Math.abs(ecart) < 80) {
      c.droite = j.x < m.camera + 90 || (ecart > 0 && j.x < m.camera + m.largeurVue - 60);
      c.gauche = !c.droite;
    }
  }
  const boss = trouverBoss(m);
  // Le Roi Crabe va retomber sur nous : on file.
  if (
    boss &&
    ['pince', 'rhubarbe', 'baleine', 'sumo', 'robochou'].includes(boss.type) &&
    boss.etat === 'bond'
  ) {
    const la = boss.x + boss.vx * (PINCE.vol - boss.t);
    if (Math.abs(la - j.x) < 100) {
      const coin = la - m.camera < 112;
      c.droite = (coin && j.x > la - 40) || (j.x > la && j.x < m.camera + m.largeurVue - 60);
      c.gauche = !c.droite;
    }
  }
  // Il se tasse pour bondir : on ne reste pas collé à lui.
  if (
    boss &&
    ['rhubarbe', 'baleine', 'sumo', 'robochou'].includes(boss.type) &&
    boss.etat === 'elan'
  ) {
    if (Math.abs(boss.x - j.x) < 90) {
      c.droite = j.x < m.camera + 90 || (j.x > boss.x && j.x < m.camera + m.largeurVue - 60);
      c.gauche = !c.droite;
    }
  }
  // Le Commandant s'aligne : on nage au-dessus, ou on se laisse couler dessous.
  if (boss?.type === 'commandant' && boss.etat === 'charge' && boss.t > COMMANDANT.suit) {
    c.bas = false;
    if (boss.y > SOL - 90) c.saut = m.t % 6 === 0;
    else c.saut = false;
  }
  if (boss?.type === 'baudroie' && boss.etat === 'charge' && boss.t > ATTAQUES.suit) {
    c.bas = false;
    c.saut = boss.y > SOL - 90 && m.t % 6 === 0;
  }
  // L'Hélichou passe au ras des têtes : on garde les pattes par terre, et on sort de sa lumière.
  if (boss?.type === 'helichou' && boss.etat === 'charge' && boss.t > ATTAQUES.suit) c.saut = false;
  const rond = boss && phare(boss);
  const pend = boss?.type === 'araignee' && ['saute', 'tombe'].includes(boss.etat) ? boss.x : null;
  const fuir = rond?.fige ? rond.x : pend;
  if (fuir !== null && Math.abs(fuir - j.x) < (pend === null ? 56 : 84)) {
    c.droite = j.x < m.camera + 70 || (j.x > fuir && j.x < m.camera + m.largeurVue - 90);
    c.gauche = !c.droite;
  }
  // La murène vise : en bas on nage au-dessus, en haut on reste au fond.
  const ligne = boss && morsure(m, boss);
  if (ligne) {
    c.bas = false;
    if (ligne.y < SOL - 50) c.saut = false;
    else if (boss.t > MURENE.signal - 16) c.saut = m.t % 6 === 0;
  }
  // Le cou du Diplo va s'abattre : on recule.
  if (boss?.type === 'diplo' && boss.etat === 'frappe' && boss.x - j.x < COU.loin + 24) {
    c.gauche = true;
    c.droite = false;
  }
  // Le crocodile pleure : Mimou, qui se bat de près, recule pour voir venir ses larmes.
  if (court && boss?.type === 'croco' && boss.etat === 'lance' && boss.x - j.x < 240) {
    c.gauche = boss.x - j.x < 190;
    c.droite = false;
  }
  // La Reine Ptéro a pris sa ligne : on saute par-dessus au dernier moment, ou on reste en bas.
  if (boss?.type === 'reine' && boss.etat === 'charge' && boss.t > REINE.suit) {
    const part = REINE.suit + REINE.signal - boss.t;
    const avant = Math.max(0, part) + (boss.x - 52 - j.x) / REINE.charge;
    if (boss.y > SOL - 60) {
      if (avant < 14) saute();
      else c.saut = false;
    } else c.saut = false;
  }
  // La trouée du rideau de flèches se promène : on reste dessous, d'après la volée la plus basse.
  const volees = m.tirs.filter((t) => t.type === 'trait' && t.y < SOL - 46);
  if (volees.length > 0) {
    const { trouee } = volees.reduce((a, b) => (b.y > a.y ? b : a));
    c.droite = trouee! - j.x > 8;
    c.gauche = j.x - trouee! > 8;
    c.bas = false;
  }
  // La soupe va déborder : on monte sur un croûton, et on y reste.
  const croutons = m.plateformes.filter((p) => p.reste !== undefined);
  if (croutons.length > 0) {
    const milieu = (p: (typeof croutons)[number]): number => Math.abs(p.x + p.l / 2 - j.x);
    const p = croutons.reduce((a, b) => (milieu(b) < milieu(a) ? b : a));
    const but = p.x + p.l / 2;
    c.droite = but - j.x > 14;
    c.gauche = j.x - but > 14;
    c.bas = false;
    if (j.y > p.y && milieu(p) < p.l / 2 + 10) saute();
  }
  // Une herse ou une cage va tomber : on va au coin tranquille le plus proche.
  // Le sable bouillonne autour de nous : on va au coin tranquille le plus proche.
  const large = (t: Tir): number =>
    t.type === 'tentacule'
      ? 42
      : t.type === 'herse'
        ? HERSE.l / 2 + 12
        : t.type === 'cage' && t.reste <= CAGE.fige + CAGE.duree
          ? CAGE.l / 2 + 14
          : 0;
  const bouillons = m.tirs.filter((t) => large(t) > 0);
  if (bouillons.some((t) => Math.abs(t.x - j.x) < large(t) - 2)) {
    const fin = (boss?.x ?? m.camera + m.largeurVue) - 90;
    let calme = j.x;
    for (let d = 0; d < 300 && calme === j.x; d += 10)
      for (const x of [j.x - d, j.x + d])
        if (x > m.camera + 24 && x < fin && bouillons.every((b) => Math.abs(b.x - x) >= large(b)))
          calme = x;
    c.droite = calme > j.x;
    c.gauche = calme < j.x;
  }
  // L'énigme du sphinx : on court sur la bonne dalle, et on s'y tient.
  const bonnes = m.tirs.filter((t) => t.type === 'rune' && t.gros).map((t) => t.x);
  if (bonnes.length > 0) {
    const [but] = bonnes.sort((a, b) => Math.abs(a - j.x) - Math.abs(b - j.x));
    c.droite = but! - j.x > 12;
    c.gauche = j.x - but! > 12;
  }
  // Les pots tombent en file : on va là où ils sont déjà tombés.
  const pots = m.tirs.filter((t) => t.type === 'pot').map((t) => t.x);
  if (pots.length > 0 && pots.some((x) => Math.abs(x - j.x) < 40)) {
    const [g, d] = [Math.min(...pots), Math.max(...pots)];
    c.gauche = g > m.camera + 60;
    c.droite = !c.gauche && d < (boss?.x ?? 0) - 150;
  }
  for (const t of m.tirs) {
    if (
      t.ami ||
      t.type === 'rune' ||
      t.type === 'trait' ||
      t.type === 'mur' ||
      ['cerceau', 'nacelle', 'double', 'jongle'].includes(t.type) ||
      (t.type === 'pot' && pots.length > 0 && t.vy < 1)
    )
      continue;
    const dans = (t.attend ?? 0) + (t.x - j.x) / -t.vx;
    if (t.cible !== undefined && large(t) === 0) {
      if (
        (t.vy > 1 || ['geyser', 'faisceau', 'dard', 'machoire'].includes(t.type)) &&
        Math.abs(t.cible - j.x) < 42
      ) {
        c.droite = t.cible <= j.x;
        c.gauche = !c.droite;
      }
    } else if (['charbon', 'soupe', 'vinaigre', 'goudron'].includes(t.type)) {
      // Un charbon qui brûle par terre, sur le chemin.
      const devant = (t.x - j.x) * (c.droite ? 1 : c.gauche ? -1 : 0);
      if (devant > 0 && devant < 46) saute();
    } else if (dans > 0 && dans < 17 && Math.abs(t.y - (j.y - 25)) < 36) saute();
    else if (t.type === 'onde' && dans > 0 && dans < 15) saute();
  }
  for (const e of m.ennemis) {
    // Un rayon se prépare : on s'écarte de celui qui descend, on saute celui qui file en bas.
    const r = rayon(e);
    if (r?.vertical && Math.abs(r.x - j.x) < 44) {
      c.droite = j.x < m.camera + 70 || (r.x <= j.x && j.x < m.camera + m.largeurVue - 70);
      c.gauche = !c.droite;
    } else if (r && !r.vertical && (j.x - r.x) * e.dir > -20) {
      if (r.y < j.y - 54) c.saut = false;
      else if (r.y < j.y + 6 && r.avant < 14) saute();
    }
    if (enBoule(e) && (j.x - e.x) * e.vx > 0 && Math.abs(j.x - e.x) < 120) saute();
  }
  // On l'aspire : il court dans l'autre sens.
  if (m.vent > 0 && trouverBoss(m)) {
    c.gauche = true;
    c.droite = false;
  }
  // Une bouche d'air porte, mais on ne s'y arrête pas.
  const souffle = m.niveau.souffles?.find((x) => Math.abs(x - j.x) < 36);
  if (souffle !== undefined && !c.droite && !c.gauche) {
    c.droite = cible === undefined || cible.x > j.x;
    c.gauche = !c.droite;
  }
  // Le mur de lave arrive : on ne traîne pas.
  if (m.coulee !== null && j.x < m.niveau.coulee!.a && j.x - m.coulee < 200) {
    c.droite = true;
    c.gauche = false;
  }
  // Un jet de gaz : on attend qu'il s'éteigne, et on ne s'arrête jamais dessus.
  for (const f of [...(m.niveau.flammes ?? []), ...(m.niveau.barrieres ?? [])]) {
    const sens = c.droite ? 1 : c.gauche ? -1 : 0;
    const devant = (f.x - j.x) * (sens || 1);
    if (Math.abs(f.x - j.x) < 30 && avantFlamme(m, f) < 60) {
      c.droite = f.x <= j.x;
      c.gauche = !c.droite;
    } else if (sens !== 0 && devant > 0 && devant < 62 && avantFlamme(m, f) < 60)
      c.droite = c.gauche = false;
  }
  // Une presse : on ne passe que si elle vient de remonter.
  for (const p of m.niveau.presses ?? []) {
    const avant = avantPresse(m, p);
    const danger = avant < 70 && !(avant < 0 && sousPresse(avant) > 70);
    if (!danger || j.y < SOL - 60) continue;
    const devant = (p.x - j.x) * (c.droite ? 1 : c.gauche ? -1 : 0);
    if (Math.abs(p.x - j.x) < 48 && avant > 0) {
      c.droite = p.x <= j.x;
      c.gauche = !c.droite;
    } else if (devant > 0 && devant < 92) {
      c.droite = c.gauche = false;
      // Le tapis nous y mène : on marche à contresens.
      const v = tapisSous(m, j.x);
      if (v * (p.x - j.x) > 0) c[v > 0 ? 'gauche' : 'droite'] = true;
    }
  }
  // Une méduse s'allume, un chou-mine rougit : on s'écarte.
  for (const e of m.ennemis) {
    const pres =
      (e.type === 'meduse' && e.etat === 'elan') || (e.type === 'mine' && e.etat === 'gonfle');
    if (!pres || Math.abs(e.x - j.x) > 90) continue;
    c.gauche = j.x < e.x && j.x > m.camera + 50;
    c.droite = !c.gauche;
  }
  for (const t of m.tirs) {
    if (t.type !== 'presse' || t.reste < PRESSE.pose + PRESSE.monte) continue;
    if (Math.abs(t.x - j.x) > 60) continue;
    c.gauche = j.x > m.camera + 130 && (j.x < t.x || j.x > m.camera + m.largeurVue - 260);
    c.droite = !c.gauche;
  }
  // Un vautour a pris sa ligne : on quitte l'endroit qu'il vise.
  for (const e of m.ennemis)
    if (e.type === 'vautour' && ['elan', 'bond'].includes(e.etat) && e.ancre !== undefined)
      if (Math.abs(e.ancre - j.x) < 48) {
        c.droite = j.x < m.camera + 70 || (j.x >= e.ancre && j.x < m.camera + m.largeurVue - 70);
        c.gauche = !c.droite;
      }
  // Une gargouille a choisi où tomber : on s'en va.
  for (const e of m.ennemis)
    if (e.type === 'gargouille' && ['elan', 'bond'].includes(e.etat) && e.ancre !== undefined)
      if (Math.abs(e.ancre - j.x) < 48) {
        c.droite = j.x < m.camera + 70 || (j.x >= e.ancre && j.x < m.camera + m.largeurVue - 70);
        c.gauche = !c.droite;
      }
  // Le mur de feu : en bas on ne saute pas, en haut on saute juste à temps.
  for (const t of m.tirs) {
    if (t.type !== 'mur' || t.x < j.x - 30) continue;
    const dans = (t.attend ?? 0) + (t.x - j.x) / -t.vx;
    if (!t.gros) {
      if (dans < 46) c.saut = false;
    } else if (dans < 15) saute();
    else if (dans < 50) c.saut = false;
  }
  // Un cerceau en feu : en bas on saute dedans, en haut on passe dessous.
  for (const t of m.tirs) {
    if (t.type !== 'cerceau' || t.x < j.x - 30) continue;
    const dans = (t.x - j.x) / -t.vx;
    if (t.y > SOL - CERCEAU.haut + 10 && dans < 13) saute();
    else if (dans < 40) c.saut = false;
  }
  // Une nacelle va passer sur nous : on saute par-dessus.
  const roue = trouverBoss(m);
  for (const t of m.tirs) {
    if (t.type !== 'nacelle' || !roue) continue;
    const vient = [4, 8, 12].some((d) => {
      const [loin, a] = [t.large! + NACELLE.v * d, t.phase! + NACELLE.tour * (t.sens ?? 1) * d];
      const [x, y] = [roue.x + Math.cos(a) * loin, SOL - NACELLE.centre + Math.sin(a) * loin];
      return Math.abs(x - j.x) < 30 && y > j.y - 58 && y < j.y + 10;
    });
    if (vient) saute();
  }
  // Les pétards du clown rebondissent : on choisit où aller en regardant où ils seront.
  const jongles = m.tirs.filter((t) => t.type === 'jongle' && Math.abs(t.x - j.x) < 150);
  if (jongles.length > 0) {
    const allure = DIFFICULTES[m.difficulte].tirs;
    const pris = (v: number, bond: boolean): boolean =>
      jongles.some((t) => {
        let [y, vy] = [t.y, t.vy];
        for (let d = 1; d < (bond ? 46 : 26); d++) {
          vy += t.g;
          y += vy;
          if (y > SOL - 15) {
            y = SOL - 15;
            vy = -(t.gros ? BALLES.grand : BALLES.petit) * allure;
          }
          const pattes = Math.min(SOL, j.y + (bond ? -6.9 : j.vy) * d + 0.16 * d * d);
          if (Math.abs(t.x + t.vx * d - j.x - v * d) < 26 && y > pattes - 62 && y < pattes + 12)
            return true;
        }
        return false;
      });
    const v = c.droite ? 2.2 : c.gauche ? -2.2 : 0;
    if (!pris(v, false)) c.saut = false;
    else if (j.auSol && !pris(v, true)) saute();
    else if (!pris(0, false)) c.droite = c.gauche = false;
    else {
      c.gauche = !pris(-2.2, false) || pris(2.2, false);
      c.droite = !c.gauche;
    }
  }
  // Notre double nous suit : on ne s'arrête jamais, et on saute par-dessus lui en revenant.
  const double = m.tirs.find((t) => t.type === 'double');
  if (double && roue) {
    const [g, d] = [m.camera + 50, roue.x - 130];
    const vaADroite = double.reste % 200 < 100;
    c.droite = vaADroite ? j.x < d : j.x < g;
    c.gauche = !c.droite;
    const chemin = double.trace ?? [];
    for (let k = 0; k < 26 && k < chemin.length; k += 2)
      if (Math.abs(chemin[k]! - j.x) < 34 && chemin[k + 1]! > j.y - 40) saute();
  }
  // Un piment-fusée a choisi où tomber : on s'en va.
  for (const e of m.ennemis) {
    const la = chuteFusee(e);
    if (!la || Math.abs(la.x - j.x) > 52) continue;
    c.droite = j.x < m.camera + 70 || (j.x >= la.x && j.x < m.camera + m.largeurVue - 70);
    c.gauche = !c.droite;
  }
  // Le comte plonge sur l'endroit où l'on était.
  if (roue?.type === 'comte' && roue.etat === 'charge' && roue.ancre !== undefined)
    if (Math.abs(roue.ancre - j.x) < 110) {
      c.gauche = roue.ancre - m.camera > 150 && j.x <= roue.ancre + 20;
      c.droite = !c.gauche;
    }
  // Un scarabée fonce : on saute par-dessus.
  for (const e of m.ennemis)
    if (e.type === 'scarabee' && e.etat === 'bond' && (j.x - e.x) * e.dir > 0)
      if (Math.abs(j.x - e.x) < 66) saute();
  // Une boule à pics se balance devant : on attend qu'elle remonte.
  for (const b of m.niveau.balanciers ?? []) {
    if (Math.abs(b.x - j.x) > 230) continue;
    const touche = (v: number): boolean =>
      [0, 6, 12, 18, 24, 30].some((d) => {
        const p = boule(b, m.t + d);
        return Math.abs(p.x - (j.x + v * d)) < 36 && Math.abs(p.y - j.y + 24) < 46;
      });
    const v = c.droite ? 2.2 : c.gauche ? -2.2 : 0;
    if (!touche(v)) continue;
    c.droite = c.gauche = false;
    if (touche(0)) c[touche(-2.2) ? 'droite' : 'gauche'] = true;
  }
  // La bandelette va claquer : on saute juste avant.
  const claque = boss && bande(m, boss);
  if (claque && claque.avant < 40) {
    if (claque.avant < 9) saute();
    else c.saut = false;
  }
  // Un obstacle devant : on saute, en tirant dessus.
  if (m.obstacles.some((o) => o.x > j.x && o.x - j.x < 60 && j.y > SOL - o.h)) {
    c.tir = true;
    if (c.droite) saute();
  }
  if (m.niveau.boue.some((b) => j.x > b.x - 20 && j.x < b.x + b.l) && c.droite) saute();
  // Une poutre arrive au-dessus du toit : on garde les pattes par terre.
  const poutre = m.tirs.some(
    (t) => t.type === 'poutre' && t.x > j.x - 110 && t.x - j.x < 380 && t.reste < 20,
  );
  if (poutre && j.auSol) c.saut = false;
  return c;
}

/** En avion : il se met à la hauteur d'un légume et tire, et s'écarte de ce qui arrive. */
function pilote(m: Monde): Commande {
  const j = m.joueur;
  const c: Commande = { ...RIEN, tir: true };
  if (j.rage >= 100 && m.ennemis.length > 1) c.solo = !m.avant.solo;
  const cible = m.ennemis
    .filter((e) => e.x > j.x + 30 && e.x < m.camera + m.largeurVue && e.y > 60)
    .sort((a, b) => a.x - b.x)[0];
  let but = cible ? cible.y + 4 : SOL - 90;
  const fonce = m.ennemis.find((e) => e.type === 'haricot' && ['elan', 'charge'].includes(e.etat));
  const tir = m.tirs.find((t) => !t.ami && Math.abs(t.x - j.x) < 110 && (j.x - t.x) * t.vx > 0);
  const danger = fonce ? fonce.y - 18 : tir?.y;
  if (danger !== undefined && Math.abs(danger - (j.y - 25)) < 62)
    but = danger > SOL - 110 ? danger - 50 : danger + 110;
  c.bas = but > j.y + 5;
  c.haut = but < j.y - 5;
  const place = m.camera + m.largeurVue * 0.24;
  c.droite = j.x < place - 8;
  c.gauche = j.x > place + 8;
  return c;
}
