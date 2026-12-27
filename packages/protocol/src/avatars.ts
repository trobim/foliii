/**
 * Les avatars que les joueurs peuvent choisir : trois styles, seize personnages chacun (choix de
 * Fabio, 27 décembre 2026). L'image d'un avatar est `/avatars/<avatar>.webp` (apps/web/public).
 */
import { z } from 'zod';

/** Un onglet par style, dans cet ordre. */
export const STYLES_AVATARS = ['feutrine', 'dessin', 'peinture'] as const;
export type StyleAvatar = (typeof STYLES_AVATARS)[number];

/** Les mêmes dans chaque style, dans l'ordre de la grille. */
export const PERSONNAGES_AVATARS = [
  'popcorn',
  'chocolat',
  'flamme',
  'bonnet',
  'astronaute',
  'pirate',
  'magie',
  'rock',
  'casque',
  'ninja',
  'reine',
  'lunettes',
  'jungle',
  'chef',
  'meche',
  'cactus',
] as const;
export type PersonnageAvatar = (typeof PERSONNAGES_AVATARS)[number];

export type Avatar = `${StyleAvatar}-${PersonnageAvatar}`;

export const avatarsDuStyle = (style: StyleAvatar): Avatar[] =>
  PERSONNAGES_AVATARS.map((p): Avatar => `${style}-${p}`);

export const AVATARS: readonly Avatar[] = STYLES_AVATARS.flatMap(avatarsDuStyle);

export const AvatarSchema = z.enum(AVATARS as [Avatar, ...Avatar[]]);

/**
 * L'avatar d'une ligne de classement. Un avatar que cette page ne connaît pas encore (ajouté après
 * son ouverture) ne doit pas bloquer tout le classement.
 */
export const AvatarLuSchema = AvatarSchema.catch('feutrine-popcorn');

/** Tant que le joueur n'a rien choisi : une feutrine tirée de son id, toujours la même. */
export function avatarParDefaut(joueurId: string): Avatar {
  // FNV-1a sur 32 bits.
  let h = 0x811c9dc5;
  for (let i = 0; i < joueurId.length; i++)
    h = Math.imul(h ^ joueurId.charCodeAt(i), 0x01000193) >>> 0;
  return `feutrine-${PERSONNAGES_AVATARS[h % PERSONNAGES_AVATARS.length]!}`;
}

export const avatarDe = (joueur: { id: string; avatar?: Avatar | undefined }): Avatar =>
  joueur.avatar ?? avatarParDefaut(joueur.id);
