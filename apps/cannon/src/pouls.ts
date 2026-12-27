import type { NouvellesCannon, PoulsCannon } from '@foliii/protocol';

/** Un battement toutes les… en millisecondes. Le serveur nous croit partis bien après. */
export const RYTHME = {
  ...{ menu: 4000, niveau: 10_000, salle: 800, duel: 3000 },
  /** L'ami est là ; puis la fin du duel, devant le score. */
  ...{ direct: 800, fin: 1500 },
} as const;
/** Le serveur ne répond pas : on espace, jusqu'à ce qu'il revienne. */
const PANNE_MAX = 15_000;

/**
 * « Je suis là » : tant que le jeu est à l'écran, il le dit au serveur et reçoit les invitations
 * et la visée de l'ami. Une question à la fois ; rien ne part quand la page est cachée.
 */
export class Pouls {
  private minuterie = 0;
  /** Change à chaque relance : une réponse d'avant ne relance pas une deuxième boucle. */
  private tour = 0;
  private pannes = 0;

  constructor(
    private readonly envoyer: (p: PoulsCannon) => Promise<NouvellesCannon | null>,
    private readonly ou: () => PoulsCannon,
    private readonly rythme: () => number,
    /** Personne ne regarde : page cachée, téléphone debout. */
    private readonly cache: () => boolean,
    private readonly recu: (n: NouvellesCannon | null, dit: PoulsCannon) => void,
  ) {}

  /** Tout de suite : l'écran vient de changer. */
  relancer(): void {
    clearTimeout(this.minuterie);
    const tour = ++this.tour;
    this.minuterie = window.setTimeout(() => void this.battre(tour), 0);
  }
  private async battre(tour: number): Promise<void> {
    const depart = Date.now();
    if (!this.cache()) {
      const dit = this.ou();
      const n = await this.envoyer(dit);
      if (tour !== this.tour) return;
      this.pannes = n ? 0 : this.pannes + 1;
      this.recu(n, dit);
      // La réponse a pu changer d'écran, et tout relancer.
      if (tour !== this.tour) return;
    }
    const panne = this.pannes ? Math.min(PANNE_MAX, 1000 * 2 ** this.pannes) : 0;
    const reste = Math.max(200, panne, this.rythme() - (Date.now() - depart));
    this.minuterie = window.setTimeout(() => void this.battre(tour), reste);
  }
}
