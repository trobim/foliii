/**
 * Chaque cochon d'Inde est unique (demande de Fabio) : même modèle et même duvet pour tous, mais
 * une variation tirée d'une graine (l'identifiant du cochon) qui change les taches, les
 * proportions et un petit détail (épi de poils). Fonctions pures, testées.
 */

/** Petit générateur pseudo-aléatoire reproductible (mulberry32) à partir d'un texte. */
export function hasard(graine: string): () => number {
  let h = 1779033703 ^ graine.length;
  for (let i = 0; i < graine.length; i++) {
    h = Math.imul(h ^ graine.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type CouleurMotif = 'taches' | 'pelage' | 'melange';

export interface Variation {
  /** Étirement du corps (x largeur, y hauteur, z longueur), autour de 1. */
  echelle: [number, number, number];
  /** Taches en plus, dessinées par un bruit 3D sur le duvet (jamais sur les yeux, le nez, les oreilles). */
  motif: {
    decalage: [number, number, number];
    /** Nombre de taches environ (fréquence du bruit, par taille du modèle). */
    frequence: number;
    /** Plus il est haut, moins il y a de taches (0,42 à 0,58). */
    seuil: number;
    /** Couleur des nouvelles taches : celle des taches, celle du pelage (inversion) ou entre les deux. */
    couleur: CouleurMotif;
  };
  /** Petit épi de poils sur le dos ou la tête. */
  epi: {
    /** Position sur le dessus (x de -1 à 1 sur la largeur, z de -1 à 1 sur la longueur). */
    x: number;
    z: number;
    nombre: number;
    taille: number;
    angle: number;
    couleur: 'pelage' | 'taches';
  };
}

export function variationCochon(graine: string): Variation {
  const r = hasard(graine);
  const entre = (a: number, b: number) => a + (b - a) * r();
  const couleurs: CouleurMotif[] = ['taches', 'pelage', 'melange'];
  return {
    echelle: [entre(0.93, 1.07), entre(0.94, 1.06), entre(0.93, 1.08)],
    motif: {
      decalage: [entre(0, 100), entre(0, 100), entre(0, 100)],
      frequence: entre(1.6, 3.2),
      seuil: entre(0.42, 0.58),
      couleur: couleurs[Math.floor(r() * couleurs.length)] ?? 'taches',
    },
    epi: {
      x: entre(-0.35, 0.35),
      z: entre(-0.5, 0.35),
      nombre: 3 + Math.floor(r() * 3),
      taille: entre(0.07, 0.12),
      angle: entre(0, Math.PI * 2),
      couleur: r() < 0.5 ? 'pelage' : 'taches',
    },
  };
}
