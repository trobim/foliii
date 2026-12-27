import { adresseAvatar } from '@foliii/navigateur';
import type { Avatar } from '@foliii/protocol';

/** L'avatar d'un joueur, dans un rond. Décoratif : le pseudo est écrit à côté. */
export function AvatarJoueur({ avatar, classe }: { avatar: Avatar; classe?: string }) {
  return (
    <img
      className={classe ? `avatar-joueur ${classe}` : 'avatar-joueur'}
      src={adresseAvatar(avatar)}
      alt=""
      draggable={false}
    />
  );
}
