import {
  DuelCannonSchema,
  DuelsCannonSchema,
  ErreurSchema,
  NouvellesCannonSchema,
  ProgressionCannonSchema,
  SAUVEGARDE_CANNON,
  type DuelCannon,
  type LigneDuelCannon,
  type NouvellesCannon,
  type PoulsCannon,
  type ProgressionCannon,
} from '@foliii/protocol';
import type { Stockage } from '@foliii/navigateur/compte';
import { CompteJeu } from '@foliii/navigateur/compteJeu';
import { DEBUT, depenseDe, type Progression, type TirDuel } from './regles';

const cle = (quoi: string): string => `popcorn-cannon.sauvegarde.${quoi}`;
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

const VIDE = versCompte(DEBUT);

function lire(texte: string | null): ProgressionCannon {
  try {
    return ProgressionCannonSchema.safeParse(JSON.parse(texte ?? 'null')).data ?? VIDE;
  } catch {
    return VIDE;
  }
}
/**
 * Une partie commencée avec la première version continue : elle rejoint celle de l'appareil. Rendue
 * seulement s'il n'y a plus de place pour l'écrire : elle vaut pour cette visite, puis on réessaie.
 */
function reprendreAncienne(stockage: Stockage): ProgressionCannon | null {
  let suite: ProgressionCannon | null = null;
  try {
    const p = JSON.parse(stockage.getItem(CLE_ANCIENNE) ?? 'null') as Progression | null;
    if (!p) return null;
    suite = reunir(versCompte({ ...DEBUT, ...p }), lire(stockage.getItem(cle('appareil'))));
    stockage.setItem(cle('appareil'), JSON.stringify(suite));
    stockage.setItem(CLE_ANCIENNE, 'null');
    return null;
  } catch {
    return suite;
  }
}
const reunir = (autre: ProgressionCannon, ici: ProgressionCannon): ProgressionCannon =>
  ici === VIDE ? autre : SAUVEGARDE_CANNON.fusionner(autre, ici);
const memesChoix = (a: ProgressionCannon, b: ProgressionCannon): boolean =>
  JSON.stringify([a.equipe, a.style]) === JSON.stringify([b.equipe, b.style]);

/** Ce que le joueur a gagné, sur l'appareil et dans son compte ; et ses duels. */
export class Compte extends CompteJeu<ProgressionCannon> {
  /** L'équipe ou l'habillage choisis ici ne sont pas encore dans le compte. */
  private choix: boolean;

  constructor(stockage: Stockage, leFetch: typeof fetch) {
    const pasEcrite = reprendreAncienne(stockage);
    super(stockage, leFetch, {
      jeu: 'cannon',
      sauvegarde: SAUVEGARDE_CANNON,
      cle,
      vide: VIDE,
      lire,
    });
    if (pasEcrite) this.garde = reunir(pasEcrite, this.garde);
    this.choix = stockage.getItem(this.cleChoix) === '1';
  }

  get progression(): Progression {
    return depuisCompte(this.garde);
  }
  garder(p: Progression): void {
    const suite = versCompte(p);
    if (!memesChoix(this.garde, suite)) this.noterChoix(true);
    this.ranger(suite);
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

  /** L'équipe et l'habillage du compte, sauf si le joueur vient d'en choisir d'autres ici. */
  protected override rapprocher(connue: ProgressionCannon, ici: ProgressionCannon) {
    const { equipe, style } = connue;
    return super.rapprocher(connue, this.choix ? ici : { ...ici, equipe, style });
  }
  protected override envoyee(p: ProgressionCannon): void {
    if (memesChoix(p, this.garde)) this.noterChoix(false);
  }

  private get cleChoix(): string {
    return `${this.cle(this.joueurId)}.choix`;
  }
  private noterChoix(oui: boolean): void {
    this.choix = oui;
    try {
      this.stockage.setItem(this.cleChoix, oui ? '1' : '0');
    } catch {
      // Plus de place : le choix tient jusqu'à la fermeture du jeu.
    }
  }
}
