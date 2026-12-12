import { RARETES, RECETTES, REPRODUCTION, SOINS, TYPES, type TypeId } from '@foliii/content';
import { cleRecette } from './carnet';
import { MINUTE, satisfaction, trouverCochon, typeDe } from './etat';
import { creerHasard } from './hasard';
import { nomAuHasard } from './noms';
import type { Cochon, Ferme, Message, Nid, RaisonRefus } from './types';

const ADULTE_MS = REPRODUCTION.adulteMinutes * MINUTE;
const GESTATION_MS = REPRODUCTION.gestationMinutes * MINUTE;
const PAUSE_MS = REPRODUCTION.pauseMinutes * MINUTE;

/** Peut naître à la ferme en J2 (jamais un héros ni un type des mondes). */
const naissable = (id: TypeId) => {
  const t = typeDe(id);
  return t.obtenable && t.source === 'naissance';
};

/** Un cochon d'Inde reçu (sans parents, comme Popcorn et Chocolat) est toujours adulte. */
export function estAdulte(cochon: Cochon, maintenant: number): boolean {
  if (!cochon.parents) return true;
  return Number.isFinite(maintenant) && maintenant - cochon.neLe >= ADULTE_MS;
}

/** Taille d'affichage : de REPRODUCTION.tailleBebe à la naissance jusqu'à 1 à l'âge adulte. */
export function tailleCochon(cochon: Cochon, maintenant: number): number {
  if (estAdulte(cochon, maintenant)) return 1;
  const age = Number.isFinite(maintenant) ? Math.max(0, maintenant - cochon.neLe) : 0;
  const { tailleBebe } = REPRODUCTION;
  return tailleBebe + (1 - tailleBebe) * Math.min(1, age / ADULTE_MS);
}

/** En repos après une naissance. Une pause plus longue que prévu (horloge qui recule) ne compte pas. */
function enPause(c: Cochon, maintenant: number): boolean {
  if (c.pauseJusquA === undefined) return false;
  const reste = c.pauseJusquA - maintenant;
  return reste > 0 && reste <= PAUSE_MS;
}

const content = (c: Cochon, f: Ferme) => satisfaction(c, f) >= REPRODUCTION.seuilSatisfaction;

export interface Verdict {
  ok: boolean;
  partenaireId?: string;
  /** Clé de TEXTES.reproduction. */
  raison?: RaisonRefus;
}

/**
 * L'action « Bébés » est-elle possible pour ce cochon d'Inde ? Sans `partenaireId`, choisit le
 * partenaire possible le plus content. Ne fait pas avancer le temps.
 */
export function peutReproduire(
  ferme: Ferme,
  cochonId: string,
  maintenant: number,
  partenaireId?: string,
): Verdict {
  const c = trouverCochon(ferme, cochonId);
  const refus = (raison: RaisonRefus): Verdict => ({ ok: false, raison });
  if (!estAdulte(c, maintenant)) return refus('refusPasAdulte');
  if (enPause(c, maintenant)) return refus('refusEnPause');
  if (!content(c, ferme)) return refus('refusPasContent');
  if (ferme.nid) return refus('refusNidOccupe');
  if (ferme.cochons.length >= REPRODUCTION.capaciteCabane) return refus('refusCabanePleine');
  const possible = (p: Cochon) =>
    p.id !== c.id &&
    p.sexe !== c.sexe &&
    estAdulte(p, maintenant) &&
    !enPause(p, maintenant) &&
    content(p, ferme);
  const candidats =
    partenaireId !== undefined
      ? [trouverCochon(ferme, partenaireId)].filter(possible)
      : ferme.cochons.filter(possible);
  let meilleur: Cochon | undefined;
  for (const p of candidats) {
    if (!meilleur || satisfaction(p, ferme) > satisfaction(meilleur, ferme)) meilleur = p;
  }
  return meilleur ? { ok: true, partenaireId: meilleur.id } : refus('refusPasPartenaire');
}

/** Remplit le nid (à appeler après un `peutReproduire` réussi). */
export function lancerNaissance(
  ferme: Ferme,
  parents: [string, string],
  miniDefiReussi: boolean,
  graine: number,
  maintenant: number,
): Ferme {
  const [a, b] = parents.map((id) => trouverCochon(ferme, id)) as [Cochon, Cochon];
  const seuil = REPRODUCTION.tresContent.seuil;
  const nid: Nid = {
    parents,
    debut: maintenant,
    finPrevue: maintenant + GESTATION_MS,
    bonusMiniDefi: miniDefiReussi,
    tresContents: satisfaction(a, ferme) >= seuil && satisfaction(b, ferme) >= seuil,
    graine: Math.trunc(graine) | 0,
  };
  return { ...ferme, nid };
}

export interface OptionsTirage {
  /** Les deux parents étaient « très contents ». */
  tresContents: boolean;
  /** Le mini-défi est réussi. */
  miniDefi: boolean;
}

/** Race qui compte pour l'héritage (Popcorn = Américain, Chocolat = Abyssin). */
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
  if (recette && naissable(recette.resultat)) {
    const p = reste * (recette.chance / 100);
    branches.push({ p, types: [recette.resultat], surprise: false, recette: cleRecette(recette) });
    reste -= p;
  }
  // 3. Héritage : un autre type commun, sinon la race d'un parent.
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

/** Les bébés naissent : le nid se vide, les parents se reposent, le carnet se remplit. */
export function naitre(ferme: Ferme): Ferme {
  const nid = ferme.nid;
  if (!nid) return ferme;
  const pa = ferme.cochons.find((c) => c.id === nid.parents[0]);
  const pb = ferme.cochons.find((c) => c.id === nid.parents[1]);
  if (!pa || !pb) return { ...ferme, nid: null };
  const hasard = creerHasard(nid.graine);
  const places = Math.max(0, REPRODUCTION.capaciteCabane - ferme.cochons.length);
  const nombre = Math.min(tirerTaillePortee(nid.bonusMiniDefi, hasard), places);
  const opts = { tresContents: nid.tresContents, miniDefi: nid.bonusMiniDefi };
  const types = { ...ferme.carnet.types };
  const recettes = [...ferme.carnet.recettes];
  const ids = new Set(ferme.cochons.map((c) => c.id));
  const bebes: Cochon[] = [];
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
      parents: [pa.id, pb.id],
    });
    types[tirage.type] = (types[tirage.type] ?? 0) + 1;
    if (tirage.recette && !recettes.includes(tirage.recette)) recettes.push(tirage.recette);
  }
  const pause = nid.finPrevue + PAUSE_MS;
  return {
    ...ferme,
    nid: null,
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

/** Avancement de la naissance en cours (barre au-dessus du nid) ; `null` si le nid est vide. */
export function progressionNid(ferme: Ferme, maintenant: number): ProgressionNid | null {
  const nid = ferme.nid;
  if (!nid) return null;
  const duree = Math.max(0, nid.finPrevue - nid.debut);
  const t = Number.isFinite(maintenant) ? maintenant : nid.debut;
  const msRestantes = Math.min(duree, Math.max(0, nid.finPrevue - t));
  return {
    progression: duree > 0 ? 1 - msRestantes / duree : 1,
    minutesRestantes: Math.ceil(msRestantes / MINUTE),
    msRestantes,
  };
}

/** Ce que dit Piquou quand on touche le nid. */
export function messageNid(ferme: Ferme, maintenant: number): Message {
  const p = progressionNid(ferme, maintenant);
  if (!p) return { groupe: 'reproduction', cle: 'nidVide', valeurs: {} };
  if (p.msRestantes < MINUTE) return { groupe: 'reproduction', cle: 'nidBientot', valeurs: {} };
  return { groupe: 'reproduction', cle: 'nid', valeurs: { n: p.minutesRestantes } };
}
