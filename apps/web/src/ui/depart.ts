/** Avant de quitter un compte ou une page : au plus ce temps pour finir d'envoyer la ferme. */
const ATTENTE_DEPART_MS = 3000;

/** Fait `suite` quand `envoi` est fini (réussi ou non), ou après ATTENTE_DEPART_MS. */
export const apres = (envoi: Promise<unknown>, suite: () => void): Promise<void> =>
  Promise.race([
    envoi.catch(() => {}),
    new Promise((fin) => window.setTimeout(fin, ATTENTE_DEPART_MS)),
  ]).then(suite);
