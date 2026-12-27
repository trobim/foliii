import { AMIS } from '@foliii/content';
import type { CreerCompteReponse } from '@foliii/protocol';
import type { Deps } from './contexte.ts';
import { prevenir } from './notifications.ts';

/**
 * Quelqu'un vient de créer son compte avec une invitation : son cadeau de bienvenue, ses premiers
 * amis, son groupe, et un mot à celui qui l'a invité. Rend le groupe et les amis qui l'y attendent. Le compte existe déjà : une panne ici ne l'empêche jamais,
 * et une étape qui échoue n'arrête pas les autres.
 */
export async function accueillir(
  deps: Deps,
  invitation: number,
  { id, pseudo }: { id: string; pseudo: string },
): Promise<CreerCompteReponse['groupe']> {
  const { depot } = deps;
  const essayer = async (etape: string, faire: () => Promise<unknown>) => {
    try {
      await faire();
    } catch (e) {
      console.error('[api] accueil :', etape, (e as Error).message);
    }
  };
  let groupe: CreerCompteReponse['groupe'];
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
    const { groupe: entree } = i;
    if (entree !== null)
      await essayer('groupe', async () => {
        const r = await depot.rejoindreGroupe(entree, id, AMIS.groupeMax, AMIS.maxAmis);
        if (r !== 'ok') return console.error('[api] accueil : groupe', r);
        const [g, amities] = await Promise.all([depot.groupesDe(id), depot.listerAmities(id)]);
        const sien = g.find((x) => x.id === entree);
        if (sien)
          groupe = {
            nom: sien.nom,
            amis: amities
              .filter((a) => a.etat === 'amis' && sien.membres.includes(a.autreId))
              .map((a) => ({ pseudo: a.autrePseudo, avatar: a.autreAvatar })),
          };
      });
    if (!auteur) return;
    await prevenir(deps, auteur, {
      message: nom ? 'arriveeNommee' : 'arrivee',
      de: id,
      valeurs: { pseudo, invitation: nom },
    });
  });
  return groupe;
}
