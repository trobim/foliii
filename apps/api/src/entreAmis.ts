import { PseudoSchema, type Avatar } from '@foliii/protocol';
import type { Depot, JoueurLigne } from './depot.ts';

/** Moi et mes amis acceptés, personne d'autre : les joueurs de tous les classements. */
export async function moiEtMesAmis(
  depot: Depot,
  moi: JoueurLigne,
): Promise<{ id: string; pseudo: string; avatar: Avatar; moi: boolean }[]> {
  const amis = (await depot.listerAmities(moi.id)).filter(
    // Un compte effacé à l'instant n'a plus de pseudo : il ne doit pas bloquer tout le classement.
    (l) => l.etat === 'amis' && PseudoSchema.safeParse(l.autrePseudo).success,
  );
  return [
    { id: moi.id, pseudo: moi.pseudo, avatar: moi.avatar, moi: true },
    ...amis.map((l) => ({
      id: l.autreId,
      pseudo: l.autrePseudo,
      avatar: l.autreAvatar,
      moi: false,
    })),
  ];
}
