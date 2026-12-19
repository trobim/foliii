import { describe, expect, it } from 'vitest';
import type { EtageMaison, SorteModule } from '@foliii/content';
import {
  creerFerme,
  dispositionDepart,
  porteCabane,
  poserModule,
  voisinsMaison,
  type Ferme,
} from '@foliii/game-core';
import {
  EP_SOL,
  HAUTEUR_ETAGE,
  brasTunnel,
  casesSolMaison,
  centreElement,
  entreesMaison,
  etatEtage,
  hautSurCabane,
  noeudsSouleves,
  origineMaison,
  parcoursMaison,
  piecesMaison,
  placeDansPiece,
  type PieceMaison,
} from './maisonScene';
import { lieuxMaison, cheminDepuis, profilEn } from './jeuxScene';
import { PALETTES } from './palettes';
import type { DeplacementEnScene } from './placementScene';

/** Une ferme de 14 × 14 où tout est débloqué, cabane à son coin de départ. */
function ferme(): Ferme {
  const f = creerFerme(0);
  return {
    ...f,
    achats: ['cabane', 'cabaneEtage', 'cabaneManoir'],
    disposition: dispositionDepart(14),
    xp: 1e7,
    pieces: 1e6,
  };
}

/** Pose des modules (coin relatif à la cabane) avec les règles de game-core. */
function avec(...modules: Array<[SorteModule, number, number, EtageMaison]>): Ferme {
  let f = ferme();
  const c = f.disposition.cabane;
  for (const [sorte, di, dj, etage] of modules) {
    const r = poserModule(f, { sorte, i: c.i + di, j: c.j + dj, etage });
    expect(r.ok, `${sorte} ${di},${dj} étage ${etage} : ${r.message.cle}`).toBe(true);
    f = r.ferme;
  }
  return f;
}

const porteDe = (f: Ferme) => {
  const c = f.disposition.cabane;
  return porteCabane(c, c.rotation, 14);
};
const de = (pieces: readonly PieceMaison[], id: string, forme?: string) =>
  pieces.filter((p) => p.id === id && (forme === undefined || p.forme === forme));

/** La maison de la vitrine (`&maison=demo`) : 3 étages, tunnel en L. */
const DEMO: Array<[SorteModule, number, number, EtageMaison]> = [
  ['dormir', 2, 0, 1],
  ['manger', 4, 0, 1],
  ['jouer', 2, 2, 1],
  ['tunnel', 6, 0, 1],
  ['tunnel', 6, 1, 1],
  ['tunnel', 7, 1, 1],
  ['jouer', 0, 0, 2],
  ['dormir', 2, 0, 2],
  ['manger', 2, 2, 2],
  ['dormir', 0, 0, 3],
  ['jouer', 2, 0, 3],
];

describe('la maison en modules, en code', () => {
  it('la cabane seule : 4 côtés fermés, une porte ronde devant, un toit plat, pas de muret', () => {
    const f = ferme();
    const p = piecesMaison(voisinsMaison(f), porteDe(f));
    expect(de(p, 'cabane', 'porte')).toHaveLength(1);
    expect(de(p, 'cabane', 'arche1')).toHaveLength(1);
    expect(p.some((x) => x.forme.startsWith('muret'))).toBe(false);
    expect(de(p, 'cabane', 'toit')).toHaveLength(1);
    expect(de(p, 'cabane', 'sol')).toHaveLength(1);
    // La porte sur la case de droite de la façade avant (+z) : x > 0, z au bord.
    const porte = de(p, 'cabane', 'arche1')[0]!;
    expect(porte.p[0]).toBeGreaterThan(0.3);
    expect(porte.p[0]).toBeLessThan(0.6);
    expect(porte.p[2]).toBeGreaterThan(0.8);
  });

  it('chaque couleur vient de la palette de la maison', () => {
    const f = avec(...DEMO);
    for (const x of piecesMaison(voisinsMaison(f), porteDe(f))) {
      expect(PALETTES.prairie.maison[x.couleur], x.couleur).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('deux pièces voisines : une seule arche entre elles, des murets côté caméra', () => {
    const f = avec(['dormir', 2, 0, 1]);
    const n = voisinsMaison(f);
    const p = piecesMaison(n, porteDe(f));
    // La cabane a la chambre à sa droite : elle dessine l'arche (2 cases), la chambre rien.
    expect(de(p, 'cabane', 'arche2')).toHaveLength(1);
    expect(de(p, 'm1').some((x) => x.forme.startsWith('arche'))).toBe(false);
    // Arche partagée, sur le bord commun (x = 1 dans le repère de la maison).
    expect(de(p, 'cabane', 'arche2')[0]!.p[0]).toBeCloseTo(1);
    // La chambre : murets devant et à droite, murs pleins derrière.
    expect(de(p, 'm1', 'muret2')).toHaveLength(2);
    expect(de(p, 'm1', 'mur2')).toHaveLength(1);
    // Deux lits de paille.
    expect(de(p, 'm1', 'lit')).toHaveLength(2);
  });

  it('un étage : rampe dans la pièce du dessous, trappe dans le plancher du dessus, pas de toit dessous', () => {
    const f = avec(['jouer', 0, 0, 2]);
    const p = piecesMaison(voisinsMaison(f), porteDe(f));
    expect(de(p, 'cabane', 'rampe')).toHaveLength(1);
    expect(de(p, 'cabane', 'toit')).toHaveLength(0);
    expect(de(p, 'm1', 'solTrappe')).toHaveLength(1);
    expect(de(p, 'm1', 'toit')).toHaveLength(1);
    // Le dessus : un étage plus haut.
    expect(de(p, 'm1', 'solTrappe')[0]!.p[1]).toBeCloseTo(HAUTEUR_ETAGE);
    expect(hautSurCabane(voisinsMaison(f))).toBeGreaterThan(2 * HAUTEUR_ETAGE);
  });

  it('tunnel : un bras vers chaque voisin, un bout ouvert s’il n’en a qu’un, une bouche dans la pièce', () => {
    // Deux tunnels côte à côte, le second touche aussi la chambre : pas de bout ouvert.
    const f = avec(['dormir', 2, 0, 1], ['tunnel', 4, 0, 1], ['tunnel', 4, 1, 1]);
    const n = voisinsMaison(f);
    const t1 = n.find((x) => x.id === 'm2')!;
    const t2 = n.find((x) => x.id === 'm3')!;
    expect(
      brasTunnel(t1)
        .map((b) => b.cote)
        .sort(),
    ).toEqual(['avant', 'gauche']);
    expect(
      brasTunnel(t2)
        .map((b) => b.cote)
        .sort(),
    ).toEqual(['arriere', 'gauche']);
    const p = piecesMaison(n, porteDe(f));
    expect(de(p, 'm2', 'tube')).toHaveLength(2);
    expect(p.some((x) => x.forme === 'creux')).toBe(false);
    // La chambre dessine les deux bouches de tunnel à sa droite (côté ouvert : murs bas percés),
    // avec un collier dehors et dedans pour chacune.
    expect(de(p, 'm1', 'boucheBasse')).toHaveLength(2);
    expect(de(p, 'm1', 'arche1')).toHaveLength(0);
    expect(de(p, 'm1', 'couture')).toHaveLength(4);
    // Le bras vers la chambre entre dans son mur : il va jusqu'au milieu du mur de la bouche.
    const t1c = centreElement(t1, origineMaison(n));
    const versChambre = de(p, 'm2', 'tube').find((x) => x.r[1] !== 0)!;
    const boucheT1 = de(p, 'm1', 'boucheBasse').find((x) => Math.abs(x.p[2] - t1c.z) < 0.1)!;
    expect(versChambre.p[0] - (versChambre.s[2] * 0.5) / 2).toBeCloseTo(boucheT1.p[0]);
    // Le trou et les colliers sont dans l'axe du tube.
    expect(boucheT1.p[2]).toBeCloseTo(versChambre.p[2]);
    const colliers = de(p, 'm1', 'couture').filter((x) => Math.abs(x.p[2] - t1c.z) < 0.1);
    expect(colliers).toHaveLength(2);
    for (const x of colliers) {
      expect(x.p[2]).toBeCloseTo(versChambre.p[2]);
      expect(x.p[1]).toBeCloseTo(versChambre.p[1]);
    }
    // Le bras vers l'autre tunnel s'arrête au bord de la case.
    const versTunnel = de(p, 'm2', 'tube').find((x) => x.r[1] === 0)!;
    expect(versTunnel.s[2]).toBe(1);
    // Un seul tunnel : un bras vers la chambre, le bout ouvert en face.
    const g = avec(['dormir', 2, 0, 1], ['tunnel', 4, 0, 1]);
    const seul = voisinsMaison(g).find((x) => x.id === 'm2')!;
    expect(brasTunnel(seul)).toEqual([
      { cote: 'gauche', ouvert: false },
      { cote: 'droite', ouvert: true },
    ]);
    expect(de(piecesMaison(voisinsMaison(g), porteDe(g)), 'm2', 'creux')).toHaveLength(1);
    // Un tunnel collé à la cabane (fermée de partout) : mur plein percé, pas de mur bas.
    const h = avec(['tunnel', 2, 0, 1]);
    const ph = piecesMaison(voisinsMaison(h), porteDe(h));
    expect(de(ph, 'cabane', 'bouche')).toHaveLength(1);
    expect(de(ph, 'cabane', 'boucheBasse')).toHaveLength(0);
    const tubeCabane = de(ph, 'm1', 'tube').find((x) => x.r[1] !== 0)!;
    expect(de(ph, 'cabane', 'bouche')[0]!.p[2]).toBeCloseTo(tubeCabane.p[2]);
  });

  it('les murs et le mobilier restent dans l’emprise de leur élément', () => {
    const f = avec(...DEMO);
    const n = voisinsMaison(f);
    const o = origineMaison(n);
    for (const x of piecesMaison(n, porteDe(f))) {
      if (x.forme === 'porte') continue;
      const e = n.find((k) => k.id === x.id)!;
      const c = centreElement(e, o);
      // Les arches partagées sont sur le bord commun : jusqu'au bord, pas au-delà.
      expect(Math.abs(x.p[0] - c.x), `${x.id} ${x.forme}`).toBeLessThanOrEqual(c.dx + 1e-6);
      expect(Math.abs(x.p[2] - c.z), `${x.id} ${x.forme}`).toBeLessThanOrEqual(c.dz + 1e-6);
      expect(x.p[1]).toBeGreaterThanOrEqual(c.y - 1e-6);
    }
  });

  it('vue par étage : au-dessus caché, toit de l’étage vu enlevé, dessous assombri', () => {
    expect(etatEtage({ etage: 3, toit: false }, null)).toEqual({ visible: true, sombre: false });
    expect(etatEtage({ etage: 3, toit: false }, 2)).toEqual({ visible: false, sombre: false });
    expect(etatEtage({ etage: 2, toit: true }, 2)).toEqual({ visible: false, sombre: false });
    expect(etatEtage({ etage: 2, toit: false }, 2)).toEqual({ visible: true, sombre: false });
    expect(etatEtage({ etage: 1, toit: false }, 2)).toEqual({ visible: true, sombre: true });
    expect(etatEtage({ etage: 1, toit: true }, 2)).toEqual({ visible: true, sombre: true });
  });

  it('place au sol : la cabane, les modules et les tunnels de l’étage 1 seulement', () => {
    const f = avec(['dormir', 2, 0, 1], ['jouer', 0, 0, 2], ['tunnel', 4, 0, 1]);
    expect(casesSolMaison(voisinsMaison(f))).toHaveLength(4 + 4 + 1);
  });
});

describe('les cochons d’Inde dans la maison', () => {
  it('entrées : la porte de la cabane, puis le bout ouvert du tunnel', () => {
    const f = avec(...DEMO);
    const e = entreesMaison(voisinsMaison(f), porteDe(f));
    expect(e.map((x) => x.noeud)).toEqual(['cabane', 'm6']);
    expect(e[0]!.case).toEqual(porteDe(f).devant);
  });

  it('pour monter au 3e : deux rampes, la hauteur grimpe d’un étage à chaque fois', () => {
    const f = avec(...DEMO);
    const n = voisinsMaison(f);
    const haut = n.find((x) => x.etage === 3 && x.sorte === 'dormir')!;
    const p = parcoursMaison(n, 'cabane', haut.id)!;
    expect(p.at(-1)!.h).toBeCloseTo(2 * HAUTEUR_ETAGE + EP_SOL);
    const hauteurs = p.map((x) => x.h);
    for (let k = 1; k < hauteurs.length; k++)
      expect(hauteurs[k]!).toBeGreaterThanOrEqual(hauteurs[k - 1]! - 1e-9);
    expect(new Set(p.map((x) => x.etage))).toEqual(new Set([1, 2, 3]));
  });

  it('par le tunnel : caché dans le tube, visible dans les pièces', () => {
    const f = avec(...DEMO);
    const n = voisinsMaison(f);
    const p = parcoursMaison(n, 'm6', 'm2')!;
    expect(p[0]!.cache).toBe(true);
    expect(p.at(-1)!.cache).toBe(false);
  });

  it('chaque pièce est un lieu : sieste, repas, jeu ; aller, action à sa place, retour dehors', () => {
    const f = avec(...DEMO);
    const n = voisinsMaison(f);
    const prises = new Set(casesSolMaison(n));
    const lieux = lieuxMaison(n, porteDe(f), prises, 14);
    expect(lieux.map((l) => l.genre).sort()).toEqual(
      ['manger', 'manger', 'ronger', 'ronger', 'ronger', 'sieste', 'sieste', 'sieste'].sort(),
    );
    for (const l of lieux) {
      expect(l.entrees.length).toBeGreaterThan(0);
      const ch = cheminDepuis(l, 0, () => 0.5);
      expect(ch.points[0]).toEqual(l.entrees[0]!.point);
      expect(ch.points.at(-1)).toEqual(l.entrees[0]!.point);
      expect(ch.profil).toHaveLength(ch.points.length);
      const place = ch.profil![ch.arret]!;
      const piece = n.find((x) => l.cle.startsWith(`maison@${x.id}@`))!;
      expect(place.etage).toBe(piece.etage);
      const attendu = placeDansPiece(piece, n)!.point;
      expect(place.h).toBeCloseTo(attendu.h);
    }
  });

  it('profil : la hauteur monte le long de la rampe ; un étage caché fait disparaître', () => {
    const profil = [
      { x: 0, z: 0, h: 0.12, etage: 1 as const, cache: false },
      { x: 0, z: 2, h: 1.42, etage: 2 as const, cache: false },
    ];
    const points = profil.map((p) => [p.x, p.z] as const);
    expect(profilEn(profil, points, 1, 0, 1).h).toBeCloseTo(0.77);
    expect(profilEn(profil, points, 1, 0, 2).taille).toBe(1);
    expect(profilEn(profil, points, 1, 0, 2, 1).taille).toBe(0);
    expect(profilEn(profil, points, 1, 0, 0, 1).taille).toBe(1);
  });

  it('une entrée bouchée (case prise) n’est pas proposée', () => {
    const f = avec(['dormir', 2, 0, 1]);
    const n = voisinsMaison(f);
    const d = porteDe(f).devant;
    expect(lieuxMaison(n, porteDe(f), new Set([`${d.i},${d.j}`]), 14)).toEqual([]);
  });
});

describe('la maison suit la cabane qu’on déplace', () => {
  it('tournée avec la rotation visée, sur place (ObjetPose la déplace d’un bloc)', () => {
    const f = avec(['dormir', 2, 0, 1], ['manger', 2, 0, 2]);
    const n = voisinsMaison(f);
    const pose = f.disposition.cabane;
    const vise = (rotation: 0 | 1 | 2 | 3): DeplacementEnScene => ({
      objet: 'cabane',
      rotation,
      coin: { i: pose.i + 3, j: pose.j + 1 },
      valide: true,
      possibles: [],
    });
    // Sans déplacement, ou sans quart de tour : la même maison (même référence).
    expect(noeudsSouleves(n, pose, null)).toBe(n);
    expect(noeudsSouleves(n, pose, vise(pose.rotation))).toBe(n);
    expect(noeudsSouleves(n, pose, { ...vise(1), objet: 'nid' })).toBe(n);
    // Un quart de tour : la chambre passe devant la cabane (+j), la cabane reste à sa place.
    const t = noeudsSouleves(n, pose, vise(1));
    const chambre = t.find((x) => x.id === 'm1')!;
    expect([chambre.i, chambre.j]).toEqual([pose.i, pose.j + 2]);
    expect(t.find((x) => x.id === 'cabane')!.cases).toEqual(
      n.find((x) => x.id === 'cabane')!.cases,
    );
    expect(t.find((x) => x.id === 'cabane')!.voisins.map((v) => v.cote)).toEqual(['avant']);
    expect(origineMaison(t)).toEqual(origineMaison(n));
  });
});
