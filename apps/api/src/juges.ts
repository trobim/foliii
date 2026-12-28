import { TYPES } from '@foliii/content';
import { rejouerDefi } from '@foliii/game-core/piste';
import { commencer, creerNiveau, jouer } from '@foliii/pop/regles';
import { defaut, resout } from '@foliii/machine/regles';
import { DEFIS, TRACE_TRICYCLE, type JeuDefi } from '@foliii/protocol';
import { lireSiege } from '@foliii/steam/regles';
import { ALLURE, creerNiveau as niveauTricycle, TURBO } from '@foliii/tricycle/regles';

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
  /**
   * Quand répondre n'est pas refaire la même chose : ce que vaut la réponse à `trace`, pour lui et
   * pour celui qui a lancé le défi.
   */
  repondre?(trace: unknown, resultat: unknown): { score: number; contre: number } | null;
}

/** Le résultat d'un défi, relu avec les règles du jeu : un jeu de plus = un juge de plus. */
export const JUGES: Readonly<Record<JeuDefi, Juge>> = {
  tricycle: {
    version: 1,
    juger(niveau, resultat) {
      const trace = DEFIS.tricycle.envoi.safeParse(resultat).data;
      if (!trace) return null;
      const { clients, vitesse } = niveauTricycle(niveau);
      const vite = Math.max(...vitesse) * ALLURE.vite * TURBO.vitesse;
      let avant = 0;
      for (const [i, [s, , servis]] of trace.entries()) {
        // Personne ne roule plus vite que le turbo à fond ; une seconde de marge pour l'écran.
        if (s > vite * (i * TRACE_TRICYCLE.pas + 1)) return null;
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
  machine: {
    version: 1,
    juger(_, resultat) {
      const invente = DEFIS.machine.envoi.safeParse(resultat).data;
      return invente && !defaut(invente) ? { score: 0, trace: invente } : null;
    },
    repondre(trace, resultat) {
      const invente = DEFIS.machine.trace.safeParse(trace).data;
      const lu = DEFIS.machine.reponse.safeParse(resultat);
      if (!invente || !lu.success) return null;
      // Il a demandé la solution : le point va à celui qui a inventé.
      if (lu.data === null) return { score: 0, contre: 1 };
      return resout(invente, lu.data) ? { score: 1, contre: 0 } : null;
    },
  },
  steam: {
    version: 1,
    juger(niveau, resultat) {
      const trace = DEFIS.steam.envoi.safeParse(resultat).data;
      const score = trace ? lireSiege(niveau, trace) : null;
      return score === null ? null : { score, trace };
    },
  },
  farm: {
    version: 1,
    juger(niveau, resultat) {
      const trace = DEFIS.farm.envoi.safeParse(resultat).data;
      if (!trace || !TYPES.some((t) => t.id === trace.coureur.type)) return null;
      const score = rejouerDefi(niveau, trace.gestes);
      return score === null ? null : { score, trace };
    },
  },
};

/** Fabriquer un niveau de Pop prend jusqu'à une seconde : on garde les derniers. */
const niveaux = new Map<number, ReturnType<typeof creerNiveau>>();
const NIVEAUX_GARDES = 40;
function niveauPop(numero: number): ReturnType<typeof creerNiveau> {
  const n = niveaux.get(numero) ?? creerNiveau(numero);
  niveaux.delete(numero);
  niveaux.set(numero, n);
  if (niveaux.size > NIVEAUX_GARDES) niveaux.delete(niveaux.keys().next().value!);
  return n;
}

/** Un cornet lancé en avance attrape un client encore devant (en pas de la route). */
const DEVANT = 700;
