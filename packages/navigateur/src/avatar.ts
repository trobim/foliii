import type { Avatar } from '@foliii/protocol';

/** L'image d'un avatar, la même pour tous les jeux (apps/web/public/avatars). */
export const adresseAvatar = (avatar: Avatar): string => `/avatars/${avatar}.webp`;

/** L'avatar d'un joueur dans un classement : un rond, à la taille que donne `classe`. */
export function imageAvatar(avatar: Avatar, classe: string): HTMLImageElement {
  const img = document.createElement('img');
  img.className = classe;
  img.src = adresseAvatar(avatar);
  img.alt = '';
  return img;
}
