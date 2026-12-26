import {
  PartieFinieSchema,
  PARTIES_PAR_ENVOI,
  type JeuANiveaux,
  type PartieFinie,
} from '@foliii/protocol';
import { ServeurJoueur, type Stockage } from './compte';

/** Une seule file pour tous les jeux : celui qui s'ouvre envoie ce que les autres ont laissé. */
const cle = (joueurId: string) => `foliii.parties.v1.${joueurId}`;
/** Sans Internet, on garde les dernières. */
const FILE_MAX = 500;
/** La progression passe d'abord : les statistiques peuvent attendre. */
const ATTENTE_MS = 3000;

const deux = (n: number) => String(n).padStart(2, '0');
const jourLocal = (d: Date) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;

/**
 * Les parties finies, pour les statistiques de l'admin : le jeu, le niveau, gagné ou raté, le jour.
 * Rien sans compte. Le jeu n'attend jamais : tout s'écrit sur l'appareil et part quand il peut.
 */
export class CarnetParties {
  private readonly serveur: ServeurJoueur;
  private envoi: Promise<void> | null = null;
  private attente: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly stockage: Stockage,
    leFetch: typeof fetch,
    private readonly jeu: JeuANiveaux,
  ) {
    this.serveur = new ServeurJoueur(stockage, leFetch, '/api');
    if (this.lire().length) this.prevoir();
  }

  noter(niveau: string | number, gagne: boolean): void {
    if (!this.serveur.joueurId) return;
    try {
      const partie: PartieFinie = {
        id: crypto.randomUUID(),
        jeu: this.jeu,
        niveau: String(niveau),
        gagne,
        jour: jourLocal(new Date()),
      };
      this.ecrire([...this.lire(), partie].slice(-FILE_MAX));
    } catch {
      // Un vieux navigateur sans `randomUUID` : la partie n'est pas comptée, le jeu continue.
      return;
    }
    this.prevoir();
  }

  /** Envoie tout ce qui attend, par paquets ; s'arrête à la première panne. */
  envoyer(): Promise<void> {
    this.envoi ??= this.vider().finally(() => (this.envoi = null));
    return this.envoi;
  }

  private prevoir(): void {
    clearTimeout(this.attente);
    this.attente = setTimeout(() => void this.envoyer(), ATTENTE_MS);
  }

  private async vider(): Promise<void> {
    for (;;) {
      const parties = this.lire().slice(0, PARTIES_PAR_ENVOI);
      if (!parties.length) return;
      const r = await this.serveur.appel('POST', 'parties', { parties });
      // 400 : le serveur n'en voudra jamais, les garder bloquerait les suivantes.
      if (r?.statut !== 200 && r?.statut !== 400) return;
      const partis = new Set(parties.map((p) => p.id));
      // Stockage refusé : on s'arrête, sinon le même paquet repartirait sans fin.
      if (!this.ecrire(this.lire().filter((p) => !partis.has(p.id)))) return;
    }
  }

  private lire(): PartieFinie[] {
    if (!this.serveur.joueurId) return [];
    try {
      const lu: unknown = JSON.parse(this.stockage.getItem(cle(this.serveur.joueurId)) ?? '[]');
      return Array.isArray(lu) ? lu.filter((p) => PartieFinieSchema.safeParse(p).success) : [];
    } catch {
      return [];
    }
  }

  private ecrire(parties: PartieFinie[]): boolean {
    try {
      this.stockage.setItem(cle(this.serveur.joueurId!), JSON.stringify(parties));
      return true;
    } catch {
      return false;
    }
  }
}
