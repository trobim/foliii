import { commencer, creerNiveau as niveauPop, jouer } from '@foliii/pop/regles';
import { DEFIS, type JeuDefi } from '@foliii/protocol';
import { creerNiveau as niveauTricycle } from '@foliii/tricycle/regles';

/** Un résultat accepté : ce que l'ami doit battre, et ce qu'il en verra en jouant. */
export interface Jugement {
  score: number;
  trace: unknown;
}
interface Juge {
  /** À augmenter quand les règles ou les niveaux du jeu changent : les défis en cours s'arrêtent. */
  version: number;
  /** null : ce résultat n'est pas possible sur ce niveau. */
  juger(niveau: number, resultat: unknown): Jugement | null;
}

/** Le résultat d'un défi, relu avec les règles du jeu : un jeu de plus = un juge de plus. */
export const JUGES: Readonly<Record<JeuDefi, Juge>> = {
  tricycle: {
    version: 1,
    juger(niveau, resultat) {
      const trace = DEFIS.tricycle.envoi.safeParse(resultat).data;
      if (!trace) return null;
      const { clients } = niveauTricycle(niveau);
      let avant = 0;
      for (const [s, , servis] of trace) {
        // On ne sert que ceux qu'on a croisés, et personne ne rend son cornet.
        const croises = clients.filter((c) => c.s < s + DEVANT).length;
        if (servis < avant || servis > croises) return null;
        avant = servis;
      }
      return { score: avant, trace };
    },
  },
  pop: {
    version: 1,
    juger(niveau, resultat) {
      const coups = DEFIS.pop.envoi.safeParse(resultat).data;
      if (!coups) return null;
      let partie = commencer(niveauPop(niveau));
      const trace: number[] = [];
      for (const [a, b] of coups) {
        const suite = jouer(partie, a, b, false);
        if (!suite) return null;
        ({ partie } = suite);
        trace.push(partie.score);
      }
      // Une partie abandonnée ne compte pas.
      return partie.fin ? { score: partie.score, trace } : null;
    },
  },
};

/** Un cornet lancé en avance attrape un client encore devant (en pas de la route). */
const DEVANT = 700;
