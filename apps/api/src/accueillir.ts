import { AMIS } from '@foliii/content';
import type { Deps } from './contexte.ts';
import { prevenir } from './notifications.ts';

/**
 * Quelqu'un vient de créer son compte avec une invitation : son cadeau de bienvenue, ses premiers
 * amis, et un mot à celui qui l'a invité. Le compte existe déjà : une panne ici ne l'empêche jamais,
 * et une étape qui échoue n'arrête pas les autres.
 */
export async function accueillir(
  deps: Deps,
  invitation: number,
  { id, pseudo }: { id: string; pseudo: string },
): Promise<void> {
  const { depot } = deps;
  const essayer = async (etape: string, faire: () => Promise<unknown>) => {
    try {
      await faire();
    } catch (e) {
      console.error('[api] accueil :', etape, (e as Error).message);
    }
  };
  await essayer('invitation', async () => {
    const i = await depot.lireInvitation(invitation);
    if (!i) return;
    const { creePar: auteur, pieces, nom } = i;
    if (auteur && pieces !== null)
      await essayer('cadeau', () =>
        depot.envoyerCadeau(auteur, {
          envoi: crypto.randomUUID(),
          joueurId: id,
          texte: '',
          cadeau: { quoi: 'pieces', nombre: pieces },
        }),
      );
    // Un ami effacé depuis, ou qui en a déjà trop, est laissé de côté.
    for (const ami of i.amis)
      await essayer('ami', async () => {
        const r = await depot.lierAmis(id, ami, AMIS.maxAmis);
        if (r !== 'amis') console.error('[api] accueil : ami', r);
      });
    if (!auteur) return;
    await prevenir(deps, auteur, {
      message: nom ? 'arriveeNommee' : 'arrivee',
      de: id,
      valeurs: { pseudo, invitation: nom },
    });
  });
}
