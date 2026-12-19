/**
 * Avatar d'un joueur dans le Courrier : une tête de cochon d'Inde en feutrine dont les couleurs
 * sont tirées de son id, toujours les mêmes pour le même joueur. Aucune donnée serveur en plus,
 * aucune image : juste un hachage de l'id (pur, testé).
 */

/** Pelages (couleurs de la palette « jouet en feutrine »), du clair au soutenu. */
export const PELAGES = [
  { fond: '#e27a24', ombre: '#c25e14' }, // orange cochon
  { fond: '#faf5ee', ombre: '#e3d6c3' }, // blanc cassé
  { fond: '#c98a4b', ombre: '#a86c32' }, // caramel
  { fond: '#a9b4c2', ombre: '#8995a5' }, // gris-bleu
  { fond: '#9a6a44', ombre: '#7d5232' }, // chocolat au lait
  { fond: '#f2c27a', ombre: '#d9a45a' }, // sable
] as const;

/** Couleurs des taches. */
export const TACHES = ['#faf5ee', '#e27a24', '#7d5232', '#a9b4c2', '#f2c27a'] as const;

/** Où tombe la tache : aucune, une liste blanche au milieu, un œil, le haut de la tête. */
export const FORMES = ['aucune', 'liste', 'oeilGauche', 'oeilDroit', 'calotte'] as const;
export type FormeTache = (typeof FORMES)[number];

export interface Apparence {
  pelage: (typeof PELAGES)[number];
  tache: string;
  forme: FormeTache;
}

/** Hachage FNV-1a 32 bits d'une chaîne (stable d'un appareil à l'autre). */
export function hacher(texte: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * L'apparence de l'avatar d'un joueur (son id, ou à défaut son pseudo). La tache n'a jamais la
 * couleur du pelage : elle se voit toujours.
 */
export function apparenceAvatar(cle: string): Apparence {
  const h = hacher(cle);
  const pelage = PELAGES[h % PELAGES.length]!;
  const forme = FORMES[Math.floor(h / PELAGES.length) % FORMES.length]!;
  const possibles = TACHES.filter((t) => t !== pelage.fond);
  const tache = possibles[Math.floor(h / (PELAGES.length * FORMES.length)) % possibles.length]!;
  return { pelage, tache, forme };
}
