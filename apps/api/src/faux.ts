/**
 * Faux dépôt et fausse authentification en mémoire, pour les tests des routes.
 * Ils imitent les règles des fonctions SQL (réservation atomique, révision, limite d'avis).
 */
import {
  DIFFICULTES_METAL,
  ListeLettresSchema,
  avatarParDefaut,
  EMPLACEMENTS_METAL,
  type AccesJeu,
  type Avatar,
  type DifficulteMetal,
  type EnvoyerCadeau,
  type InscrireAppareil,
  type Lettre,
  type Limites,
  type NoterTemps,
  type PageParents,
  type PartieFinie,
  type Session,
  type Plantage,
  type PlantageVu,
  type Statistiques,
  type JeuGarde,
} from '@foliii/protocol';
import {
  echecsPourBloquer,
  PLANTAGES,
  STATISTIQUES,
  type GenreNotification,
  PARENTS,
} from '@foliii/content';
import { AuthIndisponible, type Authentification } from './auth.ts';
import { empreinte } from './codes.ts';
import { creerApp, type Deps } from './app.ts';
import type { ClesVapid, ResultatEnvoi } from './pousse.ts';
import { sommerTemps } from './depot.ts';
import type {
  AmitieLigne,
  AnnonceLigne,
  AttenteLigne,
  AvisLigne,
  DefiLigne,
  DuelCannonLigne,
  ClassementLigne,
  Depot,
  MessageLigne,
  ParentsLigne,
  PresentCannonLigne,
  RecordsVus,
  RangMachineLigne,
  RangJeuLigne,
  RecordMetalLigne,
  JoueurLigne,
  OffrirLigne,
  OuvrirLigne,
  SauvegardeLigne,
} from './depot.ts';

type Amitie = { a: string; b: string; demandeur: string; etat: 'demande' | 'amis' };
type CadeauFaux = {
  id: number;
  de: string | null;
  pour: string;
  contenu: unknown;
  jour: string;
  ouvertLe: number | null;
  creeLe: number;
};
type EmojiFaux = {
  id: number;
  de: string;
  pour: string;
  emoji: string;
  lu: boolean;
  creeLe: number;
};

type PopFaux = {
  progression: unknown;
  revision: number;
  niveaux: number;
  bonus: number;
  gouters: number;
  fleurs: number;
};
type JourPopFaux = { points: number; lot: string | null; bouquet: boolean; puzzle: number };

const paire = (x: string, y: string) => (x < y ? `${x}|${y}` : `${y}|${x}`);

type Invitation = {
  id: number;
  codeHash: string;
  code: string | null;
  nom: string;
  creePar: string | null;
  places: number;
  pieces: number | null;
  amis: string[];
  groupe: number | null;
  parente: number | null;
  apercu: string;
  admin: boolean;
  reserveLe: number | null;
  utilisePar: string | null;
  utiliseLe: number | null;
  expireLe: number | null;
  creeLe: number;
};

type AppareilFaux = AttenteLigne['appareil'] & {
  joueurId: string;
  choix: GenreNotification[];
  jour: string | null;
  envoyees: number;
  rappelLe: string | null;
};

type ArgsJeu = Parameters<Depot['enregistrerJeu']>;

export class FauxDepot implements Depot {
  joueurs = new Map<string, JoueurLigne & { pseudoCle: string }>();
  fermes = new Map<string, { donnees: unknown; version: number; revision: number }>();
  invitations: Invitation[] = [];
  avis: (Omit<AvisLigne, 'pseudo' | 'creeLe'> & { joueurId: string; creeLe: number })[] = [];
  echecs: { id: number; pseudoCle: string; ip: string | null; le: number }[] = [];
  /** Jetons d'accès émis avant cet instant refusés, par joueur. */
  sessionsDepuis = new Map<string, number>();
  private prochaineTentative = 1;
  /** Simule un autre enfant qui prend le pseudo pendant la création. */
  volerPseudoALaCreation = false;

  /* J5 : imitent les fonctions SQL de 20261212180000_amis.sql. */
  amities = new Map<string, Amitie>();
  cadeaux: CadeauFaux[] = [];
  emojis: EmojiFaux[] = [];
  private dernierEmojiId = 0;
  /** joueur|quoi|jour → envois comptés. */
  limites = new Map<string, number>();
  classement = new Map<string, ClassementLigne>();
  /* Cadeau du jour : joueur → cadeaux ouverts. */
  private cadeauxJour = new Map<string, { numero: number; jour: string }>();
  /* Popcorn Metal : joueur|emplacement → partie. */
  partiesMetal = new Map<
    string,
    { joueurId: string; emplacement: number; donnees: unknown; revision: number; majLe: number }
  >();
  private derniereRevisionMetal = 0;
  /* Popcorn Metal : joueur|niveau → record. */
  recordsMetal = new Map<string, RecordMetalLigne>();
  /* Popcorn Pop : imite les fonctions SQL de 20261225190000_pop.sql. */
  private popJoueurs = new Map<string, PopFaux>();
  /** joueur|jour → sa journée. */
  private popJours = new Map<string, JourPopFaux>();
  /** Appelé juste avant l'écriture d'une progression (simule un autre appareil). */
  avantEcriturePop: (() => Promise<unknown>) | null = null;
  /* Les jeux à niveaux, jeu|joueur → sa ligne : imite enregistrer_progression_<jeu> (SQL). */
  jeux = new Map<string, { progression: unknown; revision: number } & RangJeuLigne>();
  /** Appelé juste avant l'écriture d'une progression (simule un autre appareil). */
  avantEcritureJeu: (() => Promise<unknown>) | null = null;
  /* Popcorn Machine : imite la fonction SQL de 20261226100000_machine.sql. */
  machineJoueurs = new Map<string, RangMachineLigne>();
  /** Appelé juste avant l'écriture atomique d'un cadeau (simule un autre appareil). */
  avantEcritureCadeau: (() => void) | null = null;
  /** Simule une panne de la base sur le classement (la sauvegarde ne doit pas échouer). */
  classementEnPanne = false;

  constructor(private readonly horloge: () => number) {}

  async ajouterInvitation(code: string, options: { admin?: boolean; expireLe?: number } = {}) {
    const inv: Invitation = {
      id: Math.max(0, ...this.invitations.map((i) => i.id)) + 1,
      codeHash: await empreinte(code),
      code: null,
      nom: '',
      creePar: null,
      places: 1,
      pieces: null,
      amis: [],
      groupe: null,
      parente: null,
      apercu: code.slice(0, 4),
      admin: options.admin ?? false,
      reserveLe: null,
      utilisePar: null,
      utiliseLe: null,
      expireLe: options.expireLe ?? null,
      creeLe: this.horloge(),
    };
    this.invitations.push(inv);
    return inv;
  }

  async joueurParId(id: string) {
    const j = this.joueurs.get(id);
    return j
      ? {
          id: j.id,
          pseudo: j.pseudo,
          avatar: j.avatar,
          admin: j.admin,
          sessionsDepuis: this.sessionsDepuis.get(id) ?? null,
          pause: this.pauses.has(id),
        }
      : null;
  }
  async joueurParCle(cle: string) {
    const j = [...this.joueurs.values()].find((x) => x.pseudoCle === cle);
    return j ? { id: j.id, pseudo: j.pseudo, avatar: j.avatar, admin: j.admin } : null;
  }
  async utiliserInvitation(codeHash: string) {
    const t = this.horloge();
    const i = this.invitations.find(
      (x) =>
        x.codeHash === codeHash &&
        x.utiliseLe === null &&
        (x.reserveLe === null || x.reserveLe < t - 10 * 60_000) &&
        (x.expireLe === null || x.expireLe > t),
    );
    if (!i) return null;
    if (i.places > 1) {
      const abandonnee = (x: Invitation) =>
        x.parente === i.id && x.utiliseLe === null && (x.reserveLe ?? 0) < t - 10 * 60_000;
      this.invitations = this.invitations.filter((x) => !abandonnee(x));
      if (this.invitations.filter((x) => x.parente === i.id).length >= i.places) return null;
      const place = {
        ...i,
        id: Math.max(...this.invitations.map((x) => x.id)) + 1,
        codeHash: '',
        code: null,
        places: 1,
        parente: i.id,
        reserveLe: t,
        creeLe: t,
      };
      this.invitations.push(place);
      return { id: place.id, admin: false };
    }
    i.reserveLe = t;
    return { id: i.id, admin: i.admin };
  }
  async libererInvitation(id: number) {
    this.invitations = this.invitations.filter(
      (x) => x.id !== id || x.parente === null || x.utiliseLe !== null,
    );
    const i = this.invitations.find((x) => x.id === id);
    if (i && i.utiliseLe === null) i.reserveLe = null;
  }
  /** joueurs.cree_le. */
  creations = new Map<string, number>();
  async creerJoueur(n: Parameters<Depot['creerJoueur']>[0]) {
    const i = this.invitations.find((x) => x.id === n.invitationId);
    if (!i || i.utiliseLe !== null || i.reserveLe === null) throw new Error('non réservée');
    if (this.volerPseudoALaCreation || this.pseudoIndisponible(n.id, n.pseudoCle)) {
      return 'pseudoPris' as const;
    }
    this.joueurs.set(n.id, {
      id: n.id,
      pseudo: n.pseudo,
      pseudoCle: n.pseudoCle,
      avatar: avatarParDefaut(n.id),
      admin: i.admin,
    });
    this.creations.set(n.id, this.horloge());
    this.fermes.set(n.id, { donnees: structuredClone(n.ferme), version: n.version, revision: 1 });
    i.utilisePar = n.id;
    i.utiliseLe = this.horloge();
    i.code = null;
    return { admin: i.admin };
  }
  /** Anciens pseudos : clé → leur joueur (table pseudos_anciens). */
  pseudosAnciens = new Map<string, string>();
  private pseudoIndisponible(id: string, cle: string) {
    const ancien = this.pseudosAnciens.get(cle);
    return (
      [...this.joueurs.values()].some((j) => j.id !== id && j.pseudoCle === cle) ||
      (ancien !== undefined && ancien !== id)
    );
  }
  async choisirAvatar(id: string, avatar: Avatar) {
    this.joueurs.get(id)!.avatar = avatar;
  }
  async changerPseudo(id: string, pseudo: string, cle: string, jour: string, max: number) {
    const j = this.joueurs.get(id);
    if (!j) return 'joueurInconnu' as const;
    if (!this.compterEnvoi(id, 'pseudo', jour, max)) return 'tropDePseudos' as const;
    if (this.pseudoIndisponible(id, cle)) return 'pseudoPris' as const;
    if (j.pseudoCle !== cle) {
      this.pseudosAnciens.delete(cle);
      this.pseudosAnciens.set(j.pseudoCle, id);
    }
    Object.assign(j, { pseudo, pseudoCle: cle });
    return 'ok' as const;
  }
  async lireFerme(id: string) {
    const f = this.fermes.get(id);
    return f ? { donnees: structuredClone(f.donnees), revision: f.revision } : null;
  }
  async enregistrerFerme(id: string, donnees: unknown, version: number, attendue: number) {
    const f = this.fermes.get(id);
    if (!f) {
      this.fermes.set(id, { donnees: structuredClone(donnees), version, revision: 1 });
      return 1;
    }
    if (f.revision !== attendue) return null;
    f.donnees = structuredClone(donnees);
    f.version = version;
    f.revision += 1;
    return f.revision;
  }
  async lireCadeauJour(joueurId: string) {
    return this.cadeauxJour.get(joueurId) ?? null;
  }
  async ouvrirCadeauJour(joueurId: string, jour: string) {
    const avant = this.cadeauxJour.get(joueurId) ?? { numero: 0, jour: '' };
    if (avant.jour < jour) this.cadeauxJour.set(joueurId, { numero: avant.numero + 1, jour });
    return this.cadeauxJour.get(joueurId)!.numero;
  }
  async lirePartiesMetal(joueurId: string) {
    return [...this.partiesMetal.values()]
      .filter((p) => p.joueurId === joueurId)
      .sort((a, b) => a.emplacement - b.emplacement)
      .map((p) => ({
        emplacement: p.emplacement,
        revision: p.revision,
        majLe: new Date(p.majLe).toISOString(),
        donnees: structuredClone(p.donnees),
      }));
  }
  async enregistrerPartieMetal(
    joueurId: string,
    emplacement: number,
    donnees: unknown,
    attendue: number,
  ) {
    const cle = `${joueurId}|${emplacement}`;
    if ((this.partiesMetal.get(cle)?.revision ?? 0) !== attendue) return null;
    const revision = ++this.derniereRevisionMetal;
    this.partiesMetal.set(cle, {
      joueurId,
      emplacement,
      donnees: structuredClone(donnees),
      revision,
      majLe: this.horloge(),
    });
    // Comme la fonction SQL : un record ne fait que monter.
    const partie = donnees as {
      heros: string;
      niveaux?: Record<string, { score: number; difficulte?: DifficulteMetal }>;
    };
    for (const [niveau, { score, difficulte = 'moyen' }] of Object.entries(partie.niveaux ?? {})) {
      const cleRecord = `${joueurId}|${niveau}`;
      if (score <= 0) continue;
      const avant = this.recordsMetal.get(cleRecord);
      const mieux = score > (avant?.score ?? 0);
      this.recordsMetal.set(cleRecord, {
        joueurId,
        niveau,
        score: mieux ? score : avant!.score,
        heros: mieux ? partie.heros : avant!.heros,
        difficulte: DIFFICULTES_METAL.findLast((d) => d === difficulte || d === avant?.difficulte)!,
      });
    }
    return revision;
  }
  async recordsMetalDe(ids: readonly string[]) {
    return [...this.recordsMetal.values()].filter((r) => ids.includes(r.joueurId));
  }
  async niveauxPopDe(ids: readonly string[]) {
    return new Map(
      ids.flatMap((id): [string, number][] => {
        const p = this.popJoueurs.get(id);
        // Comme la base : pas de progression (loto ouvert sans avoir joué) donne 0.
        return p
          ? [[id, Number((p.progression as { niveau?: number } | null)?.niveau ?? null)]]
          : [];
      }),
    );
  }
  async effacerPartieMetal(joueurId: string, emplacement: number, revision: number) {
    const cle = `${joueurId}|${emplacement}`;
    const partie = this.partiesMetal.get(cle);
    if (partie?.revision !== revision) return false;
    this.garderSauvegarde(joueurId, 'metal', partie.donnees);
    return this.partiesMetal.delete(cle);
  }
  private popDe(id: string) {
    const vide = { progression: null, revision: 0, niveaux: 0, bonus: 0, gouters: 0, fleurs: 0 };
    if (!this.popJoueurs.has(id)) this.popJoueurs.set(id, vide);
    return this.popJoueurs.get(id)!;
  }
  private jourPop(id: string, jour: string) {
    const cle = `${id}|${jour}`;
    const vide = { points: 0, lot: null, bouquet: false, puzzle: 0 };
    if (!this.popJours.has(cle)) this.popJours.set(cle, vide);
    return this.popJours.get(cle)!;
  }
  async lirePop(id: string, jour: string) {
    const { progression, revision, bonus, gouters, fleurs } = this.popDe(id);
    const { lot, bouquet, puzzle } = this.jourPop(id, jour);
    return {
      ...{ progression: structuredClone(progression), revision, bonus, gouters, fleurs },
      ...{ lot, bouquet, puzzle },
    };
  }
  async enregistrerProgressionPop(
    id: string,
    progression: unknown,
    points: number,
    attendue: number,
    jour: string,
  ) {
    const avant = this.avantEcriturePop;
    this.avantEcriturePop = null;
    await avant?.();
    const p = this.popDe(id);
    if (p.revision !== attendue) return false;
    this.jourPop(id, jour).points += Math.max(0, points - p.niveaux);
    p.niveaux = Math.max(p.niveaux, points);
    p.progression = structuredClone(progression);
    p.revision++;
    return true;
  }
  async ouvrirLotoPop(
    ...[id, jour, lot, bouquet]: Parameters<Depot['ouvrirLotoPop']>
  ): Promise<boolean> {
    const [p, j] = [this.popDe(id), this.jourPop(id, jour)];
    if (j.lot !== null) return false;
    p.fleurs++;
    j.lot = lot.id;
    j.bouquet = p.fleurs % bouquet.palier === 0;
    const points = lot.points + (j.bouquet ? bouquet.points : 0);
    j.points += points;
    p.bonus += points;
    p.gouters += lot.gouters + (j.bouquet ? bouquet.gouters : 0);
    return true;
  }
  async noterPuzzlePop(id: string, jour: string, score: number) {
    const j = this.jourPop(id, jour);
    const gain = Math.max(0, score - j.puzzle);
    j.puzzle += gain;
    j.points += gain;
    this.popDe(id).bonus += gain;
  }
  async mangerGouterPop(id: string) {
    const p = this.popDe(id);
    if (p.gouters === 0) return false;
    p.gouters--;
    return true;
  }
  async classementPop(ids: readonly string[], lundi: string, jour: string) {
    return ids.flatMap((id) => {
      const p = this.popJoueurs.get(id);
      if (!p) return [];
      const semaine = [...this.popJours]
        .filter(([cle]) => cle.startsWith(`${id}|`))
        .filter(([cle]) => cle.slice(-10) >= lundi && cle.slice(-10) <= jour)
        .reduce((s, [, j]) => s + j.points, 0);
      const { puzzle } = this.jourPop(id, jour);
      return [{ joueurId: id, semaine, toujours: p.niveaux + p.bonus, puzzle }];
    });
  }
  async lireJeu(jeu: JeuGarde, id: string) {
    const { progression = null, revision = 0 } = this.jeux.get(`${jeu}|${id}`) ?? {};
    return { progression: structuredClone(progression), revision };
  }
  async enregistrerJeu(...[jeu, id, ligne, attendue, lundi]: ArgsJeu) {
    const autre = this.avantEcritureJeu;
    this.avantEcritureJeu = null;
    await autre?.();
    const vide = { revision: 0, gagnes: 0, points: 0, semaine: 0, lundi: null };
    const l = this.jeux.get(`${jeu}|${id}`) ?? vide;
    if (l.revision !== attendue) return false;
    this.jeux.set(`${jeu}|${id}`, {
      progression: structuredClone(ligne.progression),
      revision: l.revision + 1,
      gagnes: Math.max(l.gagnes, ligne.gagnes),
      points: Math.max(l.points, ligne.points),
      semaine: (l.lundi === lundi ? l.semaine : 0) + Math.max(0, ligne.points - l.points),
      lundi,
    });
    return true;
  }
  async rangsJeuDe(jeu: JeuGarde, ids: readonly string[]) {
    return new Map(
      ids.flatMap((id) => {
        const l = this.jeux.get(`${jeu}|${id}`);
        return l ? [[id, l] as const] : [];
      }),
    );
  }
  duelsCannon = new Map<string, DuelCannonLigne>();
  /** Appelé juste avant l'écriture d'un duel (simule l'autre joueur au même instant). */
  avantEcritureDuel: (() => Promise<unknown>) | null = null;
  async listerDuelsCannon(id: string) {
    return [...this.duelsCannon.values()]
      .filter((l) => l.a === id || l.b === id)
      .map((l) => ({ ...l, donnees: null }));
  }
  async lireDuelCannon(x: string, y: string) {
    return structuredClone(this.duelsCannon.get(paire(x, y)) ?? null);
  }
  async ecrireDuelCannon(l: DuelCannonLigne) {
    const autre = this.avantEcritureDuel;
    this.avantEcritureDuel = null;
    await autre?.();
    const avant = this.duelsCannon.get(paire(l.a, l.b));
    if ((avant?.revision ?? 0) !== l.revision) return false;
    this.duelsCannon.set(paire(l.a, l.b), {
      ...structuredClone(l),
      presentA: avant?.presentA ?? 0,
      presentB: avant?.presentB ?? 0,
      revision: l.revision + 1,
    });
    return true;
  }
  async noterPresenceDuelCannon(id: string, autreId: string, le: Date) {
    const l = this.duelsCannon.get(paire(id, autreId));
    if (l) l[l.a === id ? 'presentA' : 'presentB'] = le.getTime();
  }
  presentsCannonVus = new Map<string, PresentCannonLigne>();
  async noterPresentCannon(l: PresentCannonLigne) {
    this.presentsCannonVus.set(l.joueurId, structuredClone(l));
  }
  async presentsCannon(ids: readonly string[]) {
    return new Map([...this.presentsCannonVus].filter(([id]) => ids.includes(id)));
  }
  defis = new Map<string, DefiLigne>();
  /** Appelé juste avant l'écriture d'un défi (simule l'autre joueur au même instant). */
  avantEcritureDefi: (() => Promise<unknown>) | null = null;
  async listerDefis(id: string, jeu?: string) {
    return [...this.defis.values()]
      .filter((l) => (l.a === id || l.b === id) && (jeu === undefined || l.jeu === jeu))
      .map((l) => ({ ...structuredClone(l), trace: null }));
  }
  async lireDefi(jeu: string, x: string, y: string) {
    return structuredClone(this.defis.get(`${jeu}|${paire(x, y)}`) ?? null);
  }
  async ecrireDefi(l: DefiLigne) {
    const autre = this.avantEcritureDefi;
    this.avantEcritureDefi = null;
    await autre?.();
    const cle = `${l.jeu}|${paire(l.a, l.b)}`;
    if ((this.defis.get(cle)?.revision ?? 0) !== l.revision) return false;
    this.defis.set(cle, { ...structuredClone(l), revision: l.revision + 1 });
    return true;
  }
  presents = new Map<string, { jeu: string; le: number }>();
  async noterPresentDefis(id: string, jeu: string, le: Date) {
    this.presents.set(id, { jeu, le: le.getTime() });
  }
  async presentsDefis(jeu: string, ids: readonly string[], depuis: Date) {
    return new Set(
      ids.filter((id) => {
        const p = this.presents.get(id);
        return p?.jeu === jeu && p.le >= depuis.getTime();
      }),
    );
  }
  async enregistrerMachine(id: string, finis: number, lundi: string) {
    const l = this.machineJoueurs.get(id) ?? { finis: 0, semaine: 0, lundi: null };
    const neuf = {
      finis: Math.max(l.finis, finis),
      semaine: (l.lundi === lundi ? l.semaine : 0) + Math.max(0, finis - l.finis),
      lundi,
    };
    this.machineJoueurs.set(id, neuf);
    return neuf.finis;
  }
  async rangsMachineDe(ids: readonly string[]) {
    return new Map(
      ids.flatMap((id) => {
        const l = this.machineJoueurs.get(id);
        return l ? [[id, l] as const] : [];
      }),
    );
  }
  /* La page des jeux : imite 20261226150000_accueil.sql. */
  private annonce: AnnonceLigne | null = null;
  private derniereAnnonce = 0;
  private acces = new Map<string, Exclude<AccesJeu, 'tous'>>();
  private testeurs = new Set<string>();
  async lireAnnonce(maintenant: Date) {
    const a = this.annonce;
    return a && Date.parse(a.finitLe) > maintenant.getTime() ? a : null;
  }
  async publierAnnonce(texte: string, finitLe: string) {
    this.annonce = { id: ++this.derniereAnnonce, texte, finitLe };
    return this.annonce.id;
  }
  async retirerAnnonce() {
    this.annonce = null;
  }
  async lireAccesJeux() {
    return Object.fromEntries(this.acces);
  }
  async reglerAccesJeu(jeu: string, acces: AccesJeu) {
    if (acces === 'tous') this.acces.delete(jeu);
    else this.acces.set(jeu, acces);
  }
  async estTesteur(id: string) {
    return this.testeurs.has(id);
  }
  async reglerTesteur(id: string, testeur: boolean) {
    if (!this.joueurs.has(id)) return false;
    if (testeur) this.testeurs.add(id);
    else this.testeurs.delete(id);
    return true;
  }
  async lierAmis(x: string, y: string, maxAmis: number) {
    if (x === y || !this.joueurs.has(x) || !this.joueurs.has(y)) return 'joueurInconnu' as const;
    if (await this.sontAmis(x, y)) return 'amis' as const;
    if (this.nombreAmis(x) >= maxAmis || this.nombreAmis(y) >= maxAmis) return 'tropDAmis' as const;
    const [a, b] = x < y ? [x, y] : [y, x];
    this.amities.set(paire(x, y), { a, b, demandeur: a, etat: 'amis' });
    return 'amis' as const;
  }

  /* Groupes, numéro d'ami : imitent les fonctions SQL de 20261227220000_groupes_amis.sql. */
  groupes: { id: number; nom: string; membres: string[] }[] = [];
  numeros = new Map<string, { numero: string; expireLe: number }>();
  async listerGroupes() {
    return this.groupes.map(({ id, nom, membres }) => ({
      id,
      nom,
      membres: membres.flatMap((m) => {
        const j = this.joueurs.get(m);
        return j ? [{ id: m, pseudo: j.pseudo, avatar: j.avatar }] : [];
      }),
    }));
  }
  async groupesDe(joueurId: string) {
    return this.groupes.filter((g) => g.membres.includes(joueurId)).map((g) => structuredClone(g));
  }
  async reglerGroupe(
    { id, nom, ajouter, retirer }: Parameters<Depot['reglerGroupe']>[0],
    maxMembres: number,
    maxAmis: number,
  ) {
    let g = this.groupes.find((x) => x.id === id);
    if (id !== null && !g) return false;
    if (!g) {
      g = { id: Math.max(0, ...this.groupes.map((x) => x.id)) + 1, nom, membres: [] };
      this.groupes.push(g);
    }
    const { id: groupe } = g;
    g.nom = nom;
    g.membres = g.membres.filter((m) => !retirer.includes(m));
    for (const i of this.invitations) if (i.groupe === groupe && i.utiliseLe === null) i.nom = nom;
    for (const j of ajouter) await this.rejoindreGroupe(groupe, j, maxMembres, maxAmis);
    return true;
  }
  async effacerGroupe(id: number) {
    for (const i of this.invitations.filter((x) => x.groupe === id && x.parente === null))
      await this.effacerInvitation(i.id);
    for (const i of this.invitations) if (i.groupe === id) i.groupe = null;
    const avant = this.groupes.length;
    this.groupes = this.groupes.filter((g) => g.id !== id);
    return this.groupes.length < avant;
  }
  async rejoindreGroupe(groupe: number, joueurId: string, maxMembres: number, maxAmis: number) {
    const g = this.groupes.find((x) => x.id === groupe);
    if (!g || !this.joueurs.has(joueurId)) return 'inconnu' as const;
    if (g.membres.includes(joueurId)) return 'ok' as const;
    if (g.membres.length >= maxMembres) return 'plein' as const;
    for (const m of g.membres) await this.lierAmis(joueurId, m, maxAmis);
    g.membres.push(joueurId);
    return 'ok' as const;
  }
  async creerNumeroAmi(joueurId: string, minutes: number) {
    const t = this.horloge();
    const avant = this.numeros.get(joueurId);
    const numero =
      avant && avant.expireLe > t ? avant.numero : String(10_000 + this.numeros.size * 111);
    const expireLe = t + minutes * 60_000;
    this.numeros.set(joueurId, { numero, expireLe });
    return { numero, expireLe: new Date(expireLe).toISOString() };
  }
  async ajouterParNumero(
    moi: string,
    numero: string,
    jour: string,
    maxAmis: number,
    maxRecherches: number,
  ) {
    if (!this.compterEnvoi(moi, 'recherche', jour, maxRecherches))
      return { statut: 'tropDeDemandes' as const, ami: null };
    const ami = [...this.numeros].find(
      ([, n]) => n.numero === numero && n.expireLe > this.horloge(),
    )?.[0];
    if (!ami) return { statut: 'joueurInconnu' as const, ami: null };
    if (ami === moi) return { statut: 'soiMeme' as const, ami: null };
    if (await this.sontAmis(moi, ami)) return { statut: 'dejaAmis' as const, ami };
    return { statut: await this.lierAmis(moi, ami, maxAmis), ami };
  }
  async suggererAmis(joueurId: string, max: number) {
    const amisDe = (id: string) =>
      [...this.amities.values()]
        .filter((x) => x.etat === 'amis' && (x.a === id || x.b === id))
        .map((x) => this.joueurs.get(x.a === id ? x.b : x.a)!);
    const par = new Map<string, string[]>();
    for (const relais of amisDe(joueurId).filter((j) => !j.admin))
      for (const j of amisDe(relais.id))
        if (
          j.id !== joueurId &&
          !j.admin &&
          !this.pauses.has(j.id) &&
          !this.amities.has(paire(joueurId, j.id))
        )
          par.set(j.id, [...(par.get(j.id) ?? []), relais.pseudo].sort());
    return [...par]
      .sort(([, x], [, y]) => y.length - x.length)
      .slice(0, max)
      .map(([id, communs]) => {
        const { pseudo, avatar } = this.joueurs.get(id)!;
        return { id, pseudo, avatar, par: communs.slice(0, 2) };
      });
  }

  /* Revenir en arrière, pause : imite 20261226170000_sauvegardes.sql (sans les déclencheurs de la
     ferme : un test pose lui-même la copie de la veille). */
  private pauses = new Set<string>();
  sauvegardes: (SauvegardeLigne & { joueurId: string })[] = [];
  garderSauvegarde(joueurId: string, jeu: 'farm' | 'metal', donnees: unknown) {
    const id = Math.max(0, ...this.sauvegardes.map((s) => s.id)) + 1;
    const faiteLe = new Date(this.horloge()).toISOString();
    this.sauvegardes.unshift({ id, joueurId, jeu, faiteLe, donnees: structuredClone(donnees) });
    return id;
  }
  async reglerPause(id: string, pause: boolean) {
    if (!this.joueurs.has(id)) return false;
    if (pause) this.pauses.add(id);
    else this.pauses.delete(id);
    return true;
  }
  async listerSauvegardes(joueurId: string) {
    return this.sauvegardes
      .filter((s) => s.joueurId === joueurId)
      .map(({ id, jeu, faiteLe, donnees }) => ({ id, jeu, faiteLe, donnees }));
  }
  async revenirFerme(id: string, donnees: unknown, version: number) {
    const f = this.fermes.get(id);
    if (f) this.garderSauvegarde(id, 'farm', f.donnees);
    const revision = (f?.revision ?? 0) + 1;
    this.fermes.set(id, { donnees: structuredClone(donnees), version, revision });
  }
  async rendrePartieMetal(joueurId: string, id: number) {
    const s = this.sauvegardes.find((x) => x.id === id && x.joueurId === joueurId);
    if (s?.jeu !== 'metal') return 'inconnue' as const;
    for (let place = 1; place <= EMPLACEMENTS_METAL; place += 1) {
      if (this.partiesMetal.has(`${joueurId}|${place}`)) continue;
      await this.enregistrerPartieMetal(joueurId, place, s.donnees, 0);
      this.sauvegardes = this.sauvegardes.filter((x) => x !== s);
      return 'ok' as const;
    }
    return 'plein' as const;
  }

  /* Plantages : imite noter_plantage (20261227230000_plantages.sql). */
  plantages: (PlantageVu & { repareLe: string | null })[] = [];
  async noterPlantage(p: Plantage & { version: string }, oublierAvant: string) {
    this.plantages = this.plantages.filter((x) => x.dernierLe >= oublierAvant);
    const { jeu, moment, message, trace, version, appareil, navigateur, le } = p;
    const jour = `${le.slice(0, 10)}T12:00:00.000Z`;
    const v = this.plantages.find(
      (x) => x.jeu === jeu && x.moment === moment && x.message === message,
    );
    if (!v) {
      const tri = (x: { repare: boolean; dernierLe: string }) =>
        `${x.repare ? 0 : 1}${x.dernierLe}`;
      this.plantages.sort((x, y) => tri(y).localeCompare(tri(x)));
      this.plantages.splice(PLANTAGES.max - 1);
      this.plantages.push({
        ...{ jeu, moment, message, trace, version },
        id: Math.max(0, ...this.plantages.map((x) => x.id)) + 1,
        fois: 1,
        appareils: 1,
        sur: [{ appareil, navigateur, fois: 1 }],
        premierLe: jour,
        dernierLe: jour,
        repare: false,
        repareLe: null,
        revenu: false,
      });
      return true;
    }
    const revient = v.repareLe !== null && le > v.repareLe;
    v.fois++;
    v.appareils += Number(p.neuf);
    const ici = v.sur.find((s) => s.appareil === appareil && s.navigateur === navigateur);
    if (ici) ici.fois++;
    else v.sur.push({ appareil, navigateur, fois: 1 });
    v.sur.sort((x, y) => y.fois - x.fois);
    Object.assign(v, { trace, version });
    if (jour < v.premierLe) v.premierLe = jour;
    if (jour > v.dernierLe) v.dernierLe = jour;
    if (revient) Object.assign(v, { repare: false, repareLe: null, revenu: true });
    return revient;
  }
  async listerPlantages() {
    return [...this.plantages].sort((x, y) => y.dernierLe.localeCompare(x.dernierLe));
  }
  async reparerPlantage(id: number, repareLe: string) {
    const v = this.plantages.find((x) => x.id === id);
    if (v) Object.assign(v, { repare: true, repareLe, revenu: false });
    return v !== undefined;
  }
  async listerAdmins() {
    return [...this.joueurs.values()].filter((j) => j.admin).map((j) => j.id);
  }

  /* Statistiques : imite les fonctions SQL de 20261226140000_statistiques.sql. */
  parties: (PartieFinie & { joueurId: string })[] = [];
  async noterParties(joueurId: string, parties: PartieFinie[], oublierAvant: string) {
    this.parties = this.parties.filter((p) => p.jour >= oublierAvant);
    if (this.parties.filter((p) => p.joueurId === joueurId).length >= STATISTIQUES.partiesMax)
      return;
    for (const p of parties) {
      if (p.jour < oublierAvant || this.parties.some((x) => x.id === p.id)) continue;
      this.parties.push({ ...p, joueurId });
    }
  }
  /* Temps et parents : imite les fonctions SQL de 20261227224718_parents.sql. */
  temps: (PageParents['temps'][number] & { joueurId: string; appareil: string })[] = [];
  parents = new Map<string, ParentsLigne>();
  codesParents = new Map<string, { code: string; essais: number; bloque: number }>();
  async noterTemps(joueurId: string, { appareil, jour, lignes }: NoterTemps, oublier: string) {
    this.temps = this.temps.filter((l) => l.jour >= oublier);
    for (const l of lignes) {
      const deja = this.temps.find(
        (x) =>
          x.joueurId === joueurId &&
          x.appareil === appareil &&
          x.jour === l.jour &&
          x.jeu === l.jeu,
      );
      if (deja) deja.secondes = Math.max(deja.secondes, l.secondes);
      else this.temps.push({ ...l, joueurId, appareil });
    }
    return this.temps
      .filter((l) => l.joueurId === joueurId && l.jour === jour && l.appareil !== appareil)
      .reduce((n, l) => n + l.secondes, 0);
  }
  async lireTemps(joueurId: string, depuis: string) {
    return sommerTemps(this.temps.filter((l) => l.joueurId === joueurId && l.jour >= depuis));
  }
  async parentsDe(joueurId: string) {
    return this.parents.get(joueurId) ?? null;
  }
  async parentsParJeton(jeton: string) {
    return [...this.parents.values()].find((p) => p.jeton === jeton) ?? null;
  }
  async creerParents(joueurId: string, jeton: string) {
    const deja = this.parents.get(joueurId);
    if (deja) return deja.jeton;
    this.parents.set(joueurId, {
      joueurId,
      jeton,
      limites: { semaine: null, weekend: null, calme: null },
      plus: null,
      demandeLe: null,
      aCode: false,
    });
    return jeton;
  }
  async creerParentsCode(joueurId: string, jeton: string, code: string, creeApres: Date) {
    if (this.parents.has(joueurId) || this.creations.get(joueurId)! <= creeApres.getTime())
      return false;
    await this.creerParents(joueurId, jeton);
    return this.changerCodeParents(jeton, code);
  }
  async essayerCodeParents(joueurId: string, code: string) {
    const c = this.codesParents.get(joueurId);
    if (!c) return { bon: false, bloque: false };
    if (c.bloque > this.horloge()) return { bon: false, bloque: true };
    const bon = c.code === code;
    c.essais = bon ? 0 : c.essais + 1;
    const bloque = c.essais >= PARENTS.code.essais;
    if (bloque) {
      c.essais = 0;
      c.bloque = this.horloge() + PARENTS.code.pauseMinutes * 60_000;
    }
    return { bon, bloque };
  }
  async changerCodeParents(jeton: string, code: string) {
    const p = await this.parentsParJeton(jeton);
    if (!p) return false;
    p.aCode = true;
    this.codesParents.set(p.joueurId, { code, essais: 0, bloque: 0 });
    return true;
  }
  async couperParents(joueurId: string) {
    this.parents.delete(joueurId);
    this.codesParents.delete(joueurId);
  }
  async reglerLimites(jeton: string, limites: Limites) {
    const p = await this.parentsParJeton(jeton);
    if (p) p.limites = limites;
    return !!p;
  }
  async donnerPlus(jeton: string, jour: string, minutes: number) {
    const p = await this.parentsParJeton(jeton);
    if (!p) return false;
    p.plus = {
      jour,
      minutes: (p.plus?.jour === jour ? p.plus.minutes : 0) + minutes,
      jusqua: Math.max(this.horloge(), p.plus?.jusqua ?? 0) + minutes * 60_000,
    };
    p.demandeLe = null;
    return true;
  }
  async demanderPlus(joueurId: string, quand: Date) {
    const p = this.parents.get(joueurId);
    if (p) p.demandeLe = quand.getTime();
    return !!p;
  }

  /** Les venues ne viennent ici que des parties notées (la vraie base lit aussi les sauvegardes). */
  async statistiques(depuis: string, oublierAvant: string): Promise<Statistiques> {
    this.parties = this.parties.filter((p) => p.jour >= oublierAvant);
    const parties = this.parties.filter((p) => p.jour >= depuis);
    const compter = (x: unknown[]) => new Set(x).size;
    const jeux = [...new Set(parties.map((p) => p.jeu))];
    const niveaux = [...new Set(parties.map((p) => `${p.jeu} ${p.niveau}`))].map((cle) => {
      const ici = parties.filter((p) => `${p.jeu} ${p.niveau}` === cle);
      const { jeu, niveau } = ici[0]!;
      const ids = [...new Set(ici.map((p) => p.joueurId))];
      const rates = (id: string) => ici.filter((p) => p.joueurId === id && !p.gagne).length;
      return {
        jeu,
        niveau,
        joueurs: ids.length,
        bloques: ids.filter((id) => rates(id) >= echecsPourBloquer(jeu)).length,
        pasGagne: ids.filter((id) => !ici.some((p) => p.joueurId === id && p.gagne)).length,
      };
    });
    return {
      joueurs: compter(parties.map((p) => p.joueurId)),
      gagnes: compter(
        parties.filter((p) => p.gagne).map((p) => `${p.joueurId} ${p.jeu} ${p.niveau}`),
      ),
      jeux: Object.fromEntries(
        jeux.map((j) => [j, compter(parties.filter((p) => p.jeu === j).map((p) => p.joueurId))]),
      ),
      bloques: niveaux
        .filter((n) => n.bloques > 0)
        .sort((a, b) => b.bloques - a.bloques || b.pasGagne - a.pasGagne)
        .slice(0, STATISTIQUES.niveauxMontres),
    };
  }
  async noterTentative(cle: string, ip: string | null, depuis: Date) {
    const t = this.horloge();
    this.echecs = this.echecs.filter((e) => e.le >= t - 86_400_000);
    const id = this.prochaineTentative++;
    this.echecs.push({ id, pseudoCle: cle, ip, le: t });
    const recents = this.echecs.filter((e) => e.le >= depuis.getTime());
    return {
      id,
      echecsPseudo: recents.filter((e) => e.pseudoCle === cle).length,
      echecsIp: ip === null ? 0 : recents.filter((e) => e.ip === ip).length,
    };
  }
  async annulerTentative(id: number) {
    this.echecs = this.echecs.filter((e) => e.id !== id);
  }
  async effacerEchecs(cle: string) {
    this.echecs = this.echecs.filter((e) => e.pseudoCle !== cle);
  }
  async refuserJetonsAnciens(joueurId: string) {
    this.sessionsDepuis.set(joueurId, this.horloge());
  }
  async ajouterAvis(joueurId: string, a: Parameters<Depot['ajouterAvis']>[1], max: number) {
    const t = this.horloge();
    const recents = this.avis.filter((x) => x.joueurId === joueurId && x.creeLe > t - 86_400_000);
    if (recents.length >= max) return false;
    this.avis.push({
      id: this.avis.length + 1,
      joueurId,
      humeur: a.humeur,
      texte: a.texte,
      ecran: a.ecran ?? null,
      version: a.version ?? null,
      lu: false,
      fait: false,
      reponse: null,
      creeLe: t,
    });
    return true;
  }
  async creerInvitation(inv: Parameters<Depot['creerInvitation']>[0]) {
    this.invitations.push({
      id: Math.max(0, ...this.invitations.map((i) => i.id)) + 1,
      codeHash: inv.codeHash,
      code: inv.code,
      nom: inv.nom,
      creePar: inv.creePar,
      places: inv.places,
      pieces: inv.pieces,
      amis: inv.amis,
      groupe: inv.groupe,
      parente: null,
      apercu: inv.apercu,
      admin: false,
      reserveLe: null,
      utilisePar: null,
      utiliseLe: null,
      expireLe: inv.expireLe ? Date.parse(inv.expireLe) : null,
      creeLe: this.horloge(),
    });
  }
  /** Joueur → sa dernière sauvegarde (la vraie base la lit dans les tables des jeux). */
  vus = new Map<string, number>();
  async listerJoueurs() {
    return [...this.joueurs.values()].map(({ id, pseudo, avatar, admin }) => {
      const vu = this.vus.get(id);
      return {
        id,
        pseudo,
        avatar,
        admin,
        creeLe: new Date(this.horloge()).toISOString(),
        testeur: this.testeurs.has(id),
        pause: this.pauses.has(id),
        vuLe: vu === undefined ? null : new Date(vu).toISOString(),
      };
    });
  }
  async listerInvitations() {
    const iso = (t: number | null) => (t === null ? null : new Date(t).toISOString());
    const vues = this.invitations.filter((i) => i.parente === null || i.utiliseLe !== null);
    return vues.map((i) => ({
      id: i.id,
      places: i.places,
      arrives: vues.filter((x) => x.parente === i.id).length,
      groupe: i.groupe,
      apercu: i.apercu,
      nom: i.nom,
      code: i.code,
      utiliseePar: i.utilisePar ? (this.joueurs.get(i.utilisePar)?.pseudo ?? null) : null,
      reserveLe: iso(i.reserveLe),
      utiliseLe: iso(i.utiliseLe),
      expireLe: iso(i.expireLe),
      creeLe: new Date(i.creeLe).toISOString(),
    }));
  }
  async effacerInvitation(id: number) {
    const recente = (i: Invitation) =>
      i.utiliseLe === null && i.reserveLe !== null && i.reserveLe >= this.horloge() - 10 * 60_000;
    const i = this.invitations.find((x) => x.id === id);
    if (!i || i.admin || i.utiliseLe !== null || recente(i)) return false;
    if (this.invitations.some((x) => x.parente === id && recente(x))) return false;
    this.invitations = this.invitations.filter(
      (x) => x !== i && (x.parente !== id || x.utiliseLe !== null),
    );
    for (const x of this.invitations) if (x.parente === id) x.parente = null;
    return true;
  }
  async lireInvitation(id: number) {
    return this.invitations.find((x) => x.id === id) ?? null;
  }
  async listerAvis() {
    return this.avis.map(({ joueurId, creeLe, ...a }) => ({
      ...a,
      pseudo: this.joueurs.get(joueurId)?.pseudo ?? '?',
      creeLe: new Date(creeLe).toISOString(),
    }));
  }
  async marquerAvisFait(id: number) {
    const a = this.avis.find((x) => x.id === id);
    if (a) a.lu = a.fait = true;
    return !!a;
  }

  /* ---------- Lettres de l'admin ---------- */

  lettres: (Lettre & { joueurId: string; envoi: string | null })[] = [];
  private ecrire(adminId: string, joueurId: string, envoi: string | null, l: Partial<Lettre>) {
    this.lettres.push({
      id: this.lettres.length + 1,
      joueurId,
      envoi,
      de: this.joueurs.get(adminId)?.pseudo ?? null,
      texte: '',
      creeLe: new Date(this.horloge()).toISOString(),
      lue: false,
      avis: null,
      cadeau: null,
      ...l,
    });
  }
  async repondreAvis(adminId: string, id: number, texte: string) {
    const a = this.avis.find((x) => x.id === id);
    if (!a) return false;
    if (a.reponse !== null) return a.reponse === texte;
    a.lu = true;
    a.reponse = texte;
    this.ecrire(adminId, a.joueurId, null, {
      texte,
      avis: { humeur: a.humeur, texte: a.texte },
    });
    return true;
  }
  async auteurAvis(id: number) {
    return this.avis.find((x) => x.id === id)?.joueurId ?? null;
  }
  async envoyerCadeau(adminId: string, { envoi, joueurId, texte, cadeau }: EnvoyerCadeau) {
    for (const id of this.joueurs.keys()) {
      if (joueurId !== null && id !== joueurId) continue;
      if (this.lettres.some((l) => l.joueurId === id && l.envoi === envoi)) continue;
      this.ecrire(adminId, id, envoi, { texte, cadeau });
    }
    return this.lettres.filter((l) => l.envoi === envoi).length;
  }
  async lettresDe(joueurId: string) {
    return ListeLettresSchema.parse({
      lettres: this.lettres.filter((l) => l.joueurId === joueurId).reverse(),
    }).lettres;
  }
  async marquerLettreLue(joueurId: string, id: number) {
    const l = this.lettres.find((x) => x.id === id && x.joueurId === joueurId);
    if (l) l.lue = true;
    return !!l;
  }
  private readonly recuPar = new Map<number, string>();
  async prendreIndices(joueurId: string, appareil: string) {
    const siens: [number, number][] = [];
    for (const l of this.lettres) {
      if (l.joueurId !== joueurId || l.cadeau?.quoi !== 'indices') continue;
      if (!this.recuPar.has(l.id)) this.recuPar.set(l.id, appareil);
      if (this.recuPar.get(l.id) === appareil) siens.push([l.id, l.cadeau.nombre]);
    }
    return siens;
  }

  /* ---------- J5 ---------- */

  private pseudo(id: string | null) {
    return id ? (this.joueurs.get(id)?.pseudo ?? null) : null;
  }
  private nombreAmis(id: string) {
    return [...this.amities.values()].filter((x) => x.etat === 'amis' && (x.a === id || x.b === id))
      .length;
  }
  private compterEnvoi(joueur: string, quoi: string, jour: string, max: number) {
    const cle = `${joueur}|${quoi}|${jour}`;
    const n = this.limites.get(cle) ?? 0;
    if (n >= max) return false;
    this.limites.set(cle, n + 1);
    return true;
  }
  async listerAmities(id: string) {
    return [...this.amities.values()]
      .filter((x) => x.a === id || x.b === id)
      .map((x): AmitieLigne => {
        const autreId = x.a === id ? x.b : x.a;
        return {
          autreId,
          autrePseudo: this.pseudo(autreId) ?? '?',
          autreAvatar: this.joueurs.get(autreId)?.avatar ?? avatarParDefaut(autreId),
          etat: x.etat,
          demandeParMoi: x.demandeur === id,
        };
      });
  }
  /* Notifications : imitent les fonctions SQL de 20261226190000_notifications.sql. */
  cles: ClesVapid | null = null;
  appareils: AppareilFaux[] = [];
  attente: (Omit<AttenteLigne, 'appareil'> & { appareilId: number })[] = [];
  /** Jeu → nouveauté annoncée ; `null` : tous le sont déjà (comme après la migration). */
  annonces: Map<string, string> | null = null;
  recordsVus = new Map<string, RecordsVus>();
  tourneeLe = 0;
  private dernierId = 0;
  async clesNotifications(tirer: () => ClesVapid) {
    return (this.cles ??= tirer());
  }
  async inscrireAppareil(joueurId: string, a: InscrireAppareil, max: number) {
    const { endpoint, keys } = a.abonnement;
    const avant = this.appareils.find((x) => x.endpoint === endpoint);
    if (avant && avant.joueurId !== joueurId) {
      this.attente = this.attente.filter((n) => n.appareilId !== avant.id);
    }
    this.appareils = this.appareils.filter((x) => x !== avant);
    this.appareils.push({
      ...(avant ?? { id: ++this.dernierId, jour: null, envoyees: 0, rappelLe: null }),
      ...{ joueurId, endpoint, ...keys, choix: a.choix, langue: a.langue, fuseau: a.fuseau },
    });
    const siens = this.appareils.filter((x) => x.joueurId === joueurId);
    const trop = new Set(siens.slice(0, Math.max(0, siens.length - max)));
    this.appareils = this.appareils.filter((x) => !trop.has(x));
  }
  async oublierAppareil(endpoint: string, joueurId?: string) {
    this.appareils = this.appareils.filter(
      (a) => a.endpoint !== endpoint || (joueurId !== undefined && a.joueurId !== joueurId),
    );
    this.attente = this.attente.filter((n) => this.appareils.some((a) => a.id === n.appareilId));
  }
  async oublierAppareilsDe(joueurId: string) {
    for (const a of this.appareils.filter((x) => x.joueurId === joueurId)) {
      await this.oublierAppareil(a.endpoint);
    }
  }
  async deposerNotification(
    joueurs: string[] | null,
    genre: GenreNotification,
    etiquette: string,
    message: MessageLigne,
  ) {
    for (const a of this.appareils) {
      if (joueurs && !joueurs.includes(a.joueurId)) continue;
      if (!a.choix.includes(genre) || this.pauses.has(a.joueurId)) continue;
      const deja = this.attente.find((n) => n.appareilId === a.id && n.etiquette === etiquette);
      if (deja) deja.message = message;
      else this.attente.push({ id: ++this.dernierId, appareilId: a.id, etiquette, message });
    }
  }
  async notificationsEnAttente(joueurs: string[] | null) {
    return this.attente.flatMap(({ appareilId, ...n }) => {
      const a = this.appareils.find((x) => x.id === appareilId)!;
      return joueurs && !joueurs.includes(a.joueurId) ? [] : [{ ...n, appareil: a }];
    });
  }
  async retirerNotification(id: number) {
    const avant = this.attente.length;
    this.attente = this.attente.filter((n) => n.id !== id);
    return this.attente.length < avant;
  }
  async compterNotification(id: number, jour: string, max: number) {
    const a = this.appareils.find((x) => x.id === id);
    if (!a || (a.jour === jour && a.envoyees >= max)) return false;
    a.envoyees = a.jour === jour ? a.envoyees + 1 : 1;
    a.jour = jour;
    return true;
  }
  async appareilsPour(genre: GenreNotification) {
    return this.appareils.filter((a) => a.choix.includes(genre)).map((a) => ({ ...a }));
  }
  async noterRappel(id: number, jour: string) {
    const a = this.appareils.find((x) => x.id === id);
    if (!a || a.rappelLe === jour) return false;
    a.rappelLe = jour;
    return true;
  }
  async commencerTournee(maintenant: Date, depuis: Date) {
    if (this.tourneeLe >= depuis.getTime()) return false;
    this.tourneeLe = maintenant.getTime();
    return true;
  }
  async annoncerJeu(jeu: string, mot: string) {
    if (!this.annonces || this.annonces.get(jeu) === mot) return false;
    this.annonces.set(jeu, mot);
    return true;
  }
  async lireRecordsVus(joueurs: string[]) {
    return new Map([...this.recordsVus].filter(([id]) => joueurs.includes(id)));
  }
  async oublierRecordsVus(sauf: string[]) {
    for (const id of this.recordsVus.keys()) if (!sauf.includes(id)) this.recordsVus.delete(id);
  }
  async ecrireRecordsVus(joueurId: string, niveaux: RecordsVus) {
    this.recordsVus.set(joueurId, niveaux);
  }

  async sontAmis(a: string, b: string) {
    return this.amities.get(paire(a, b))?.etat === 'amis';
  }
  async demanderAmi(
    de: string,
    pseudoCle: string,
    jour: string,
    maxAmis: number,
    maxDemandes: number,
    maxRecherches: number,
  ) {
    if (!this.compterEnvoi(de, 'recherche', jour, maxRecherches)) return 'tropDeDemandes' as const;
    const pour = (await this.joueurParCle(pseudoCle))?.id;
    if (!pour) return 'joueurInconnu' as const;
    if (de === pour) return 'soiMeme' as const;
    const ligne = this.amities.get(paire(de, pour));
    if (ligne) {
      if (ligne.etat === 'amis') return 'dejaAmis' as const;
      if (ligne.demandeur === de) return 'dejaDemande' as const;
      if (this.nombreAmis(de) >= maxAmis || this.nombreAmis(pour) >= maxAmis) {
        return 'tropDAmis' as const;
      }
      ligne.etat = 'amis';
      return 'amis' as const;
    }
    if (this.nombreAmis(de) >= maxAmis) return 'tropDAmis' as const;
    if (!this.compterEnvoi(de, 'demande', jour, maxDemandes)) return 'tropDeDemandes' as const;
    const [a, b] = de < pour ? [de, pour] : [pour, de];
    this.amities.set(paire(de, pour), { a, b, demandeur: de, etat: 'demande' });
    return 'demande' as const;
  }
  async accepterAmi(moi: string, de: string, maxAmis: number) {
    const ligne = this.amities.get(paire(moi, de));
    if (moi === de || !ligne || ligne.etat !== 'demande' || ligne.demandeur !== de) {
      return 'pasDeDemande' as const;
    }
    if (this.nombreAmis(moi) >= maxAmis || this.nombreAmis(de) >= maxAmis) {
      return 'tropDAmis' as const;
    }
    ligne.etat = 'amis';
    return 'amis' as const;
  }
  async refuserDemande(moi: string, autre: string) {
    const cle = paire(moi, autre);
    if (this.amities.get(cle)?.etat !== 'demande') return false;
    return this.amities.delete(cle);
  }
  async retirerAmi(moi: string, autre: string) {
    return this.amities.delete(paire(moi, autre));
  }
  async envoyerEmoji(de: string, pour: string, emoji: string, jour: string, max: number) {
    if (!(await this.sontAmis(de, pour))) return 'pasAmis' as const;
    if (!this.compterEnvoi(de, 'emoji', jour, max)) return 'tropDEmojis' as const;
    this.emojis.push({
      // Comme une identité SQL : jamais réutilisé, même après « Vider ».
      id: ++this.dernierEmojiId,
      de,
      pour,
      emoji,
      lu: false,
      creeLe: this.horloge(),
    });
    return 'ok' as const;
  }
  async marquerEmojisLus(joueurId: string, ids: number[]) {
    for (const e of this.emojis) if (e.pour === joueurId && ids.includes(e.id)) e.lu = true;
  }
  async viderEmojisLus(joueurId: string) {
    this.emojis = this.emojis.filter((e) => e.pour !== joueurId || !e.lu);
  }
  async nouvelles(joueurId: string, jour: string, dessinsDepuis: number) {
    const iso = (t: number) => new Date(t).toISOString();
    return {
      cadeaux: this.cadeaux
        .filter((x) => x.pour === joueurId && x.ouvertLe === null)
        .map((x) => ({
          id: x.id,
          dePseudo: this.pseudo(x.de),
          contenu: structuredClone(x.contenu),
          creeLe: iso(x.creeLe),
        })),
      emojis: this.emojis
        .filter((x) => x.pour === joueurId && (!x.lu || x.creeLe >= dessinsDepuis))
        .sort((a, b) => Number(a.lu) - Number(b.lu) || b.creeLe - a.creeLe)
        .map((x) => ({
          id: x.id,
          dePseudo: this.pseudo(x.de) ?? '?',
          emoji: x.emoji,
          creeLe: iso(x.creeLe),
          lu: x.lu,
        })),
      demandes: [...this.amities.values()].filter(
        (x) =>
          x.etat === 'demande' &&
          x.demandeur !== joueurId &&
          (x.a === joueurId || x.b === joueurId),
      ).length,
      cadeauxDuJour: this.cadeaux.filter((x) => x.de === joueurId && x.jour === jour).length,
    };
  }
  async lireCadeau(id: number, pour: string) {
    const x = this.cadeaux.find((c) => c.id === id && c.pour === pour && c.ouvertLe === null);
    return x
      ? {
          id: x.id,
          dePseudo: this.pseudo(x.de),
          contenu: structuredClone(x.contenu),
          creeLe: new Date(x.creeLe).toISOString(),
        }
      : null;
  }
  async offrirCadeau(o: OffrirLigne) {
    this.avantEcritureCadeau?.();
    const f = this.fermes.get(o.donneur);
    if (!f) return 'conflit' as const;
    if (!(await this.sontAmis(o.donneur, o.pour))) return 'pasAmis' as const;
    const duJour = this.cadeaux.filter((x) => x.de === o.donneur && x.jour === o.jour).length;
    if (duJour >= o.maxParJour) return 'cadeauDejaFait' as const;
    if (f.revision !== o.revisionAttendue) return 'conflit' as const;
    f.donnees = structuredClone(o.donnees);
    f.version = o.version;
    f.revision += 1;
    this.cadeaux.push({
      id: this.cadeaux.length + 1,
      de: o.donneur,
      pour: o.pour,
      contenu: structuredClone(o.contenu),
      jour: o.jour,
      ouvertLe: null,
      creeLe: this.horloge(),
    });
    return { revision: f.revision };
  }
  async ouvrirCadeau(o: OuvrirLigne) {
    this.avantEcritureCadeau?.();
    const x = this.cadeaux.find((c) => c.id === o.cadeauId && c.pour === o.joueurId);
    if (!x || x.ouvertLe !== null) return 'introuvable' as const;
    const f = this.fermes.get(o.joueurId);
    if (!f || f.revision !== o.revisionAttendue) return 'conflit' as const;
    f.donnees = structuredClone(o.donnees);
    f.version = o.version;
    f.revision += 1;
    x.ouvertLe = this.horloge();
    return { revision: f.revision };
  }
  async classementDe(ids: string[]) {
    if (this.classementEnPanne) throw new Error('base : classement (panne)');
    return new Map(
      ids.flatMap((id) => {
        const l = this.classement.get(id);
        return l ? [[id, { ...l }] as const] : [];
      }),
    );
  }
  async ecrireClassement(joueurId: string, ligne: ClassementLigne) {
    if (this.classementEnPanne) throw new Error('base : classement (panne)');
    this.classement.set(joueurId, { ...ligne });
  }
}

export class FausseAuth implements Authentification {
  utilisateurs = new Map<string, { email: string; motDePasse: string }>();
  /** jeton d'accès → id et instant d'émission (ms, arrondi à la seconde comme `iat`). */
  jetons = new Map<string, { id: string; emisLe: number }>();
  /** jeton de rafraîchissement → id. */
  rafraichissements = new Map<string, string>();
  echouerCreation = false;
  /** Simule Auth en panne (réseau, 5xx, 429) : les appels lèvent `AuthIndisponible`. */
  enPanne = false;
  /** E-mails essayés à la connexion (pour vérifier l'appel « fantôme »). */
  essais: string[] = [];
  private n = 0;

  constructor(private readonly horloge: () => number) {}

  private session(id: string): Session {
    this.n += 1;
    const accessToken = `acces-${this.n}`;
    const refreshToken = `rafraichir-${this.n}`;
    this.jetons.set(accessToken, { id, emisLe: Math.floor(this.horloge() / 1000) * 1000 });
    this.rafraichissements.set(refreshToken, id);
    return { accessToken, refreshToken, expireLe: this.horloge() + 3600_000 };
  }

  async creerUtilisateur(id: string, email: string, motDePasse: string) {
    if (this.echouerCreation) return 'echec' as const;
    if (motDePasse.length < 6) return 'motDePasseFaible' as const;
    this.utilisateurs.set(id, { email, motDePasse });
    return 'ok' as const;
  }
  /** Relié au dépôt par `mondeDeTest` (cascade de la vraie base). */
  cascade: (id: string) => void = () => undefined;
  async effacerUtilisateur(id: string) {
    this.cascade(id);
    return this.utilisateurs.delete(id);
  }
  async supprimerUtilisateur(id: string) {
    this.utilisateurs.delete(id);
  }
  private panne(quoi: string) {
    if (this.enPanne) throw new AuthIndisponible(quoi, 503);
  }
  async seConnecter(email: string, motDePasse: string) {
    this.panne('connexion');
    this.essais.push(email);
    const u = [...this.utilisateurs.entries()].find(
      ([, x]) => x.email === email && x.motDePasse === motDePasse,
    );
    return u ? this.session(u[0]) : null;
  }
  async rafraichir(refreshToken: string) {
    this.panne('rafraîchir');
    const id = this.rafraichissements.get(refreshToken);
    if (!id) return null;
    this.rafraichissements.delete(refreshToken);
    return this.session(id);
  }
  async verifier(accessToken: string) {
    this.panne('vérifier');
    const j = this.jetons.get(accessToken);
    return j && this.utilisateurs.has(j.id) ? j : null;
  }
  async changerMotDePasse(id: string, motDePasse: string) {
    const u = this.utilisateurs.get(id);
    if (u) u.motDePasse = motDePasse;
    return !!u;
  }
  async fermerSessions(email: string, motDePasse: string) {
    this.panne('fermer sessions');
    const u = [...this.utilisateurs.entries()].find(
      ([, x]) => x.email === email && x.motDePasse === motDePasse,
    );
    if (!u) throw new AuthIndisponible('fermer sessions', 400);
    // Révocation « global » : plus aucun jeton de rafraîchissement pour ce compte.
    for (const [jeton, id] of this.rafraichissements) {
      if (id === u[0]) this.rafraichissements.delete(jeton);
    }
  }
}

/** Une app de test avec son faux monde (heure réglable). */
export function mondeDeTest() {
  let t = Date.UTC(2026, 11, 12, 15, 0, 0);
  const horloge = () => t;
  const depot = new FauxDepot(horloge);
  const auth = new FausseAuth(horloge);
  auth.cascade = (id) => {
    depot.joueurs.delete(id);
    depot.fermes.delete(id);
    depot.parents.delete(id);
  };
  /** Les notifications parties, dans l'ordre ; `reponse` est ce que le service répond. */
  const poussees: { endpoint: string; titre: string; texte: string; adresse: string }[] = [];
  const service: { reponse: ResultatEnvoi } = { reponse: 'ok' };
  const deps: Deps = {
    depot,
    auth,
    maintenant: horloge,
    site: 'https://foliii.test',
    apercu: false,
    pousser: async ({ endpoint }, message) => {
      const { notification: n } = JSON.parse(message) as { notification: Record<string, string> };
      poussees.push({ endpoint, titre: n.title!, texte: n.body!, adresse: n.navigate! });
      return service.reponse;
    },
  };
  const app = creerApp(deps);
  const avancer = (ms: number) => {
    t += ms;
  };
  return { app, depot, auth, avancer, horloge, deps, poussees, service };
}

/** Appelle l'app comme le ferait le jeu. */
export async function appeler(
  app: ReturnType<typeof creerApp>,
  methode: string,
  chemin: string,
  options: {
    corps?: unknown;
    jeton?: string;
    brut?: string;
    entetes?: Record<string, string>;
  } = {},
) {
  const headers: Record<string, string> = { ...options.entetes };
  if (options.corps !== undefined || options.brut !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.jeton) headers.Authorization = `Bearer ${options.jeton}`;
  const body =
    options.brut ?? (options.corps === undefined ? undefined : JSON.stringify(options.corps));
  const res = await app.request(chemin, { method: methode, headers, ...(body ? { body } : {}) });
  const texte = await res.text();
  return {
    statut: res.status,
    corps: texte ? (JSON.parse(texte) as Record<string, unknown>) : null,
    res,
  };
}
