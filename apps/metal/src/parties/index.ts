import {
  EMPLACEMENTS_METAL,
  PartieMetalSchema,
  type LigneClassementMetal,
  type PartieMetal,
  type PartieMetalServeur,
} from '@foliii/protocol';
import { fusionner, garderBoss } from '../regles';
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
  /** Un envoi est parti sans réponse : le serveur l'a peut-être reçu. */
  sansReponse: boolean;
  /**
   * Partie effacée ici avant que le serveur ait confirmé l'avoir reçue : s'il l'a quand même,
   * elle doit partir de là-bas aussi.
   */
  effacee: string | null;
}

const vide = (): Place => ({
  partie: null,
  revision: 0,
  idServeur: null,
  majLe: 0,
  aEnvoyer: false,
  sansReponse: false,
  effacee: null,
});
const depuisServeur = (s: PartieMetalServeur | null | undefined): Place =>
  s
    ? {
        ...vide(),
        partie: s.partie,
        revision: s.revision,
        idServeur: s.partie.id,
        majLe: Date.parse(s.majLe),
      }
    : vide();

/** Une clé par joueur : deux enfants sur la même tablette ne se mélangent pas. */
const cle = (joueurId: string | null): string => `popcorn-metal.parties.${joueurId ?? 'appareil'}`;

/**
 * Les trois parties du joueur. Tout s'écrit d'abord sur l'appareil (le jeu ne s'arrête jamais
 * pour le réseau), puis part dans le compte. Sans compte, les parties restent sur l'appareil.
 */
export class Parties {
  private places: Place[];
  /** Parties jouées hors ligne ou sans compte, quand les trois places du compte sont prises. */
  private attente: PartieMetal[];
  private readonly serveur: Serveur;
  private file: Promise<void> = Promise.resolve();
  /** Prévient l'écran quand les parties du compte arrivent. */
  change: () => void = () => undefined;

  constructor(
    private readonly stockage: Stockage,
    leFetch: typeof fetch,
    private readonly maintenant: () => number,
  ) {
    this.serveur = new Serveur(stockage, leFetch);
    ({ places: this.places, attente: this.attente } = this.relire(this.serveur.joueurId));
  }

  get joueurId(): string | null {
    return this.serveur.joueurId;
  }
  get dansLeCompte(): boolean {
    return this.serveur.joueurId !== null;
  }
  get sessionFinie(): boolean {
    return this.serveur.sessionFinie;
  }
  /** Combien de parties attendent qu'une place se libère. */
  get enAttente(): number {
    return this.attente.length;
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
    const neuve = place?.partie && quoi(place.partie);
    if (place && neuve && neuve !== place.partie) this.changer(place, neuve);
  }
  /**
   * Comme `modifier`, pour ce que le jeu ajoute tout seul (cadeau, mission) : la partie n'est pas
   * « jouée ici en dernier » pour autant, et ne passe pas devant celle d'un autre appareil.
   */
  completer(id: string, quoi: (p: PartieMetal) => PartieMetal): void {
    const place = this.places.find((p) => p.partie?.id === id);
    const majLe = place?.majLe ?? 0;
    this.modifier(id, quoi);
    if (!place || place.majLe === majLe) return;
    place.majLe = majLe;
    this.ecrire();
  }
  effacer(id: string): void {
    const place = this.places.find((p) => p.partie?.id === id);
    if (!place) return;
    this.changer(place, null);
    this.caser();
  }

  private changer(place: Place, partie: PartieMetal | null): void {
    if (!partie && place.sansReponse) place.effacee = place.partie?.id ?? null;
    place.partie = partie;
    place.majLe = this.maintenant();
    place.aEnvoyer = true;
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
        if (p.aEnvoyer) return;
        const place = (this.places[i] = depuisServeur(du(i)));
        if (!p.partie || !place.partie) return;
        const partie = garderBoss(place.partie, p.partie);
        place.aEnvoyer = partie !== place.partie;
        place.partie = partie;
      });
      this.places.forEach((p, i) => {
        if (p.aEnvoyer && p.revision !== (du(i)?.revision ?? 0)) this.accorder(i, du(i));
      });
      this.adopter();
      this.caser();
      this.ecrire();
      this.change();
      await this.toutEnvoyer();
    });
  }

  envoyer(): Promise<void> {
    return this.enFile(() => this.toutEnvoyer());
  }

  /** Le classement entre amis, une fois mes derniers scores partis ; null : injoignable. */
  async classement(): Promise<LigneClassementMetal[] | null> {
    await this.envoyer();
    return this.serveur.classement();
  }

  /** Cadeaux du jour ouverts sur la page des jeux ; null : injoignable, ou pas de compte. */
  async cadeaux(): Promise<number | null> {
    // Dans la file : un jeton ne se rafraîchit qu'une fois.
    let numero: number | null = null;
    await this.enFile(async () => {
      numero = await this.serveur.cadeaux();
    });
    return numero;
  }

  /** Un seul échange à la fois, dans l'ordre. */
  private enFile(quoi: () => Promise<void>): Promise<void> {
    if (!this.dansLeCompte) return Promise.resolve();
    return (this.file = this.file.then(quoi, quoi));
  }

  private async toutEnvoyer(): Promise<void> {
    // Un conflit s'accorde puis repart : quelques tours suffisent.
    for (let tour = 0; tour < 6; tour++) {
      const i = this.places.findIndex((p) => p.aEnvoyer);
      const place = this.places[i];
      if (!place) return;
      const partie = place.partie;
      if (partie) {
        place.sansReponse = true;
        this.ecrire();
      }
      const r = partie
        ? await this.serveur.enregistrer(i + 1, partie, place.revision)
        : await this.serveur.effacer(i + 1, place.revision);
      if (r.etat === 'panne') return;
      if (r.etat === 'conflit') {
        this.accorder(i, r.actuelle);
        this.change();
      } else {
        place.revision = r.revision;
        place.idServeur = partie?.id ?? null;
        place.sansReponse = false;
        place.effacee = null;
        // Le joueur a pu avancer (ou effacer) pendant l'envoi : ce changement-là attend encore.
        place.aEnvoyer = place.partie !== partie;
      }
      this.ecrire();
    }
  }

  /** Le serveur garde autre chose que prévu à la place `i` : un autre appareil est passé. */
  private accorder(i: number, actuelle: PartieMetalServeur | null): void {
    const locale = this.places[i]!;
    const { partie } = locale;
    if (actuelle && actuelle.partie.id === locale.effacee) {
      // Notre envoi était arrivé sans que la réponse revienne : on efface ou on remplace.
      locale.revision = actuelle.revision;
      locale.idServeur = locale.effacee;
      locale.effacee = null;
      locale.sansReponse = false;
      return;
    }
    this.places[i] = depuisServeur(actuelle);
    // Effacer une partie qui a encore été jouée ailleurs : on la garde, le joueur décidera.
    if (!partie) return;
    if (actuelle?.partie.id === partie.id) {
      const { majLe } = this.places[i];
      const iciDernier = locale.majLe >= majLe;
      this.places[i] = {
        ...this.places[i],
        partie: iciDernier
          ? fusionner(partie, actuelle.partie)
          : fusionner(actuelle.partie, partie),
        majLe: Math.max(locale.majLe, majLe),
        aEnvoyer: true,
      };
    } else if (partie.id !== locale.idServeur) {
      // Partie neuve, inconnue du serveur : elle prendra la première place libre.
      this.attente.push(partie);
      this.caser();
    }
    // Sinon elle a été effacée sur un autre appareil : elle ne revient pas.
  }

  /** Les parties en attente prennent les places libres. */
  private caser(): void {
    while (this.attente[0] && this.ajouter(this.attente[0])) this.attente.shift();
    this.ecrire();
  }

  /** Les parties faites sur cet appareil sans compte rejoignent le compte qui s'y connecte. */
  private adopter(): void {
    const sansCompte = this.relire(null);
    const orphelines = sansCompte.places.flatMap((p) => p.partie ?? []);
    if (orphelines.length === 0) return;
    this.attente.push(...orphelines);
    this.ecrire();
    this.ranger(null, [], []);
  }

  private relire(joueurId: string | null): { places: Place[]; attente: PartieMetal[] } {
    let lu: { places?: Partial<Place>[]; attente?: unknown } = {};
    try {
      lu = Object(JSON.parse(this.stockage.getItem(cle(joueurId)) ?? '{}')) as typeof lu;
    } catch {
      // Stockage refusé ou abîmé : on repart du compte.
    }
    const places = Array.from({ length: EMPLACEMENTS_METAL }, (_, i) => {
      const p = Object(lu.places?.[i]) as Partial<Place>;
      const partie = PartieMetalSchema.nullable().safeParse(p.partie);
      if (!partie.success || typeof p.revision !== 'number') return vide();
      return {
        partie: partie.data,
        revision: p.revision,
        idServeur: typeof p.idServeur === 'string' ? p.idServeur : null,
        majLe: typeof p.majLe === 'number' ? p.majLe : 0,
        aEnvoyer: p.aEnvoyer === true,
        sansReponse: p.sansReponse === true,
        effacee: typeof p.effacee === 'string' ? p.effacee : null,
      };
    });
    const attente = PartieMetalSchema.array().safeParse(lu.attente);
    return { places, attente: attente.success ? attente.data : [] };
  }

  private ecrire(): void {
    this.ranger(this.serveur.joueurId, this.places, this.attente);
  }

  private ranger(joueurId: string | null, places: Place[], attente: PartieMetal[]): void {
    try {
      this.stockage.setItem(cle(joueurId), JSON.stringify({ places, attente }));
    } catch {
      // Stockage refusé (navigation privée) : la partie vaut pour cette visite.
    }
  }
}
