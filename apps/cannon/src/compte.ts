import {
  ClassementCannonSchema,
  DuelCannonSchema,
  DuelsCannonSchema,
  ErreurSchema,
  EtatCannonSchema,
  NouvellesCannonSchema,
  ProgressionCannonSchema,
  fusionnerCannon,
  type DuelCannon,
  type LigneClassementCannon,
  type LigneDuelCannon,
  type NouvellesCannon,
  type PoulsCannon,
  type ProgressionCannon,
} from '@foliii/protocol';
import { ServeurJoueur, type Reponse, type Stockage } from '@foliii/navigateur/compte';
import { DEBUT, depenseDe, type Progression, type TirDuel } from './regles';

const cle = (joueurId: string | null): string =>
  `popcorn-cannon.sauvegarde.${joueurId ?? 'appareil'}`;
/** Un tir fait, pas encore arrivé au serveur. */
export interface TirEnRoute {
  ami: string;
  numero: number;
  rang: number;
  tir: TirDuel;
}
/** La toute première version, avant les comptes. */
const CLE_ANCIENNE = 'popcorn-cannon.progression';

/** Relu par le schéma : toujours les mêmes champs, dans le même ordre, donc facile à comparer. */
export const versCompte = (p: Progression): ProgressionCannon =>
  ProgressionCannonSchema.parse({
    version: 1,
    etoiles: Array.from({ length: p.niveau - 1 }, (_, i) => p.etoiles[i + 1] ?? 1),
    gagnees: p.pieces + depenseDe(p),
    ameliorations: p.ameliorations,
    style: p.style,
    styles: p.styles,
    equipe: p.equipe,
    cadeau: p.cadeau,
  } satisfies ProgressionCannon);
export const depuisCompte = (s: ProgressionCannon): Progression => ({
  niveau: s.etoiles.length + 1,
  etoiles: Object.fromEntries(s.etoiles.map((e, i) => [i + 1, e])),
  pieces: Math.max(0, s.gagnees - depenseDe(s)),
  ameliorations: s.ameliorations,
  style: s.style,
  styles: s.styles,
  equipe: s.equipe,
  cadeau: s.cadeau,
});

function lire(texte: string | null): ProgressionCannon | null {
  try {
    return ProgressionCannonSchema.safeParse(JSON.parse(texte ?? 'null')).data ?? null;
  } catch {
    return null;
  }
}
/** Une partie commencée avec la première version continue. */
function lireAncienne(texte: string | null): ProgressionCannon | null {
  try {
    const p = JSON.parse(texte ?? 'null') as Progression | null;
    return p ? versCompte({ ...DEBUT, ...p }) : null;
  } catch {
    return null;
  }
}
const pareil = (a: ProgressionCannon, b: ProgressionCannon | null): boolean =>
  JSON.stringify(a) === JSON.stringify(b);
const memesChoix = (a: ProgressionCannon, b: ProgressionCannon): boolean =>
  JSON.stringify([a.equipe, a.style]) === JSON.stringify([b.equipe, b.style]);

/**
 * Ce que le joueur a gagné. Tout s'écrit d'abord sur l'appareil (le jeu n'attend jamais le
 * réseau), puis part dans le compte. Sans compte, la progression reste sur l'appareil.
 */
export class Compte {
  /** Prévient l'écran quand un autre appareil est allé plus loin. */
  change: () => void = () => undefined;
  readonly joueurId: string | null;
  private garde: ProgressionCannon;
  /** La progression du serveur, la dernière fois qu'il a répondu ; null : pas encore. */
  private connue: ProgressionCannon | null = null;
  private readonly serveur: ServeurJoueur;
  /** L'équipe ou l'habillage choisis ici ne sont pas encore dans le compte. */
  private choix: boolean;
  private file: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly stockage: Stockage,
    leFetch: typeof fetch,
  ) {
    this.serveur = new ServeurJoueur(stockage, leFetch, '/api/cannon');
    this.joueurId = this.serveur.joueurId;
    this.choix = stockage.getItem(this.cleChoix) === '1';
    const sienne = lire(stockage.getItem(cle(this.joueurId)));
    const vide = versCompte(DEBUT);
    // Ce qui a été joué ici sans compte rejoint le premier compte qui s'y connecte.
    const autres = [
      this.joueurId ? lire(stockage.getItem(cle(null))) : null,
      lireAncienne(stockage.getItem(CLE_ANCIENNE)),
    ].filter((p) => p !== null);
    this.garde = autres.reduce((a, b) => fusionnerCannon(b, a), sienne ?? autres[0] ?? vide);
    if (autres.length === 0 || !this.ecrire(this.joueurId, this.garde)) return;
    try {
      stockage.setItem(CLE_ANCIENNE, 'null');
      if (this.joueurId) stockage.setItem(cle(null), 'null');
    } catch {
      // La prochaine ouverture refera le même mélange, sans rien perdre.
    }
  }

  get progression(): Progression {
    return depuisCompte(this.garde);
  }
  garder(p: Progression): void {
    const avant = this.garde;
    this.garde = versCompte(p);
    if (!memesChoix(avant, this.garde)) this.noterChoix(true);
    this.ecrire(this.joueurId, this.garde);
    void this.synchroniser(false);
  }

  /** Envoie ce qui attend ; avec `demander`, relit aussi le compte. false : injoignable. */
  synchroniser(demander = true): Promise<boolean> {
    if (!this.joueurId) return Promise.resolve(false);
    // Un seul échange à la fois, dans l'ordre.
    const suite = this.file.then(async () => {
      if ((demander || !this.connue) && !this.recevoir(await this.serveur.appel('GET', 'moi')))
        return false;
      // Rien de neuf : rien à envoyer.
      if (pareil(this.garde, this.connue)) return true;
      const progression = this.garde;
      const r = await this.serveur.appel('PUT', 'progression', { progression });
      if (r?.statut === 200 && memesChoix(progression, this.garde)) this.noterChoix(false);
      return this.recevoir(r);
    });
    this.file = suite;
    return suite;
  }

  /** Moi et mes amis, une fois mes derniers niveaux partis ; null : injoignable. */
  async classement(): Promise<LigneClassementCannon[] | null> {
    await this.synchroniser(false);
    const r = await this.serveur.appel('GET', 'classement');
    return r?.statut === 200
      ? (ClassementCannonSchema.safeParse(r.json).data?.lignes ?? null)
      : null;
  }

  /** Mes duels avec chaque ami, une fois mon équipe partie ; null : injoignable. */
  async duels(): Promise<LigneDuelCannon[] | null> {
    await this.synchroniser(false);
    const r = await this.serveur.appel('GET', 'duels');
    return r?.statut === 200 ? (DuelsCannonSchema.safeParse(r.json).data?.duels ?? null) : null;
  }
  /** Le duel avec cet ami : le lire, le défier, dire qu'on a vu la fin. */
  async duel(ami: string, quoi: 'lire' | 'defier' | 'vu' = 'lire'): Promise<DuelCannon | null> {
    const [methode, suite] = quoi === 'lire' ? ['GET', ''] : ['POST', quoi === 'vu' ? '/vu' : ''];
    const r = await this.serveur.appel(methode!, `duels/${ami}${suite}`);
    return r?.statut === 200 ? (DuelCannonSchema.safeParse(r.json).data ?? null) : null;
  }
  /** « Je suis là », et ce que ça m'apprend ; null : injoignable. */
  async pouls(p: PoulsCannon): Promise<NouvellesCannon | null> {
    const r = await this.serveur.appel('POST', 'pouls', p);
    return r?.statut === 200 ? (NouvellesCannonSchema.safeParse(r.json).data ?? null) : null;
  }
  /** 'refuse' : le serveur n'en veut pas, inutile de le renvoyer. null : injoignable. */
  async envoyerTir({ ami, ...corps }: TirEnRoute): Promise<DuelCannon | 'refuse' | null> {
    const r = await this.serveur.appel('POST', `duels/${ami}/tirs`, corps);
    if (r?.statut === 200) return DuelCannonSchema.safeParse(r.json).data ?? null;
    // Un compte en pause attend : le tir partira après.
    const erreur = ErreurSchema.safeParse(r?.json).data?.erreur ?? '';
    return ['partieInvalide', 'conflit', 'pasAmis'].includes(erreur) ? 'refuse' : null;
  }

  private recevoir(r: Reponse): boolean {
    const lu = r?.statut === 200 ? EtatCannonSchema.safeParse(r.json).data : undefined;
    if (!lu) return false;
    this.connue = lu.progression ?? versCompte(DEBUT);
    const avant = this.garde;
    const { equipe, style } = this.connue;
    // L'équipe et l'habillage du compte, sauf si le joueur vient d'en choisir d'autres ici.
    this.garde = fusionnerCannon(this.connue, this.choix ? avant : { ...avant, equipe, style });
    this.ecrire(this.joueurId, this.garde);
    if (!pareil(this.garde, avant)) this.change();
    return true;
  }

  private get cleChoix(): string {
    return `${cle(this.joueurId)}.choix`;
  }
  private noterChoix(oui: boolean): void {
    this.choix = oui;
    try {
      this.stockage.setItem(this.cleChoix, oui ? '1' : '0');
    } catch {
      // Plus de place : le choix tient jusqu'à la fermeture du jeu.
    }
  }

  private ecrire(joueurId: string | null, p: ProgressionCannon): boolean {
    try {
      this.stockage.setItem(cle(joueurId), JSON.stringify(p));
      return true;
    } catch {
      // Plus de place sur l'appareil : la partie continue, sans sauvegarde.
      return false;
    }
  }
}
