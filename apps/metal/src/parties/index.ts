import {
  EMPLACEMENTS_METAL,
  PartieMetalSchema,
  type PartieMetal,
  type PartieMetalServeur,
} from '@foliii/protocol';
import { fusionner } from '../regles';
import { Serveur, type Stockage } from './serveur';

/** Un des trois emplacements, tel que cet appareil le connaît. */
interface Place {
  partie: PartieMetal | null;
  /** Dernière révision connue du serveur (0 : rien là-bas). */
  revision: number;
  /** La partie que le serveur garde à cette révision (null : aucune). */
  idServeur: string | null;
  /** Dernier changement (ms), pour CONTINUER. */
  majLe: number;
  /** Un changement (ou un effacement) attend d'être envoyé ; survit à un rechargement. */
  aEnvoyer: boolean;
}

const vide = (): Place => ({
  partie: null,
  revision: 0,
  idServeur: null,
  majLe: 0,
  aEnvoyer: false,
});
const depuisServeur = (s: PartieMetalServeur | null | undefined): Place =>
  s
    ? {
        partie: s.partie,
        revision: s.revision,
        idServeur: s.partie.id,
        majLe: Date.parse(s.majLe),
        aEnvoyer: false,
      }
    : vide();

/**
 * Les trois parties du joueur. Tout s'écrit d'abord sur l'appareil (le jeu ne s'arrête jamais
 * pour le réseau), puis part dans le compte. Sans compte, les parties restent sur l'appareil.
 */
export class Parties {
  private places: Place[];
  private readonly serveur: Serveur;
  private readonly cle: string;
  private file: Promise<void> = Promise.resolve();
  /** Prévient l'écran quand les parties du compte arrivent. */
  change: () => void = () => undefined;

  constructor(
    private readonly stockage: Stockage,
    leFetch: typeof fetch,
    private readonly maintenant: () => number,
  ) {
    this.serveur = new Serveur(stockage, leFetch);
    // Une clé par joueur : deux enfants sur la même tablette ne se mélangent pas.
    this.cle = `popcorn-metal.parties.${this.serveur.joueurId ?? 'appareil'}`;
    this.places = this.relire();
  }

  get dansLeCompte(): boolean {
    return this.serveur.joueurId !== null;
  }
  /** Tout est arrivé dans le compte. */
  get aJour(): boolean {
    return this.places.every((p) => !p.aEnvoyer);
  }
  get liste(): (PartieMetal | null)[] {
    return this.places.map((p) => p.partie);
  }
  trouver(id: string | null): PartieMetal | null {
    return this.liste.find((p) => p?.id === id) ?? null;
  }
  /** La dernière jouée. */
  get recente(): PartieMetal | null {
    const triees = this.places.filter((p) => p.partie).sort((a, b) => b.majLe - a.majLe);
    return triees[0]?.partie ?? null;
  }

  /** Range une partie neuve à la place `i` (vide), ou à la première place libre. */
  ajouter(partie: PartieMetal, i = this.places.findIndex((p) => !p.partie)): boolean {
    const place = this.places[i];
    if (!place || place.partie) return false;
    this.changer(place, partie);
    return true;
  }
  /** Change une partie si elle existe encore (elle a pu être effacée sur un autre appareil). */
  modifier(id: string, quoi: (p: PartieMetal) => PartieMetal): void {
    const place = this.places.find((p) => p.partie?.id === id);
    if (place?.partie) this.changer(place, quoi(place.partie));
  }
  effacer(id: string): void {
    const place = this.places.find((p) => p.partie?.id === id);
    if (place) this.changer(place, null);
  }

  private changer(place: Place, partie: PartieMetal | null): void {
    place.partie = partie;
    place.majLe = this.maintenant();
    // Une partie jamais envoyée s'efface sans rien demander au serveur.
    place.aEnvoyer = partie !== null || place.revision > 0;
    this.ecrire();
    void this.envoyer();
  }

  /** Relit le compte, puis envoie ce qui attend. */
  synchroniser(): Promise<void> {
    return this.enFile(async () => {
      const recues = await this.serveur.lire();
      if (!recues) return;
      const du = (i: number) => recues.find((r) => r.emplacement === i + 1) ?? null;
      this.places.forEach((p, i) => {
        if (!p.aEnvoyer) this.places[i] = depuisServeur(du(i));
      });
      this.places.forEach((p, i) => {
        if (p.aEnvoyer && p.revision !== (du(i)?.revision ?? 0)) this.accorder(i, du(i));
      });
      this.ecrire();
      this.change();
      await this.toutEnvoyer(false);
    });
  }

  /** `quitte` : la page se ferme, l'envoi doit lui survivre. */
  envoyer(quitte = false): Promise<void> {
    return this.enFile(() => this.toutEnvoyer(quitte));
  }

  /** Un seul échange à la fois, dans l'ordre. */
  private enFile(quoi: () => Promise<void>): Promise<void> {
    if (!this.dansLeCompte) return Promise.resolve();
    return (this.file = this.file.then(quoi, quoi));
  }

  private async toutEnvoyer(quitte: boolean): Promise<void> {
    // Un conflit s'accorde puis repart : quelques tours suffisent.
    for (let tour = 0; tour < 6; tour++) {
      const i = this.places.findIndex((p) => p.aEnvoyer);
      const place = this.places[i];
      if (!place) return;
      const partie = place.partie;
      const r = partie
        ? await this.serveur.enregistrer(i + 1, partie, place.revision, quitte)
        : await this.serveur.effacer(i + 1, place.revision, quitte);
      if (r.etat === 'panne') return;
      if (r.etat === 'conflit') {
        this.accorder(i, r.actuelle);
        this.change();
      } else {
        place.revision = r.revision;
        place.idServeur = partie?.id ?? null;
        // Le joueur a pu avancer pendant l'envoi : ce changement-là attend encore.
        if (place.partie === partie) place.aEnvoyer = false;
      }
      this.ecrire();
    }
  }

  /** Le serveur garde autre chose que prévu à la place `i` : un autre appareil est passé. */
  private accorder(i: number, actuelle: PartieMetalServeur | null): void {
    const locale = this.places[i]!;
    const { partie } = locale;
    this.places[i] = depuisServeur(actuelle);
    // Effacer une partie qui a encore été jouée ailleurs : on la garde, le joueur décidera.
    if (!partie) return;
    if (actuelle?.partie.id === partie.id) {
      this.places[i] = {
        ...this.places[i],
        partie: fusionner(partie, actuelle.partie),
        majLe: locale.majLe,
        aEnvoyer: true,
      };
    } else if (partie.id !== locale.idServeur) {
      // Partie neuve, inconnue du serveur : elle prend la première place libre.
      const libre = this.places.findIndex((p) => !p.partie && !p.aEnvoyer);
      if (libre >= 0)
        this.places[libre] = { ...vide(), partie, majLe: locale.majLe, aEnvoyer: true };
    }
    // Sinon elle a été effacée sur un autre appareil : elle ne revient pas.
  }

  private relire(): Place[] {
    let brut: unknown[] = [];
    try {
      const lu: unknown = JSON.parse(this.stockage.getItem(this.cle) ?? '[]');
      if (Array.isArray(lu)) brut = lu;
    } catch {
      // Stockage refusé ou abîmé : on repart du compte.
    }
    return Array.from({ length: EMPLACEMENTS_METAL }, (_, i) => {
      const p = (brut[i] ?? {}) as Partial<Place>;
      const partie = PartieMetalSchema.nullable().safeParse(p.partie);
      if (!partie.success || typeof p.revision !== 'number') return vide();
      return {
        partie: partie.data,
        revision: p.revision,
        idServeur: typeof p.idServeur === 'string' ? p.idServeur : null,
        majLe: typeof p.majLe === 'number' ? p.majLe : 0,
        aEnvoyer: p.aEnvoyer === true,
      };
    });
  }

  private ecrire(): void {
    try {
      this.stockage.setItem(this.cle, JSON.stringify(this.places));
    } catch {
      // Stockage refusé (navigation privée) : la partie vaut pour cette visite.
    }
  }
}
