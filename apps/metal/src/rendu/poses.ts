import type { Ennemi, TypeEnnemi } from '../regles';
import {
  BATTEUR,
  CANONNIER,
  CHEF,
  CRACHEUR,
  ENNEMIS,
  FOLLET,
  MECANO,
  KRAKEN,
  MIXEUR,
  ARTIFICIER,
  CHOUFLEUR,
  DIABLOTIN,
  APPRENTI,
  ARBALETRIER,
  CHAUVE,
  GARGOUILLE,
  MIMIC,
  PINCE,
  PLONGEUR,
  HELICO,
  GARDIEN,
  JARRE,
  MOMIE,
  OKRA,
  NINJA,
  ROBODIS,
  ROBOT,
  BOTTE,
  COWBOY,
  FOURCHEUR,
  SPOREUX,
  TASSE,
  BOULETTE,
  VISEUR,
  SOLDAT,
  OEUF,
  STEGO,
  TREX,
  TRICE,
} from '../regles';
import { POSES_FICHES } from './bossEnPlus';
import type { OptionsSprite } from './sprites';

/** Ce qui change dans le dessin d'un légume : sa pose, et un tremblement avant d'attaquer. */
export interface Pose {
  pose: string;
  dx?: number;
  dy?: number;
}
type PoseEnnemi = (e: Ennemi, o: OptionsSprite) => Pose;
const tremble = (e: Ennemi, force = 1): number => (e.t % 4 < 2 ? force : -force);
const pas = (e: Ennemi, rythme = 7): string => (Math.floor(e.t / rythme) % 2 ? 'b' : 'a');

/**
 * Les légumes du monde 2. Ils se tassent en marchant et avant de bondir (`o`), et montrent
 * toujours un signal avant d'attaquer.
 */
export const POSES: Partial<Record<TypeEnnemi, PoseEnnemi>> = {
  flibustier(e, o) {
    if (e.etat === 'charge') return { pose: 'attaque' };
    if (e.etat === 'elan') {
      o.echelleY = 0.88;
      return { pose: 'attaque', dx: tremble(e) };
    }
    if (e.etat === 'attente') return { pose: 'a' };
    if (e.t % 14 < 7) o.echelleY = 0.94;
    return { pose: pas(e) };
  },
  matelot(e, o) {
    if (e.etat === 'balance') return { pose: e.vx * e.dir > 1.5 ? 'balance-b' : 'balance' };
    if (e.etat === 'elan') {
      o.echelleY = 0.86;
      return { pose: 'a', dx: tremble(e) };
    }
    if (e.etat === 'marche' && e.t % 16 < 8) o.echelleY = 0.93;
    return { pose: 'a' };
  },
  zombie(e, o) {
    if (e.etat === 'sort') return { pose: 'sort', dx: tremble(e) };
    o.angle = Math.sin(e.t / 11) * 0.07;
    return { pose: pas(e, 12) };
  },
  vampire(e, o) {
    if (e.etat === 'dort') {
      // Pendue la tête en bas, les ailes repliées.
      // Retournée autour de ses pattes, elle remonte d'autant pour rester dans sa boîte.
      o.echelleY = -1;
      return { pose: 'attaque', dy: -ENNEMIS.vampire.h - 6 };
    }
    if (e.etat === 'elan') return { pose: 'attaque', dx: tremble(e, 2) };
    return { pose: e.etat === 'bond' ? 'attaque' : pas(e, 6) };
  },
  follet(e, o) {
    if (e.etat === 'disparait') {
      // Il s'éteint, puis se rallume de l'autre côté.
      const reste = e.t < FOLLET.eteint ? 1 - e.t / 14 : (e.t - FOLLET.eteint) / 14;
      o.echelleX = o.echelleY = Math.max(0.05, Math.min(1, reste));
      return { pose: 'b' };
    }
    if (e.etat === 'lance') return { pose: 'attaque', dx: e.t < FOLLET.visee ? tremble(e) : 0 };
    return { pose: pas(e, 8) };
  },
  canonnier(e, o) {
    if (e.etat === 'lance') {
      if (e.t >= CANONNIER.visee) return { pose: 'attaque', dx: -e.dir * 3 };
      return { pose: 'b', dx: tremble(e) };
    }
    if (e.vx !== 0 && e.t % 18 < 9) o.echelleY = 0.95;
    return { pose: e.vx === 0 ? 'a' : pas(e, 9) };
  },
  chef(e, o) {
    if (e.etat === 'lance') {
      if (e.t >= CHEF.visee) return { pose: 'attaque' };
      o.echelleY = 0.92;
      return { pose: 'b', dx: tremble(e) };
    }
    if (e.vx !== 0 && e.t % 16 < 8) o.echelleY = 0.95;
    return { pose: e.vx === 0 ? 'a' : pas(e, 8) };
  },
  soldat(e) {
    // Dans sa boîte, il tremble de plus en plus fort avant de sauter.
    if (e.etat === 'elan') return { pose: 'ferme', dx: tremble(e, e.t > SOLDAT.ferme / 2 ? 2 : 1) };
    if (e.etat === 'bond') return { pose: 'ferme' };
    return { pose: e.etat === 'attente' ? 'aie' : pas(e, 8) };
  },
  batteur(e) {
    if (e.etat === 'lance')
      return {
        pose: e.t < BATTEUR.visee ? 'attaque' : 'a',
        dx: e.t < BATTEUR.visee ? tremble(e) : 0,
      };
    return { pose: pas(e, 4) };
  },
  para(e, o) {
    if (e.etat === 'parachute') {
      o.angle = Math.sin(e.t / 22 + e.id) * 0.12;
      return { pose: 'parachute' };
    }
    if (e.etat === 'elan') {
      o.echelleY = 0.86;
      return { pose: 'a', dx: tremble(e) };
    }
    if (e.etat === 'attente') return { pose: 'aie' };
    return { pose: e.etat === 'bond' ? 'b' : pas(e, 6) };
  },
  haricot(e) {
    if (e.etat === 'pose') return { pose: 'freine' };
    return { pose: pas(e, 4), dx: e.etat === 'elan' ? tremble(e, 2) : 0 };
  },
  mecano(e, o) {
    if (e.etat === 'lance') {
      if (e.t >= MECANO.visee) return { pose: 'attaque' };
      o.echelleY = 0.93;
      return { pose: 'b', dx: tremble(e) };
    }
    if (e.vx !== 0 && e.t % 18 < 9) o.echelleY = 0.95;
    return { pose: e.vx === 0 ? 'a' : pas(e, 9) };
  },
  astro(e, o) {
    if (e.etat === 'elan') {
      o.echelleY = 0.86;
      return { pose: 'a', dx: tremble(e) };
    }
    if (e.etat === 'attente') return { pose: 'aie' };
    return { pose: e.etat === 'bond' || e.vy > 0 ? 'vole' : pas(e, 6) };
  },
  soucoupe(e, o) {
    o.angle = e.vx * 0.05;
    if (e.etat !== 'lance') return { pose: pas(e, 8) };
    o.angle = 0;
    return { pose: 'attaque', dx: tremble(e) };
  },
  requin(e, o) {
    o.angle = e.etat === 'marche' ? Math.sin(e.t / 9) * 0.06 : 0;
    // La gueule grande ouverte : il va foncer.
    if (e.etat === 'elan') return { pose: 'attaque', dx: tremble(e, 2) };
    return { pose: e.etat === 'bond' ? 'attaque' : pas(e, e.etat === 'pose' ? 14 : 7) };
  },
  plongeur(e, o) {
    if (e.etat === 'lance') return { pose: 'attaque', dx: e.t < PLONGEUR.visee ? tremble(e) : 0 };
    if (e.vx !== 0 && e.t % 18 < 9) o.echelleY = 0.95;
    return { pose: e.vx === 0 ? 'a' : pas(e, 9) };
  },
  meduse(e, o) {
    o.echelleY = 1 + Math.sin(e.t / 9) * 0.07;
    if (e.etat === 'elan') return { pose: 'attaque', dx: tremble(e) };
    if (e.etat === 'frappe') return { pose: 'attaque', dx: tremble(e, 3) };
    return { pose: pas(e, 12) };
  },
  crabe(e, o) {
    if (e.etat === 'bond') return { pose: 'attaque' };
    if (e.etat === 'elan') {
      o.echelleY = 0.84;
      return { pose: 'a', dx: tremble(e) };
    }
    return { pose: e.etat === 'marche' ? pas(e, 5) : 'a' };
  },
  ballon(e, o) {
    o.angle = Math.sin(e.t / 14) * 0.08;
    if (e.etat !== 'gonfle') return { pose: pas(e, 9) };
    o.echelleX = o.echelleY = 0.75 + Math.min(0.45, e.t / 90);
    return { pose: 'gonfle', dx: tremble(e) };
  },
  mine(e, o) {
    if (e.etat === 'gonfle') {
      o.echelleX = o.echelleY = 1 + (e.t % 10 < 5 ? 0.12 : 0) + e.t / 400;
      return { pose: e.t % 10 < 5 ? 'attaque' : 'a', dx: tremble(e) };
    }
    return { pose: e.etat === 'attente' ? 'a' : 'dort' };
  },
  raptor(e, o) {
    if (e.etat === 'elan') {
      o.echelleY = 0.9;
      return { pose: 'attaque', dx: tremble(e) };
    }
    if (e.etat === 'bond') return { pose: 'attaque' };
    return { pose: e.etat === 'marche' ? pas(e, 4) : 'a' };
  },
  ptero(e, o) {
    if (e.etat === 'elan') return { pose: 'attaque', dx: tremble(e, 2) };
    if (e.etat === 'bond') return { pose: 'attaque' };
    // Une seule paire d'ailes dessinée : elle bat en s'écrasant un peu.
    o.echelleY = 1 + Math.sin(e.t / 5) * 0.14;
    return { pose: pas(e, 8) };
  },
  oeuf(e, o) {
    if (e.etat === 'dort' || e.etat === 'marche') return { pose: 'dort' };
    if (e.etat === 'elan')
      return { pose: e.t > OEUF.eclosion / 2 ? 'a' : 'dort', dx: tremble(e, 2) };
    if (e.etat === 'attente') return { pose: 'attaque' };
    if (e.t < OEUF.visee) o.echelleX = 1.08;
    return { pose: 'attaque', dx: e.t < OEUF.visee ? tremble(e) : 0 };
  },
  ankylo(e, o) {
    if (e.etat === 'attente') return { pose: 'aie' };
    if (e.etat === 'frappe') {
      o.angle = -e.dir * 0.08;
      return { pose: 'b', dx: tremble(e) };
    }
    return { pose: pas(e, 9) };
  },
  cracheur(e, o) {
    if (e.etat === 'lance') {
      // La collerette s'ouvre d'un coup : c'est le signal.
      if (e.t < CRACHEUR.visee / 3) o.echelleY = 0.9;
      return {
        pose: e.t < CRACHEUR.visee / 3 ? 'a' : 'attaque',
        dx: e.t < CRACHEUR.visee ? tremble(e) : 0,
      };
    }
    if (e.vx !== 0 && e.t % 18 < 9) o.echelleY = 0.95;
    return { pose: e.vx === 0 ? 'a' : pas(e, 9) };
  },
  stego(e, o) {
    if (e.etat === 'lance') return { pose: 'attaque', dx: e.t < STEGO.visee ? tremble(e) : 0 };
    if (e.vx !== 0 && e.t % 20 < 10) o.echelleY = 0.96;
    return { pose: e.vx === 0 ? 'a' : pas(e, 10) };
  },
  robodis(e, o) {
    if (e.etat === 'lance') return { pose: 'attaque', dx: e.t < ROBODIS.visee ? tremble(e) : 0 };
    if (e.vx !== 0 && e.t % 12 < 6) o.echelleY = 0.95;
    return { pose: e.vx === 0 ? 'a' : pas(e, 5) };
  },
  ninja(e, o) {
    if (e.etat === 'lance') {
      const lancee = e.t >= NINJA.visee - 4;
      return { pose: lancee ? 'attaque' : 'a', dx: lancee ? 0 : tremble(e) };
    }
    if (e.etat === 'elan') {
      o.echelleY = 0.84;
      return { pose: 'a', dx: tremble(e) };
    }
    if (e.etat === 'bond') {
      // Il fait une galipette au-dessus du héros.
      o.angle = Math.sin(e.y / 40) * 0.5;
      return { pose: 'b' };
    }
    return { pose: e.vx === 0 ? 'a' : pas(e, 5) };
  },
  helico(e) {
    if (e.etat === 'lance') return { pose: 'attaque', dx: e.t < HELICO.visee ? tremble(e, 2) : 0 };
    return { pose: pas(e, 3) };
  },
  emeutier(e, o) {
    if (e.bouclier <= 0) return { pose: 'aie', dx: e.etat === 'elan' ? tremble(e) : 0 };
    if (e.etat === 'elan') {
      o.echelleY = 0.92;
      return { pose: 'attaque', dx: tremble(e, 2) };
    }
    if (e.etat === 'charge') return { pose: 'attaque' };
    // Essoufflé, il laisse pendre son bouclier.
    if (e.etat === 'attente') return { pose: 'b', dy: e.t % 24 < 12 ? 1 : 0 };
    return { pose: pas(e, 9) };
  },
  viseur(e) {
    if (e.etat !== 'canon') return { pose: 'a' };
    return { pose: e.t > VISEUR.suit + VISEUR.signal ? 'attaque' : 'b' };
  },
  skateur(e, o) {
    if (e.etat === 'elan') {
      o.echelleY = 0.9;
      return { pose: 'a', dx: tremble(e, 2) };
    }
    if (e.etat === 'charge') return { pose: pas(e, 4) };
    if (e.etat === 'pose') return { pose: 'attaque', dx: e.t < 14 ? tremble(e) : 0 };
    return { pose: pas(e, 9) };
  },
  momie(e, o) {
    if (e.etat === 'lance') {
      const lancee = e.t >= MOMIE.visee - 5;
      return { pose: lancee ? 'attaque' : 'a', dx: lancee ? 0 : tremble(e) };
    }
    if (e.vx !== 0 && e.t % 20 < 10) o.echelleY = 0.97;
    return { pose: e.vx === 0 ? 'a' : pas(e, 10) };
  },
  scarabee(e, o) {
    if (e.etat === 'elan') return { pose: 'attaque', dx: tremble(e, 2) };
    if (e.etat === 'bond') {
      o.angle = e.dir * 0.2;
      return { pose: 'attaque' };
    }
    o.echelleY = 1 + Math.sin(e.t / 3) * 0.06;
    return { pose: 'attaque' };
  },
  jarre(e, o) {
    if (e.etat === 'elan') {
      o.echelleY = 0.92 + (e.t / JARRE.elan) * 0.12;
      return { pose: e.t > JARRE.elan / 2 ? 'b' : 'a', dx: tremble(e, 2) };
    }
    if (e.etat === 'lance') return { pose: e.t >= JARRE.visee - 4 ? 'attaque' : 'b' };
    return { pose: 'a' };
  },
  okra(e) {
    if (e.etat === 'lance') return { pose: 'attaque', dx: e.t < OKRA.visee ? tremble(e) : 0 };
    return { pose: e.vx === 0 ? 'a' : pas(e, 7) };
  },
  vautour(e, o) {
    if (e.etat === 'elan') return { pose: 'a', dx: tremble(e, 2) };
    if (e.etat === 'bond') {
      o.angle = e.dir * 0.5;
      return { pose: 'attaque' };
    }
    // Le bec dans le sable, il tire pour se dégager.
    if (e.etat === 'pose') return { pose: 'aie', dx: tremble(e) };
    return { pose: pas(e, 8) };
  },
  gardien(e, o) {
    if (e.etat === 'frappe') {
      if (e.t < GARDIEN.visee) return { pose: 'attaque', dx: tremble(e, 2) };
      o.echelleY = 0.92;
      return { pose: 'attaque' };
    }
    if (e.bouclier <= 0 && e.touche > 0) return { pose: 'aie' };
    return { pose: e.vx === 0 ? 'a' : pas(e, 10) };
  },
  chevalier(e, o) {
    if (e.etat === 'elan') {
      o.echelleY = 0.92;
      return { pose: 'attaque', dx: tremble(e, 2) };
    }
    if (e.etat === 'charge') return { pose: 'attaque', dy: e.t % 10 < 5 ? 0 : -2 };
    // Essoufflé, il se plie en deux.
    if (e.etat === 'attente') {
      o.echelleY = 0.95 + Math.sin(e.t / 4) * 0.04;
      return { pose: 'a' };
    }
    return { pose: pas(e, 9) };
  },
  apprenti(e) {
    if (e.etat === 'lance') return { pose: 'attaque', dx: e.t < APPRENTI.visee ? tremble(e) : 0 };
    return { pose: e.vx === 0 ? 'a' : pas(e, 8) };
  },
  chauve(e, o) {
    // Les ailes repliées, elle tremble ; puis elle plonge.
    if (e.etat === 'elan') return { pose: 'a', dx: tremble(e, 2) };
    if (e.etat === 'bond') {
      o.angle = e.dir * (e.t < CHAUVE.duree / 2 ? 0.35 : -0.3);
      return { pose: 'attaque' };
    }
    return { pose: e.t % 14 < 7 ? 'b' : 'attaque' };
  },
  arbaletrier(e) {
    if (e.etat === 'lance')
      return { pose: 'attaque', dx: e.t < ARBALETRIER.visee ? tremble(e) : 0 };
    return { pose: e.vx === 0 ? 'a' : pas(e, 9) };
  },
  gargouille(e, o) {
    if (e.etat === 'elan') return { pose: 'b', dx: tremble(e, 2) };
    if (e.etat === 'bond') {
      o.angle = e.dir * 0.4;
      return { pose: 'attaque' };
    }
    if (e.etat === 'pose') return { pose: 'aie', dx: e.t > GARGOUILLE.pose - 12 ? tremble(e) : 0 };
    return { pose: e.vx === 0 ? 'a' : 'attaque' };
  },
  mimic(e, o) {
    if (e.etat === 'elan') {
      o.echelleY = 0.86 + (e.t / MIMIC.elan) * 0.2;
      return { pose: 'b', dx: tremble(e, 2) };
    }
    if (e.etat === 'bond') return { pose: 'attaque' };
    if (e.etat === 'attente') return { pose: 'b' };
    return { pose: 'a' };
  },
  autotampon(e) {
    if (e.etat === 'elan') return { pose: 'attaque', dx: tremble(e, 2) };
    if (e.etat === 'charge') return { pose: 'attaque', dy: e.t % 8 < 4 ? 0 : -1 };
    // Le moteur a calé : elle voit des étoiles.
    if (e.etat === 'attente') return { pose: 'aie', dx: tremble(e) };
    return { pose: pas(e, 7) };
  },
  choufleur(e, o) {
    if (e.etat === 'elan') {
      if (e.t < CHOUFLEUR.elan) return { pose: 'attaque', dx: tremble(e) };
      o.echelleY = 1.08;
    }
    return { pose: pas(e, 16) };
  },
  echassier(e, o) {
    if (e.etat === 'elan') {
      o.angle = -e.dir * Math.min(0.28, e.t / 80);
      return { pose: 'a' };
    }
    if (e.etat === 'bond') return { pose: 'attaque' };
    if (e.etat === 'attente') {
      o.angle = Math.sin(e.t / 5) * 0.16;
      return { pose: 'aie' };
    }
    return { pose: pas(e, 9) };
  },
  diablotin(e, o) {
    // Fermée, ce n'est qu'une boîte ; puis le couvercle tremble.
    if (e.etat === 'elan') return { pose: 'b', dx: tremble(e, 2) };
    if (e.etat === 'lance') {
      const sort = Math.max(0, 1 - e.t / 24);
      o.echelleY = 1 + Math.sin(e.t / 2.2) * 0.22 * sort;
      return { pose: e.t < DIABLOTIN.jaillit + 26 ? 'attaque' : 'a' };
    }
    return { pose: 'b' };
  },
  esprit(e, o) {
    if (e.etat === 'elan') return { pose: 'b', dx: tremble(e, 2) };
    if (e.etat === 'bond') {
      o.angle = e.dir * 0.3;
      return { pose: 'attaque' };
    }
    return { pose: e.etat === 'attente' ? 'aie' : 'a' };
  },
  artificier(e, o) {
    if (e.etat === 'elan') {
      o.echelleY = 0.94;
      return { pose: 'a', dx: tremble(e, 2) };
    }
    if (e.etat === 'saute') return { pose: 'attaque' };
    if (e.etat === 'bond') {
      // Il redescend la tête la première.
      o.echelleY = -1;
      return { pose: 'attaque', dy: -40 };
    }
    if (e.etat === 'pose') return { pose: 'aie', dx: e.t > ARTIFICIER.pose - 14 ? tremble(e) : 0 };
    return { pose: 'a', dy: e.vx !== 0 && e.t % 12 < 6 ? -2 : 0 };
  },
  robot(e, o) {
    if (e.etat === 'lance') return { pose: 'attaque', dx: e.t < ROBOT.visee ? tremble(e) : 0 };
    if (e.vx !== 0 && e.t % 20 < 10) o.echelleY = 0.95;
    return { pose: e.vx === 0 ? 'a' : pas(e, 10) };
  },
};

/** Ceux qui visent, lancent, puis soufflent. */
const lanceur =
  (visee: number): PoseEnnemi =>
  (e, o) => {
    if (e.etat === 'lance')
      return e.t < visee
        ? { pose: 'b', dx: tremble(e) }
        : { pose: e.t < visee + 18 ? 'attaque' : 'a' };
    if (e.vx !== 0 && e.t % 16 < 8) o.echelleY = 0.95;
    return { pose: e.vx === 0 ? 'a' : pas(e, 9) };
  };
/** Ceux qui grattent le sol, foncent, puis voient des étoiles. */
const fonceur: PoseEnnemi = (e) => {
  if (e.etat === 'elan') return { pose: 'attaque', dx: tremble(e, 2) };
  if (e.etat === 'charge') return { pose: 'attaque', dy: e.t % 8 < 4 ? 0 : -1 };
  return e.etat === 'attente' ? { pose: 'aie', dx: tremble(e) } : { pose: pas(e, 8) };
};
Object.assign(POSES, {
  fourcheur: lanceur(FOURCHEUR.visee),
  sporeux: lanceur(SPOREUX.visee),
  tasse: lanceur(TASSE.visee),
  cowboy: lanceur(COWBOY.visee),
  mineur: fonceur,
  skieur: fonceur,
  cavalier: fonceur,
  // Un tas de foin comme les autres… qui frémit.
  botte(e, o) {
    if (e.etat === 'elan') {
      o.echelleY = 0.84 + (e.t / BOTTE.elan) * 0.2;
      return { pose: 'b', dx: tremble(e, 2) };
    }
    if (e.etat === 'bond') return { pose: 'attaque' };
    return { pose: e.etat === 'attente' ? 'b' : 'a' };
  },
  fourchette(e, o) {
    if (e.etat === 'elan') {
      o.echelleY = 0.82;
      return { pose: 'b', dx: tremble(e, 2) };
    }
    if (e.etat === 'bond') return { pose: 'attaque' };
    if (e.etat === 'attente') {
      o.angle = Math.sin(e.t / 3) * 0.14;
      return { pose: 'aie' };
    }
    return { pose: 'a', dy: e.t % 20 < 10 ? 0 : -3 };
  },
  boulette(e, o) {
    if (e.etat === 'charge') return { pose: 'attaque' };
    if (e.etat === 'elan') return { pose: 'attaque', dx: tremble(e, 2) };
    if (e.etat === 'attente') return { pose: 'aie' };
    if (e.etat === 'lance')
      return e.t < BOULETTE.visee ? { pose: 'a', dx: tremble(e) } : { pose: 'b' };
    if (e.vx !== 0 && e.t % 16 < 8) o.echelleY = 0.95;
    return { pose: 'a' };
  },
} satisfies typeof POSES);

/** La pose de chaque boss du monde 2 ; `furieux` à moins de la moitié de sa vie. */
export const POSES_BOSS: Partial<Record<TypeEnnemi, (e: Ennemi, visee: boolean) => string>> = {
  ...POSES_FICHES,
  capitaine(e, visee) {
    if (e.etat === 'lance') return visee ? 'arme' : 'lance';
    if (e.etat === 'rugit') return 'ordre';
    if (e.etat === 'canon') return visee ? 'arme' : 'lance';
    return e.vie < e.vieMax / 2 ? 'furieux' : 'repos';
  },
  fantome(e) {
    if (e.etat === 'tombe' || e.etat === 'pose') return 'boule';
    if (e.etat === 'rugit') return e.t < 45 ? 'aspire' : 'hurle';
    if (e.etat === 'lance') return 'aspire';
    return e.vie < e.vieMax / 2 ? 'furieux' : 'repos';
  },
  mixeur(e, visee) {
    if (e.etat === 'aspire' || (e.etat === 'lance' && e.t > MIXEUR.visee / 2)) return 'ouvert';
    if (e.etat === 'frappe')
      return !visee && (e.t - MIXEUR.visee) % MIXEUR.ecartOndes < 26 ? 'frappe' : 'leve';
    if (e.etat === 'rugit') return 'leve';
    return e.vie < e.vieMax / 2 ? 'furieux' : 'repos';
  },
  artichaut(e) {
    if (e.etat === 'tombe' || e.etat === 'pose') return 'pique';
    if (e.etat === 'rugit') return 'trappe';
    if (e.etat === 'aspire') return e.t % 14 < 7 ? 'bat' : 'repos';
    if (e.vie < e.vieMax / 2) return 'furieux';
    return e.t % 30 < 15 ? 'repos' : 'bat';
  },
  pince(e, visee) {
    if (['bond', 'saute', 'elan'].includes(e.etat)) return 'saute';
    if (e.etat === 'lance') return 'leve';
    if (e.etat === 'frappe') {
      const pas = (e.t - PINCE.visee) % PINCE.ecartOndes;
      return visee || pas > 24 ? 'leve' : 'repos';
    }
    return 'repos';
  },
  commandant(e) {
    if (e.etat === 'canon') return 'tire';
    return e.etat === 'charge' ? 'pique' : 'repos';
  },
  kraken(e, visee) {
    if (e.etat === 'aspire' || e.etat === 'lance') return 'crache';
    if (e.etat === 'frappe')
      return !visee && (e.t - KRAKEN.visee) % KRAKEN.ecartOndes < 26 ? 'frappe' : 'leve';
    if (e.etat === 'rugit') return 'leve';
    return e.vie < e.vieMax / 2 ? 'furieux' : 'repos';
  },
  trice(e, visee) {
    if (e.etat === 'charge') return e.t < TRICE.gratte ? 'gratte' : 'galop';
    if (e.etat === 'frappe')
      return !visee && (e.t - TRICE.visee) % TRICE.ecartOndes < 22 ? 'gratte' : 'galop';
    return e.etat === 'lance' ? 'gratte' : 'repos';
  },
  reine: (e) => (e.t % 24 < 12 ? 'repos' : 'bat'),
  trex(e, visee) {
    if (e.etat === 'aspire') return e.t < TREX.gueule / 2 ? 'rugit' : 'mord';
    if (e.etat === 'lance') return 'mord';
    if (e.etat === 'rugit') return 'rugit';
    if (e.etat === 'frappe')
      return visee || (e.t - TREX.visee) % TREX.ecartOndes > 22 ? 'leve' : 'repos';
    return e.vie < e.vieMax / 2 ? 'furieux' : 'repos';
  },
  empereur(e) {
    if (e.etat === 'charge') return 'boule';
    if (e.etat === 'canon') return 'charge';
    if (['lance', 'rugit'].includes(e.etat)) return 'leve';
    return e.vie < e.vieMax / 2 ? 'furieux' : 'repos';
  },
};
