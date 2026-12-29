import {
  RARETES,
  RECETTES,
  REPRODUCTION,
  SOINS,
  TEXTES,
  TYPES,
  type NidId,
  type TypeId,
} from '@foliii/content';
import { capaciteCabane } from './achats';
import { minutesPourGrandir } from './ameliorations';
import { cleRecette } from './carnet';
import { MINUTE, naitALaFerme, satisfaction, trouverCochon, typeDe } from './etat';
import { creerHasard } from './hasard';
import { nomAuHasard } from './noms';
import { aLeNid, avecNid, enSiesteAuNid, nidDe, nidsDe } from './nids';
import type {
  ActionNid,
  ApparenceNid,
  Cochon,
  DuoDuNid,
  Ferme,
  Message,
  NidOccupe,
  RaisonAttente,
} from './types';

const ADULTE_MS = REPRODUCTION.adulteMinutes * MINUTE;
const GESTATION_MS = REPRODUCTION.gestationMinutes * MINUTE;
const PAUSE_MS = REPRODUCTION.pauseMinutes * MINUTE;
const INVITATION_MS = REPRODUCTION.invitationCalinMinutes * MINUTE;

/** Peut naître par héritage ou par surprise (jamais un héros, un type des mondes ni un hybride). */
const naissable = (id: TypeId) => {
  const t = typeDe(id);
  return t.obtenable && t.source === 'naissance';
};

/** Un cochon d'Inde reçu (sans parents, comme Popcorn et Chocolat) est toujours adulte. */
export function estAdulte(cochon: Cochon, maintenant: number): boolean {
  if (!cochon.parents) return true;
  return Number.isFinite(maintenant) && maintenant >= (cochon.adulteLe ?? cochon.neLe + ADULTE_MS);
}

/** De 0 (vient de naître) à 1 (grand), pour un bébé ; la mangeoire améliorée l'accélère. */
export function partGrandie(cochon: Cochon, maintenant: number): number {
  const age = Number.isFinite(maintenant) ? Math.max(0, maintenant - cochon.neLe) : 0;
  const duree = cochon.adulteLe === undefined ? ADULTE_MS : cochon.adulteLe - cochon.neLe;
  return duree > 0 ? Math.min(1, age / duree) : 1;
}

/** Taille d'affichage : de REPRODUCTION.tailleBebe à la naissance jusqu'à 1 à l'âge adulte. */
export function tailleCochon(cochon: Cochon, maintenant: number): number {
  if (estAdulte(cochon, maintenant)) return 1;
  const { tailleBebe } = REPRODUCTION;
  return tailleBebe + (1 - tailleBebe) * partGrandie(cochon, maintenant);
}

/** En repos après une naissance. Une pause plus longue que prévu (horloge qui recule) ne compte pas. */
function enPause(c: Cochon, maintenant: number): boolean {
  if (c.pauseJusquA === undefined) return false;
  const reste = c.pauseJusquA - maintenant;
  return reste > 0 && reste <= PAUSE_MS;
}

const content = (c: Cochon, f: Ferme) => satisfaction(c, f) >= REPRODUCTION.seuilSatisfaction;

/**
 * Même famille : l'un est parent de l'autre, ou ils ont au moins un parent en commun
 * (frères et sœurs, demi-frères et demi-sœurs). Jamais de duo en famille au nid.
 */
export function memeFamille(a: Cochon, b: Cochon): boolean {
  if (a.parents?.includes(b.id) || b.parents?.includes(a.id)) return true;
  return (a.parents ?? []).some((p) => b.parents?.includes(p) ?? false);
}

interface Paire {
  male: Cochon;
  femelle: Cochon;
}

/** Les duos mâle + femelle hors famille parmi ces cochons d'Inde (ordre de la ferme). */
function paires(cochons: readonly Cochon[]): Paire[] {
  const males = cochons.filter((c) => c.sexe === 'male');
  const femelles = cochons.filter((c) => c.sexe === 'femelle');
  return males.flatMap((male) =>
    femelles.filter((femelle) => !memeFamille(male, femelle)).map((femelle) => ({ male, femelle })),
  );
}

/**
 * Qui peut s'installer au nid préparé `nid` (le 1er par défaut), maintenant ? Éligibles : adultes,
 * contents (REPRODUCTION.seuilSatisfaction), pas en pause, pas déjà en sieste dans un nid, cabane
 * pas pleine (`capaciteCabane`) ; un mâle et une femelle jamais de la même famille. Choix,
 * toujours le même pour la même ferme et la même heure :
 * 1. les câlinés il y a moins de REPRODUCTION.invitationCalinMinutes : le duo dont le câlin le
 *    plus récent est le plus récent (puis le deuxième câlin) ;
 * 2. puis la satisfaction des deux (somme) ;
 * 3. puis le plus ancien (somme des dates de naissance), puis l'ordre de la ferme.
 * Sinon, la première raison qui bloque (TEXTES.reproduction) : cabane pleine, pas adultes,
 * pas contents, en pause, pas de copains possibles. Ne regarde pas l'état du nid ; ne fait pas
 * avancer le temps.
 */
export function coupleDuNid(ferme: Ferme, maintenant: number, nid: NidId = 'nid'): DuoDuNid {
  const attente = (raison: RaisonAttente): DuoDuNid => ({ ok: false, raison });
  if (ferme.cochons.length >= capaciteCabane(ferme)) return attente('attenteCabanePleine');
  // Un cochon d'Inde n'est jamais dans deux nids : ceux d'un autre nid occupé ne comptent pas.
  const ailleurs = enSiesteAuNid(ferme);
  const dIci = nidDe(ferme, nid);
  if (dIci.etat === 'occupe') for (const p of dIci.parents) ailleurs.delete(p);
  // Chaque filtre retire des duos possibles : le premier qui les retire tous est la raison.
  const filtres: [RaisonAttente, (c: Cochon) => boolean][] = [
    ['attentePasAdultes', (c) => estAdulte(c, maintenant)],
    ['attentePasContents', (c) => content(c, ferme)],
    ['attenteEnPause', (c) => !enPause(c, maintenant)],
  ];
  let eligibles = ferme.cochons.filter((c) => !ailleurs.has(c.id));
  if (paires(eligibles).length === 0) return attente('attentePasDeCopains');
  for (const [raison, garde] of filtres) {
    eligibles = eligibles.filter(garde);
    if (paires(eligibles).length === 0) return attente(raison);
  }
  const rang = new Map(ferme.cochons.map((c, i) => [c.id, i]));
  const calinRecent = (c: Cochon) => {
    const depuis = maintenant - c.dernierCalinLe;
    return c.dernierCalinLe !== 0 && depuis >= 0 && depuis < INVITATION_MS
      ? c.dernierCalinLe
      : -Infinity;
  };
  const cle = ({ male, femelle }: Paire) => {
    const [cm, cf] = [calinRecent(male), calinRecent(femelle)];
    return [
      Math.max(cm, cf),
      Math.min(cm, cf),
      satisfaction(male, ferme) + satisfaction(femelle, ferme),
      -(male.neLe + femelle.neLe),
      -(rang.get(male.id)! * ferme.cochons.length + rang.get(femelle.id)!),
    ];
  };
  let meilleure: Paire | undefined;
  let meilleureCle: number[] = [];
  for (const p of paires(eligibles)) {
    const k = cle(p);
    const i = k.findIndex((v, j) => v !== meilleureCle[j]);
    if (!meilleure || (i >= 0 && k[i]! > meilleureCle[i]!)) {
      meilleure = p;
      meilleureCle = k;
    }
  }
  return { ok: true, maleId: meilleure!.male.id, femelleId: meilleure!.femelle.id };
}

/** Le duo s'installe au nid `nid` : la sieste commence (bonus et graine du nid préparé). */
export function lancerNaissance(
  ferme: Ferme,
  parents: [string, string],
  miniDefiReussi: boolean,
  graine: number,
  maintenant: number,
  nid: NidId = 'nid',
): Ferme {
  const [a, b] = parents.map((id) => trouverCochon(ferme, id)) as [Cochon, Cochon];
  const seuil = REPRODUCTION.tresContent.seuil;
  const occupe: NidOccupe = {
    etat: 'occupe',
    parents,
    debut: maintenant,
    finPrevue: maintenant + GESTATION_MS,
    bonusMiniDefi: miniDefiReussi,
    tresContents: satisfaction(a, ferme) >= seuil && satisfaction(b, ferme) >= seuil,
    graine: Math.trunc(graine) | 0,
  };
  return avecNid(ferme, nid, occupe);
}

/**
 * Pour chaque nid (ordre de NIDS) préparé où un duo peut venir (`coupleDuNid`), le duo
 * s'installe à `maintenant` ; le nid suivant choisit parmi les autres cochons d'Inde. Sinon la
 * ferme est rendue telle quelle. Appelée par `avancerFerme` et après chaque `agir`.
 */
export function installerAuNid(ferme: Ferme, maintenant: number): Ferme {
  if (!Number.isFinite(maintenant)) return ferme;
  let f = ferme;
  for (const { id, nid } of nidsDe(ferme)) {
    if (nid.etat !== 'prepare') continue;
    const duo = coupleDuNid(f, maintenant, id);
    if (!duo.ok) continue;
    f = lancerNaissance(
      f,
      [duo.maleId, duo.femelleId],
      nid.bonusMiniDefi,
      nid.graine,
      maintenant,
      id,
    );
  }
  return f;
}

export interface OptionsTirage {
  /** Les deux parents étaient « très contents ». */
  tresContents: boolean;
  /** Le mini-défi est réussi. */
  miniDefi: boolean;
}

/** Race qui compte au nid (Popcorn = Américain, Poupi = Givre, un hybride = sa race de la ferme, sauf un mélange de mondes). */
const raceHeritee = (id: TypeId): TypeId => typeDe(id).heritage ?? id;

interface Branche {
  p: number;
  types: TypeId[];
  surprise: boolean;
  recette?: string;
}

/** L'arbre du tirage d'un bébé (surprise → recette → héritage), probabilités exactes. */
function arbre(a: TypeId, b: TypeId, opts: OptionsTirage): Branche[] {
  const branches: Branche[] = [];
  // 1. Surprise.
  let mult = 1;
  if (opts.tresContents) mult *= REPRODUCTION.tresContent.multiplicateurSurprise;
  if (opts.miniDefi) mult *= REPRODUCTION.miniDefiReussi.multiplicateurSurprise;
  const surprises = RARETES.filter((r) => r.surprise);
  const total = surprises.reduce((s, r) => s + r.chance * mult, 0);
  const echelle = Math.min(1, REPRODUCTION.plafondSurprise / Math.max(total, Number.EPSILON));
  const candidats = (rarete: string) =>
    TYPES.filter((t) => t.rarete === rarete && naissable(t.id)).map((t) => t.id);
  const parRarete = new Map<string, number>();
  surprises.forEach((r, i) => {
    let cible: string | undefined = r.id;
    if (candidats(r.id).length === 0) {
      cible = undefined;
      if (REPRODUCTION.repliRarete) {
        for (let j = i - 1; j >= 0; j--) {
          const dessous = surprises[j];
          if (dessous && candidats(dessous.id).length > 0) {
            cible = dessous.id;
            break;
          }
        }
      }
    }
    if (cible !== undefined) {
      parRarete.set(cible, (parRarete.get(cible) ?? 0) + (r.chance * mult * echelle) / 100);
    }
  });
  let reste = 1;
  for (const [rarete, p] of parRarete) {
    branches.push({ p, types: candidats(rarete), surprise: true });
    reste -= p;
  }
  // 2. Recette.
  const ta = raceHeritee(a);
  const tb = raceHeritee(b);
  const recette = RECETTES.find(
    (r) =>
      (r.parents[0] === ta && r.parents[1] === tb) || (r.parents[0] === tb && r.parents[1] === ta),
  );
  const resultat = recette && typeDe(recette.resultat);
  if (recette && resultat?.obtenable && naitALaFerme(resultat)) {
    const p = reste * (recette.chance / 100);
    branches.push({ p, types: [recette.resultat], surprise: false, recette: cleRecette(recette) });
    reste -= p;
  }
  // 3. Héritage : un peu commun au hasard, sinon un autre type commun, sinon la race d'un parent.
  const peuCommuns = TYPES.filter((t) => t.rarete === 'peu-commun' && naissable(t.id)).map(
    (t) => t.id,
  );
  if (peuCommuns.length > 0) {
    const p = reste * (REPRODUCTION.heritage.chancePeuCommun / 100);
    branches.push({ p, types: peuCommuns, surprise: false });
    reste -= p;
  }
  const autres = TYPES.filter(
    (t) => t.rarete === 'commun' && naissable(t.id) && t.id !== ta && t.id !== tb,
  ).map((t) => t.id);
  const desParents = [...new Set([ta, tb])].filter(naissable);
  const pAutre =
    desParents.length === 0
      ? 1
      : autres.length > 0
        ? REPRODUCTION.heritage.chanceAutreCommun / 100
        : 0;
  if (pAutre > 0) branches.push({ p: reste * pAutre, types: autres, surprise: false });
  if (desParents.length > 0) {
    branches.push({ p: reste * (1 - pAutre), types: desParents, surprise: false });
  }
  return branches.filter((x) => x.p > 0 && x.types.length > 0);
}

/** Chances exactes du type d'un bébé (total = 1). Pour l'interface et les tests. */
export function chancesBebe(
  a: TypeId,
  b: TypeId,
  opts: OptionsTirage,
): Partial<Record<TypeId, number>> {
  const chances: Partial<Record<TypeId, number>> = {};
  const branches = arbre(a, b, opts);
  const somme = branches.reduce((s, x) => s + x.p, 0);
  for (const x of branches) {
    for (const id of x.types) chances[id] = (chances[id] ?? 0) + x.p / somme / x.types.length;
  }
  return chances;
}

export interface Tirage {
  type: TypeId;
  /** Rareté surprise (rare et plus). */
  surprise: boolean;
  /** Clé de la recette qui a donné ce bébé. */
  recette?: string;
}

/** Tire le type d'un bébé de parents de types `a` et `b`. */
export function tirerBebe(a: TypeId, b: TypeId, opts: OptionsTirage, hasard: () => number): Tirage {
  const branches = arbre(a, b, opts);
  const somme = branches.reduce((s, x) => s + x.p, 0);
  let u = hasard() * somme;
  let choisie = branches[branches.length - 1];
  for (const x of branches) {
    if (u < x.p) {
      choisie = x;
      break;
    }
    u -= x.p;
  }
  if (!choisie) throw new Error(`Aucun type possible pour ${a} × ${b}`);
  const type = choisie.types[Math.floor(hasard() * choisie.types.length)] ?? choisie.types[0]!;
  return choisie.recette
    ? { type, surprise: choisie.surprise, recette: choisie.recette }
    : { type, surprise: choisie.surprise };
}

/** Taille de portée (1 à porteeMax), avant la coupe par la place de la cabane. */
export function tirerTaillePortee(miniDefiReussi: boolean, hasard: () => number): number {
  const u = hasard() * 100;
  let cumul = 0;
  let bebes: number = REPRODUCTION.portee[0]?.bebes ?? 1;
  for (const p of REPRODUCTION.portee) {
    cumul += p.chance;
    bebes = p.bebes;
    if (u < cumul) break;
  }
  if (miniDefiReussi && hasard() * 100 < REPRODUCTION.miniDefiReussi.chanceBebeEnPlus) bebes += 1;
  return Math.min(bebes, REPRODUCTION.porteeMax);
}

/**
 * Les bébés du nid `nid` (le 1er par défaut) naissent : ce nid redevient plat (à repréparer), les
 * parents se reposent, le carnet se remplit. Sans effet si ce nid n'est pas occupé.
 */
export function naitre(ferme: Ferme, quelNid: NidId = 'nid'): Ferme {
  const nid = nidDe(ferme, quelNid);
  if (nid.etat !== 'occupe') return ferme;
  const pa = ferme.cochons.find((c) => c.id === nid.parents[0]);
  const pb = ferme.cochons.find((c) => c.id === nid.parents[1]);
  if (!pa || !pb) return avecNid(ferme, quelNid, { etat: 'vide' });
  const hasard = creerHasard(nid.graine);
  const places = Math.max(0, capaciteCabane(ferme) - ferme.cochons.length);
  const nombre = Math.min(tirerTaillePortee(nid.bonusMiniDefi, hasard), places);
  const opts = { tresContents: nid.tresContents, miniDefi: nid.bonusMiniDefi };
  const types = { ...ferme.carnet.types };
  const recettes = [...ferme.carnet.recettes];
  const ids = new Set(ferme.cochons.map((c) => c.id));
  const bebes: Cochon[] = [];
  const grandi = minutesPourGrandir(ferme);
  let numero = ferme.prochainId;
  for (let i = 0; i < nombre; i++) {
    const tirage = tirerBebe(pa.type, pb.type, opts, hasard);
    const sexe = hasard() * 100 < REPRODUCTION.chanceMale ? 'male' : 'femelle';
    const graineNom = Math.floor(hasard() * 2 ** 32);
    while (ids.has(`bebe-${numero}`)) numero += 1;
    const id = `bebe-${numero}`;
    numero += 1;
    ids.add(id);
    bebes.push({
      id,
      nom: nomAuHasard(graineNom, { cochons: [...ferme.cochons, ...bebes] }),
      satiete: SOINS.depart,
      hydratation: SOINS.depart,
      bonheur: SOINS.depart,
      dernierCalinLe: 0,
      type: tirage.type,
      sexe,
      neLe: nid.finPrevue,
      ...(grandi < REPRODUCTION.adulteMinutes ? { adulteLe: nid.finPrevue + grandi * MINUTE } : {}),
      parents: [pa.id, pb.id],
    });
    types[tirage.type] = (types[tirage.type] ?? 0) + 1;
    if (tirage.recette && !recettes.includes(tirage.recette)) recettes.push(tirage.recette);
  }
  const pause = nid.finPrevue + PAUSE_MS;
  return {
    ...avecNid(ferme, quelNid, { etat: 'vide' }),
    prochainId: numero,
    carnet: { types, recettes },
    cochons: [
      ...ferme.cochons.map((c) =>
        c.id === pa.id || c.id === pb.id ? { ...c, pauseJusquA: pause } : c,
      ),
      ...bebes,
    ],
  };
}

export interface ProgressionNid {
  /** 0 au début, 1 à la naissance. */
  progression: number;
  /** Arrondi au-dessus. */
  minutesRestantes: number;
  msRestantes: number;
}

/**
 * Avancement de la sieste au nid `nid` (le 1er par défaut ; barre au-dessus du nid) ; `null` si
 * ce nid n'est pas occupé.
 */
export function progressionNid(
  ferme: Ferme,
  maintenant: number,
  quelNid: NidId = 'nid',
): ProgressionNid | null {
  const nid = nidDe(ferme, quelNid);
  if (nid.etat !== 'occupe') return null;
  const duree = Math.max(0, nid.finPrevue - nid.debut);
  const t = Number.isFinite(maintenant) ? maintenant : nid.debut;
  const msRestantes = Math.min(duree, Math.max(0, nid.finPrevue - t));
  return {
    progression: duree > 0 ? 1 - msRestantes / duree : 1,
    minutesRestantes: Math.ceil(msRestantes / MINUTE),
    msRestantes,
  };
}

const texteNid = (cle: keyof typeof TEXTES.reproduction, valeurs = {}): Message => ({
  groupe: 'reproduction',
  cle,
  valeurs,
});

/**
 * Ce que dit Piquou quand on touche le nid `nid` (le 1er par défaut) : plat (`nidPlat`) ; préparé et en attente
 * (`nidAttend` suivi de la raison, dans `suite`) ; préparé avec un duo qui arrive (`nidDore` ou
 * `nidPrepare`) ; sieste (`nidSieste` avec les minutes restantes, ou `nidSiesteBientot`).
 */
export function messageNid(ferme: Ferme, maintenant: number, quelNid: NidId = 'nid'): Message {
  const nid = nidDe(ferme, quelNid);
  if (nid.etat === 'vide') return texteNid('nidPlat');
  if (nid.etat === 'prepare') {
    const duo = coupleDuNid(ferme, maintenant, quelNid);
    if (duo.ok) return texteNid(nid.bonusMiniDefi ? 'nidDore' : 'nidPrepare');
    return { ...texteNid('nidAttend'), suite: texteNid(duo.raison) };
  }
  const p = progressionNid(ferme, maintenant, quelNid)!;
  if (p.msRestantes < MINUTE) return texteNid('nidSiesteBientot');
  return texteNid('nidSieste', { n: p.minutesRestantes });
}

/**
 * Apparence du nid `nid` (le 1er par défaut) dans la scène (clé de TEXTES.interface.etatsNid) :
 * plat, doré ou occupé.
 */
export function apparenceNid(ferme: Ferme, quelNid: NidId = 'nid'): ApparenceNid {
  const nid = nidDe(ferme, quelNid);
  if (nid.etat === 'vide') return 'plat';
  if (nid.etat === 'occupe') return 'occupe';
  // Tout nid préparé est doré, même celui d'une vieille sauvegarde (préparé sans bonus).
  return 'dore';
}

/**
 * Actions du menu en cercle du nid `nid` (le 1er par défaut) : préparer (plat), défaire
 * (préparé), rien (sieste, ou nid pas encore dans la ferme).
 */
export function actionsNid(ferme: Ferme, quelNid: NidId = 'nid'): ActionNid[] {
  if (!aLeNid(ferme, quelNid)) return [];
  const nid = nidDe(ferme, quelNid);
  if (nid.etat === 'vide') return ['preparerNid'];
  if (nid.etat === 'prepare') return ['defaireNid'];
  return [];
}
