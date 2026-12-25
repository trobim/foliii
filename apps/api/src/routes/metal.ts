import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import {
  EmplacementMetalSchema,
  EnregistrerPartieMetalSchema,
  PARTIE_METAL_MAX_OCTETS,
  NiveauMetalSchema,
  PartieMetalSchema,
  PseudoSchema,
  RECORD_METAL_MAX,
  RecordMetalSchema,
  RevisionSchema,
  type ClassementMetal,
  type ConflitMetal,
  type EnregistrerPartieMetalReponse,
  type Ok,
  type PartieMetalServeur,
  type PartiesMetal,
} from '@foliii/protocol';
import { erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';
import type { Depot } from '../depot.ts';

/** Popcorn Metal : les parties du joueur connecté (l'id vient toujours du jeton vérifié). */
export const metal = new Hono<Env>();

metal.use('*', exigerJoueur);
metal.use(
  '*',
  bodyLimit({
    maxSize: PARTIE_METAL_MAX_OCTETS,
    onError: (c) => erreur(c, 'partieInvalide', 413),
  }),
);

/** Une ligne abîmée est montrée absente : la prochaine partie prend sa place. */
async function lireParties(depot: Depot, joueurId: string): Promise<PartieMetalServeur[]> {
  const lignes = await depot.lirePartiesMetal(joueurId);
  return lignes.flatMap(({ donnees, ...ligne }) => {
    const lue = PartieMetalSchema.safeParse(donnees);
    return lue.success ? [{ ...ligne, partie: lue.data }] : [];
  });
}

async function conflit(depot: Depot, joueurId: string, emplacement: number): Promise<ConflitMetal> {
  const parties = await lireParties(depot, joueurId);
  return {
    erreur: 'conflit',
    actuelle: parties.find((p) => p.emplacement === emplacement) ?? null,
  };
}

metal.get('/parties', async (c) => {
  const reponse: PartiesMetal = {
    parties: await lireParties(c.get('deps').depot, c.get('joueur').id),
  };
  return c.json(reponse, 200);
});

/** Les records du joueur et de ses amis acceptés, personne d'autre. */
metal.get('/classement', async (c) => {
  const { depot } = c.get('deps');
  const moi = c.get('joueur');
  const amis = (await depot.listerAmities(moi.id)).filter(
    // Un compte effacé à l'instant n'a plus de pseudo : il ne doit pas bloquer tout le classement.
    (l) => l.etat === 'amis' && PseudoSchema.safeParse(l.autrePseudo).success,
  );
  const joueurs = [
    { id: moi.id, pseudo: moi.pseudo, moi: true },
    ...amis.map((l) => ({ id: l.autreId, pseudo: l.autrePseudo, moi: false })),
  ];
  const lignes = await depot.recordsMetalDe(joueurs.map((j) => j.id));
  const reponse: ClassementMetal = {
    lignes: joueurs.map(({ id, ...joueur }) => {
      const records: ClassementMetal['lignes'][number]['records'] = {};
      for (const l of lignes) {
        if (l.joueurId !== id) continue;
        const niveau = NiveauMetalSchema.safeParse(l.niveau);
        const record = RecordMetalSchema.safeParse({
          score: Math.min(l.score, RECORD_METAL_MAX),
          heros: l.heros,
          difficulte: l.difficulte,
        });
        if (niveau.success && record.success) records[niveau.data] = record.data;
      }
      return { ...joueur, records };
    }),
  };
  return c.json(reponse, 200);
});

/** Enregistre si la révision n'a pas bougé ; sinon 409 avec la partie du serveur. */
metal.put('/parties/:emplacement', async (c) => {
  const { depot } = c.get('deps');
  const joueurId = c.get('joueur').id;
  const emplacement = EmplacementMetalSchema.safeParse(Number(c.req.param('emplacement')));
  const lu = EnregistrerPartieMetalSchema.safeParse(await lireJson(c));
  if (!emplacement.success || !lu.success) return erreur(c, 'partieInvalide', 400);
  const { partie, revision } = lu.data;
  const place = emplacement.data;
  let nouvelle = await depot.enregistrerPartieMetal(joueurId, place, partie, revision);
  if (nouvelle === null) {
    const reste = await conflit(depot, joueurId, place);
    if (reste.actuelle || revision !== 0) return c.json(reste, 409);
    // Le jeu voit la place vide mais elle est prise par une ligne illisible : on la remplace.
    const abimee = (await depot.lirePartiesMetal(joueurId)).find((l) => l.emplacement === place);
    nouvelle = await depot.enregistrerPartieMetal(joueurId, place, partie, abimee?.revision ?? 0);
    if (nouvelle === null) return c.json(await conflit(depot, joueurId, place), 409);
  }
  const reponse: EnregistrerPartieMetalReponse = { revision: nouvelle };
  return c.json(reponse, 200);
});

/** Efface la partie que le joueur a vue (`?revision=`) ; 409 si elle a changé entre-temps. */
metal.delete('/parties/:emplacement', async (c) => {
  const { depot } = c.get('deps');
  const joueurId = c.get('joueur').id;
  const emplacement = EmplacementMetalSchema.safeParse(Number(c.req.param('emplacement')));
  const revision = RevisionSchema.safeParse(Number(c.req.query('revision') ?? NaN));
  if (!emplacement.success || !revision.success) return erreur(c, 'partieInvalide', 400);
  if (!(await depot.effacerPartieMetal(joueurId, emplacement.data, revision.data))) {
    const reste = await conflit(depot, joueurId, emplacement.data);
    // Déjà effacée (réponse perdue, autre appareil) : c'est ce que le joueur voulait.
    if (reste.actuelle) return c.json(reste, 409);
  }
  const reponse: Ok = { ok: true };
  return c.json(reponse, 200);
});
