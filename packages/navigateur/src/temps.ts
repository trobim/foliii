/**
 * Le temps de jeu et les limites des parents (docs/decisions/0020-page-des-parents.md). Tout s'écrit
 * d'abord sur l'appareil : sans Internet, on compte et on respecte les limites reçues la dernière
 * fois. Ce qui se voit est dans tempsEcran.ts.
 */
import { PARENTS } from '@foliii/content/parents';
import {
  LIGNES_TEMPS_MAX,
  TempsReponseSchema,
  type JeuCompte,
  type NoterTemps,
  type ReglesTemps,
  type TempsReponse,
} from '@foliii/protocol';
import { ServeurJoueur, type Stockage } from './compte';

const MINUTE_MS = 60_000;
/** L'horloge de l'appareil n'est corrigée que si elle est vraiment à côté. */
const ECART_MS = 5 * MINUTE_MS;

const deux = (n: number) => String(n).padStart(2, '0');
export const jourLocal = (d: Date) =>
  `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;

export interface Reste {
  /** Infini : aucune limite. Négatif : dépassé depuis ce temps. */
  ms: number;
  cause: 'temps' | 'calme';
}

/** Combien de temps on peut encore jouer. `jouees` : aujourd'hui, tous appareils, en ms. */
export function resteDe(regles: ReglesTemps | null, jouees: number, maintenant: Date): Reste {
  if (!regles) return { ms: Infinity, cause: 'temps' };
  const { semaine, weekend, calme, plus } = regles;
  const jour = jourLocal(maintenant);
  const limite = maintenant.getDay() % 6 === 0 ? weekend : semaine;
  const enPlus = plus?.jour === jour ? plus.minutes : 0;
  const temps = limite === null ? Infinity : (limite + enPlus) * MINUTE_MS - jouees;

  let nuit = Infinity;
  if (calme) {
    const debut = new Date(maintenant);
    debut.setHours(calme.debut, 0, 0, 0);
    const h = maintenant.getHours();
    const dedans =
      calme.debut < calme.fin
        ? h >= calme.debut && h < calme.fin
        : h >= calme.debut || h < calme.fin;
    // Après minuit, elles ont commencé hier ; passées pour aujourd'hui, elles reviennent demain.
    if (dedans && debut > maintenant) debut.setDate(debut.getDate() - 1);
    if (!dedans && debut <= maintenant) debut.setDate(debut.getDate() + 1);
    nuit = debut.getTime() - maintenant.getTime();
  }
  // Du temps donné pour tout de suite passe même pendant les heures calmes.
  const donne = plus && plus.minutes > 0 ? plus.jusqua - maintenant.getTime() : -Infinity;
  return {
    ms: Math.max(Math.min(temps, nuit), donne),
    cause: nuit <= 0 && temps > 0 ? 'calme' : 'temps',
  };
}

/** Le serveur, vu d'ici ; `null` : injoignable, ou il refuse. */
export interface ServeurTemps {
  joueurId: string | null;
  noter: (corps: NoterTemps) => Promise<TempsReponse | null>;
  demander: () => Promise<boolean>;
}

export function serveurTemps(stockage: Stockage, leFetch: typeof fetch): ServeurTemps {
  const serveur = new ServeurJoueur(stockage, leFetch, '/api');
  return {
    joueurId: serveur.joueurId,
    noter: async (corps) => {
      const r = await serveur.appel('POST', 'temps', corps);
      return r?.statut === 200 ? (TempsReponseSchema.safeParse(r.json).data ?? null) : null;
    },
    demander: async () => (await serveur.appel('POST', 'temps/demande'))?.statut === 200,
  };
}

interface Carnet {
  appareil: string;
  /** Jour → jeu → secondes, sur cet appareil. */
  jours: Record<string, Partial<Record<JeuCompte, number>>>;
  /** Ce jour-là, sur ses autres appareils. */
  ailleurs: { jour: string; secondes: number };
  regles: ReglesTemps | null;
  /** Heure du serveur moins celle de l'appareil. */
  decalage: number;
}

const cle = (joueurId: string) => `foliii.temps.v1.${joueurId}`;

/** Le temps d'un joueur sur cet appareil. Sans compte, rien n'est compté ni limité. */
export class Chrono {
  /** Le reste de seconde pas encore écrit. */
  private miettes = 0;
  /** Stockage refusé : on compte pour cette visite. */
  private memoire: Carnet | null = null;

  constructor(
    private readonly stockage: Stockage,
    private readonly serveur: ServeurTemps,
    private readonly horloge: () => number = Date.now,
  ) {}

  get compte(): boolean {
    return this.serveur.joueurId !== null;
  }
  get regles(): ReglesTemps | null {
    return this.lire()?.regles ?? null;
  }

  ajouter(jeu: JeuCompte, ms: number): void {
    this.miettes += ms;
    const secondes = Math.floor(this.miettes / 1000);
    const carnet = secondes > 0 ? this.lire() : null;
    if (!carnet) return;
    this.miettes -= secondes * 1000;
    const jour = (carnet.jours[jourLocal(this.maintenant(carnet))] ??= {});
    jour[jeu] = Math.min(86_400, (jour[jeu] ?? 0) + secondes);
    this.ecrire(carnet);
  }

  reste(): Reste {
    const carnet = this.lire();
    if (!carnet) return { ms: Infinity, cause: 'temps' };
    const maintenant = this.maintenant(carnet);
    const jour = jourLocal(maintenant);
    const ici = Object.values(carnet.jours[jour] ?? {}).reduce((n, s) => n + s, 0);
    const ailleurs = carnet.ailleurs.jour === jour ? carnet.ailleurs.secondes : 0;
    return resteDe(carnet.regles, (ici + ailleurs) * 1000, maintenant);
  }

  /** Envoie le temps joué et reçoit les limites. Faux : on garde celles d'avant. */
  async synchroniser(encore = false): Promise<boolean> {
    const envoye = this.lire();
    if (!envoye) return false;
    const jour = jourLocal(this.maintenant(envoye));
    const lignes = Object.entries(envoye.jours)
      .flatMap(([j, jeux]) =>
        Object.entries(jeux).map(([jeu, secondes]) => ({
          jour: j,
          jeu: jeu as JeuCompte,
          secondes,
        })),
      )
      .sort((a, b) => b.jour.localeCompare(a.jour))
      .slice(0, LIGNES_TEMPS_MAX);
    const r = await this.serveur.noter({ appareil: envoye.appareil, jour, lignes });
    // On a pu jouer pendant l'envoi : on relit avant d'écrire.
    const carnet = r && this.lire();
    if (!r || !carnet) return false;
    const decalage = r.maintenant - this.horloge();
    carnet.decalage = Math.abs(decalage) > ECART_MS ? decalage : 0;
    const vraiJour = jourLocal(this.maintenant(carnet));
    // Un autre jour, reçu, ne sert plus ici ; ni un jour « futur » d'une horloge mal réglée.
    for (const j of Object.keys(carnet.jours)) if (j !== vraiJour) delete carnet.jours[j];
    this.ecrire({ ...carnet, ailleurs: { jour, secondes: r.ailleurs }, regles: r.regles });
    // On a demandé le mauvais jour : une seule fois de plus, avec le bon.
    if (vraiJour !== jour && !encore) return this.synchroniser(true);
    return true;
  }

  demander(): Promise<boolean> {
    return this.serveur.demander();
  }

  private maintenant(carnet: Carnet): Date {
    return new Date(this.horloge() + carnet.decalage);
  }

  private lire(): Carnet | null {
    const { joueurId } = this.serveur;
    if (joueurId === null) return null;
    if (this.memoire) return structuredClone(this.memoire);
    try {
      const lu = JSON.parse(this.stockage.getItem(cle(joueurId)) ?? 'null') as Carnet | null;
      if (lu && typeof lu.appareil === 'string' && lu.jours && lu.ailleurs) return lu;
    } catch {
      // Illisible : on repart à neuf, le serveur sait déjà ce qui a été joué.
    }
    return {
      appareil: crypto.randomUUID(),
      jours: {},
      ailleurs: { jour: '', secondes: 0 },
      regles: null,
      decalage: 0,
    };
  }

  private ecrire(carnet: Carnet): void {
    try {
      this.stockage.setItem(cle(this.serveur.joueurId!), JSON.stringify(carnet));
      this.memoire = null;
    } catch {
      this.memoire = carnet;
    }
  }
}

/** Les réglages communs de l'écran, en ms. */
export const DELAIS = {
  prevenir: PARENTS.prevenirMinutes * MINUTE_MS,
  finir: PARENTS.finirMinutes * MINUTE_MS,
  inactif: PARENTS.inactifMinutes * MINUTE_MS,
} as const;
