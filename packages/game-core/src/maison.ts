import {
  BORNES_POSES_MAX,
  EMPRISE_SOL_PAR_TAILLE,
  ETAGES_MAISON,
  SORTES_MODULES,
  TEXTES_MAISON,
  TUNNELS_MAX,
  modeleModule,
  type CoteAcces,
  type EtageMaison,
  type SorteModule,
} from '@foliii/content';
import { prochaineCabane, tailleGrille } from './achats';
import {
  caseTournee,
  casesModule,
  casesSolModules,
  modulesDe,
  modulesOfferts,
} from './maisonCases';
import { niveauDe } from './niveaux';
import {
  casesDe,
  caseConstructible,
  dispositionValide,
  ecarterPlantes,
  reparerDisposition,
  verifierCasesMaison,
} from './placement';
import type { CaseFerme, Ferme, MaisonFerme, Message, ModuleMaison, Pose, Valeurs } from './types';

/*
 * La maison en modules (décisions de Fabio, 19 décembre 2026 ; docs/game-design.md, section 9.1).
 * Règle pour un enfant : « Au début, tu as une petite cabane. Colle-lui des pièces comme des
 * briques : une chambre pour dormir, une cuisine pour manger, une salle de jeu. Plus de place
 * par terre ? Construis un étage, jusqu'à 3 ! »
 *
 * Données : packages/content (maison.ts). La cabane de base (objet `cabane`, 2 × 2) est l'élément
 * de l'étage 1 auquel tout se rattache. Un module est repéré par son coin aux plus petits i, j
 * (repère des poses) et son étage. Les modules de l'étage 1 et les tunnels sont des murs pour le
 * placement (placement.ts) ; ceux des étages 2 et 3 n'occupent pas la grille.
 *
 * Règles de pose (`verifierModule`), dans cet ordre :
 * 1. case entière ('horsFerme'), étage 1 à 3 ('etageMax' au-dessus) ;
 * 2. sorte débloquée par le niveau du joueur ('niveauRequis', {n}) ;
 * 3. le tunnel reste au sol ('tunnelEnHaut') ; l'étage est ouvert ('etageVerrouille', {etage}, {n}) ;
 * 4. au plus TUNNELS_MAX tunnels ('tunnelsMax') ;
 * 5. étage 1 : place au sol (`empriseSol` + le module ≤ `plafondSol`, sinon 'solPlein',
 *    'solPleinTerrain' ou 'solPleinNiveau', voir `raisonSolPlein`), puis les cases : dans la ferme
 *    ('horsFerme'), libres ('casePrise'), pas devant la porte ('porte'), sans couper un accès
 *    ('bloque'), et collé par un côté à la cabane ou à un élément de l'étage 1 ('pasColle') ;
 *    étages 2 et 3 : pile sur une pièce (ou la cabane) de l'étage du dessous, mêmes cases
 *    ('pasDeSupport' ; un tunnel ne porte rien), place libre ('casePrise') ;
 * 6. assez de pièces, sauf s'il reste un module offert ('pasAssez', {n} = ce qui manque).
 *
 * Tout est relié : chaque élément de l'étage 1 touche, par un côté, la cabane ou un élément relié
 * (invariant gardé par la pose et le rangement). Rien ne se perd : ranger rend le prix (ou le
 * crédit offert).
 */

/** Les clés de TEXTES_MAISON.refus. */
export type RaisonModule = keyof typeof TEXTES_MAISON.refus;

/** Un module à poser : sa sorte, son coin, son étage (l'action `poserModule` sans son type). */
export interface PoseModule {
  sorte: SorteModule;
  i: number;
  j: number;
  etage: EtageMaison;
}

/** Verdict d'une pose de module ; le refus porte sa raison et le message prêt à afficher. */
export type VerdictModule = { ok: true } | { ok: false; raison: RaisonModule; message: Message };

/** Une place où le fantôme est vert. */
export interface PlaceModule {
  i: number;
  j: number;
  etage: EtageMaison;
}

const ETAGES: readonly EtageMaison[] = [1, 2, 3];

const refus = (raison: RaisonModule, valeurs: Valeurs = {}): VerdictModule => ({
  ok: false,
  raison,
  message: { groupe: 'maison', cle: `refus.${raison}`, valeurs },
});

const memeCase = (a: CaseFerme, b: CaseFerme) => a.i === b.i && a.j === b.j;
const cle = (c: CaseFerme) => `${c.i},${c.j}`;

/** Les modules posés (dans l'ordre de pose). */
export function modulesMaison(ferme: Ferme): readonly ModuleMaison[] {
  return modulesDe(ferme);
}

export { modulesOfferts } from './maisonCases';

/** Les cases de la cabane de base (2 × 2). */
function casesCabane(ferme: Ferme): CaseFerme[] {
  const p = ferme.disposition.cabane;
  return casesDe('cabane', p, p.rotation, tailleGrille(ferme));
}

/** Place au sol de la maison, en cases : la cabane de base, les modules de l'étage 1, les tunnels. */
export function empriseSol(ferme: Ferme): number {
  return casesCabane(ferme).length + casesSolModules(ferme).length;
}

/** Place au sol permise (EMPRISE_SOL_PAR_TAILLE, selon le côté de la ferme de la cabane). */
export function plafondSol(ferme: Ferme): number {
  const t = tailleGrille(ferme);
  const plafond = EMPRISE_SOL_PAR_TAILLE[t];
  if (plafond === undefined) throw new Error(`Taille de ferme inconnue : ${t}`);
  return plafond;
}

/** Les étages ouverts par le niveau du joueur (ETAGES_MAISON.niveau), le 1 toujours. */
export function etagesDebloques(ferme: Ferme): EtageMaison[] {
  const niveau = niveauDe(ferme.xp).niveau;
  return ETAGES.filter((e) => e <= ETAGES_MAISON.max && niveau >= ETAGES_MAISON.niveau[e]);
}

/** Un élément de la maison : la cabane de base (étage 1) ou un module. */
interface Element {
  id: string;
  sorte: SorteModule | 'cabane';
  etage: EtageMaison;
  i: number;
  j: number;
  cases: CaseFerme[];
}

function elements(ferme: Ferme, modules: readonly ModuleMaison[] = modulesDe(ferme)): Element[] {
  const cabane = ferme.disposition.cabane;
  return [
    {
      id: 'cabane',
      sorte: 'cabane',
      etage: 1,
      i: cabane.i,
      j: cabane.j,
      cases: casesCabane(ferme),
    },
    ...modules.map((m) => ({ ...m, cases: casesModule(m) })),
  ];
}

/** Deux emprises se touchent-elles par un côté (cases voisines en 4 directions) ? */
function touche(a: readonly CaseFerme[], b: readonly CaseFerme[]): boolean {
  const dans = new Set(b.map(cle));
  return a.some((c) =>
    [
      { i: c.i + 1, j: c.j },
      { i: c.i - 1, j: c.j },
      { i: c.i, j: c.j + 1 },
      { i: c.i, j: c.j - 1 },
    ].some((n) => dans.has(cle(n))),
  );
}

/**
 * Les éléments de l'étage 1 reliés à la cabane par des côtés (remplissage depuis la cabane).
 * Rend les ids reliés.
 */
function relies(sol: readonly Element[]): Set<string> {
  const vus = new Set<string>(['cabane']);
  const pile = sol.filter((e) => e.id === 'cabane');
  while (pile.length > 0) {
    const e = pile.pop()!;
    for (const x of sol) {
      if (vus.has(x.id) || !touche(e.cases, x.cases)) continue;
      vus.add(x.id);
      pile.push(x);
    }
  }
  return vus;
}

/** Ce qui peut porter un module à l'étage `etage` : une pièce (ou la cabane) de l'étage du dessous. */
function supportDe(els: readonly Element[], etage: EtageMaison, c: CaseFerme): Element | undefined {
  return els.find(
    (e) =>
      e.etage === etage - 1 &&
      memeCase(e, c) &&
      (e.sorte === 'cabane' || modeleModule(e.sorte).solSeulement !== true),
  );
}

/**
 * Sol plein : la raison à donner (docs/game-design.md 9.1). 'solPlein' s'il reste une place à un
 * étage ouvert, sinon 'solPleinTerrain' si le terrain peut encore grandir, sinon 'solPleinNiveau'
 * avec le niveau du prochain étage, sinon (maison au plus grand) 'etageMax'.
 */
function raisonSolPlein(ferme: Ferme): VerdictModule {
  const els = elements(ferme);
  const ouverts = etagesDebloques(ferme);
  const placeEnHaut = ouverts.some(
    (etage) =>
      etage > 1 &&
      els.some(
        (s) =>
          s.etage === etage - 1 &&
          supportDe(els, etage, s) === s &&
          !els.some((e) => e.etage === etage && memeCase(e, s)),
      ),
  );
  if (placeEnHaut) return refus('solPlein');
  if (prochaineCabane(ferme) !== null) return refus('solPleinTerrain');
  const suivant = ETAGES.find((e) => !ouverts.includes(e));
  if (suivant !== undefined) return refus('solPleinNiveau', { n: ETAGES_MAISON.niveau[suivant] });
  return refus('etageMax');
}

/**
 * Les règles de pose sans le prix (étapes 1 à 5 de l'en-tête). Avec `sansSolPlein`, ne regarde
 * pas la place au sol (pour savoir quelle raison de sol plein donner).
 */
function verifierSansPrix(ferme: Ferme, pose: PoseModule): VerdictModule {
  const m = modeleModule(pose.sorte);
  const { i, j, etage } = pose;
  if (!Number.isInteger(i) || !Number.isInteger(j)) return refus('horsFerme');
  if (typeof etage !== 'number' || etage > ETAGES_MAISON.max) return refus('etageMax');
  if (!ETAGES.includes(etage)) return refus('horsFerme');
  if (niveauDe(ferme.xp).niveau < m.niveau) return refus('niveauRequis', { n: m.niveau });
  if (m.solSeulement && etage > 1) return refus('tunnelEnHaut');
  if (!etagesDebloques(ferme).includes(etage)) {
    return refus('etageVerrouille', { etage, n: ETAGES_MAISON.niveau[etage] });
  }
  const modules = modulesDe(ferme);
  if (m.solSeulement && modules.filter((x) => x.sorte === pose.sorte).length >= TUNNELS_MAX) {
    return refus('tunnelsMax');
  }
  const cases = casesModule(pose);
  const els = elements(ferme);
  if (etage === 1) {
    if (empriseSol(ferme) + cases.length > plafondSol(ferme)) return raisonSolPlein(ferme);
    const v = verifierCasesMaison(ferme, cases);
    if (!v.ok) {
      const raison: Record<typeof v.raison, RaisonModule> = {
        hors: 'horsFerme',
        occupe: 'casePrise',
        porte: 'porte',
        bloque: 'bloque',
      };
      return refus(raison[v.raison]);
    }
    if (!els.some((e) => e.etage === 1 && touche(e.cases, cases))) return refus('pasColle');
    // Posé sur une petite plante : elle s'écarte ; plus aucune place pour elle, case prise.
    if (!ecarterPlantes(avecModule(ferme, pose).ferme)) return refus('casePrise');
    return { ok: true };
  }
  const support = supportDe(els, etage, pose);
  if (!support || support.cases.map(cle).join(';') !== cases.map(cle).join(';')) {
    return refus('pasDeSupport');
  }
  if (
    els.some((e) => e.etage === etage && e.cases.some((c) => cases.some((d) => memeCase(c, d))))
  ) {
    return refus('casePrise');
  }
  return { ok: true };
}

/**
 * Peut-on poser ce module ? Toutes les règles de l'en-tête, refus avec la clé de
 * TEXTES_MAISON.refus et le message rempli ({n}, {etage}). Erreur si la sorte n'existe pas.
 */
export function verifierModule(ferme: Ferme, pose: PoseModule): VerdictModule {
  const v = verifierSansPrix(ferme, pose);
  if (!v.ok) return v;
  const prix = modeleModule(pose.sorte).prix;
  if (modulesOfferts(ferme) === 0 && ferme.pieces < prix) {
    return refus('pasAssez', { n: prix - ferme.pieces });
  }
  return { ok: true };
}

/**
 * Les places où ce module irait à cet étage (fantôme vert), rangée par rangée (j, puis i), sans
 * regarder les pièces du joueur (le tiroir montre le prix). Aucune si la sorte est verrouillée,
 * l'étage fermé, le sol plein ou les tunnels au maximum.
 */
export function posesPossibles(
  ferme: Ferme,
  sorte: SorteModule,
  etage: EtageMaison,
): PlaceModule[] {
  const places: PlaceModule[] = [];
  if (etage > 1) {
    // En haut : seulement pile sur un élément de l'étage du dessous.
    for (const e of elements(ferme)) {
      if (e.etage !== etage - 1) continue;
      if (verifierSansPrix(ferme, { sorte, i: e.i, j: e.j, etage }).ok) {
        places.push({ i: e.i, j: e.j, etage });
      }
    }
    return places.sort((a, b) => a.j - b.j || a.i - b.i);
  }
  // Au sol : les coins dont le module touche la maison (au plus loin, sa taille autour).
  const { largeur, profondeur } = modeleModule(sorte).taille;
  const els = elements(ferme).filter((e) => e.etage === 1);
  const toutes = els.flatMap((e) => e.cases);
  if (toutes.length === 0) return places;
  const iMin = Math.min(...toutes.map((c) => c.i)) - largeur;
  const iMax = Math.max(...toutes.map((c) => c.i)) + 1;
  const jMin = Math.min(...toutes.map((c) => c.j)) - profondeur;
  const jMax = Math.max(...toutes.map((c) => c.j)) + 1;
  for (let j = jMin; j <= jMax; j++) {
    for (let i = iMin; i <= iMax; i++) {
      if (verifierSansPrix(ferme, { sorte, i, j, etage: 1 }).ok) places.push({ i, j, etage: 1 });
    }
  }
  return places;
}

/** Le prochain id libre : `m` + (le plus grand numéro + 1). */
function prochainIdModule(modules: readonly ModuleMaison[]): string {
  let n = 0;
  for (const m of modules) {
    const r = /^m(\d+)$/.exec(m.id);
    if (r) n = Math.max(n, Number(r[1]));
  }
  return `m${n + 1}`;
}

/** La maison avec ces modules et ce nombre de modules offerts. */
const maisonAvec = (modules: ModuleMaison[], offerts: number): MaisonFerme =>
  offerts > 0 ? { modules, offerts } : { modules };

/**
 * Pose un module (`verifierModule`). Un module offert passe d'abord (gratuit, marqué `offert`) ;
 * sinon le prix est retiré. Message : MODULES_MAISON[].pose. Refus : ferme inchangée.
 */
export function poserModule(
  ferme: Ferme,
  pose: PoseModule,
): { ok: boolean; ferme: Ferme; message: Message } {
  const v = verifierModule(ferme, pose);
  if (!v.ok) return { ok: false, ferme, message: v.message };
  const { ferme: g, offert } = avecModule(ferme, pose);
  const payee = offert ? g : { ...g, pieces: g.pieces - modeleModule(pose.sorte).prix };
  return {
    ok: true,
    // Les petites plantes recouvertes s'écartent (vérifié par `verifierModule`).
    ferme: ecarterPlantes(payee) ?? payee,
    message: { groupe: 'module', cle: pose.sorte, valeurs: {} },
  };
}

/** La ferme avec ce module ajouté à la maison (un module offert d'abord), sans rien payer. */
function avecModule(ferme: Ferme, pose: PoseModule): { ferme: Ferme; offert: boolean } {
  const offerts = modulesOfferts(ferme);
  const modules = modulesDe(ferme);
  const offert = offerts > 0;
  const module: ModuleMaison = {
    id: prochainIdModule(modules),
    sorte: pose.sorte,
    i: pose.i,
    j: pose.j,
    etage: pose.etage,
    ...(offert ? { offert: true as const } : {}),
  };
  return {
    ferme: { ...ferme, maison: maisonAvec([...modules, module], offert ? offerts - 1 : offerts) },
    offert,
  };
}

/** Pourquoi on ne peut pas ranger ce module (clé de TEXTES_MAISON.refus), ou `null`. */
function raisonRetrait(
  ferme: Ferme,
  id: string,
): 'cabaneBase' | 'porteUnEtage' | 'couperait' | 'dejaRange' | null {
  if (id === 'cabane') return 'cabaneBase';
  const els = elements(ferme);
  const m = els.find((e) => e.id === id);
  if (!m) return 'dejaRange';
  if (els.some((e) => e.etage === m.etage + 1 && memeCase(e, m))) return 'porteUnEtage';
  if (m.etage === 1) {
    const sol = els.filter((e) => e.etage === 1 && e.id !== id);
    if (relies(sol).size !== sol.length) return 'couperait';
  }
  return null;
}

/**
 * Range un module : son prix est rendu (TEXTES_MAISON.messages.range, {n}), ou, pour un module
 * offert, le crédit revient (messages.rangeOffert). Refus doux, ferme inchangée : la cabane de
 * base ('cabaneBase'), un module qui porte un étage ('porteUnEtage'), ou dont le retrait couperait
 * un élément de l'étage 1 de la cabane ('couperait'). Erreur si l'id n'existe pas.
 */
export function retirerModule(
  ferme: Ferme,
  id: string,
): { ok: boolean; ferme: Ferme; message: Message } {
  const raison = raisonRetrait(ferme, id);
  if (raison) {
    return { ok: false, ferme, message: { groupe: 'maison', cle: `refus.${raison}`, valeurs: {} } };
  }
  const modules = modulesDe(ferme);
  const m = modules.find((x) => x.id === id)!;
  const reste = modules.filter((x) => x.id !== id);
  const offerts = modulesOfferts(ferme);
  if (m.offert) {
    return {
      ok: true,
      ferme: { ...ferme, maison: maisonAvec(reste, offerts + 1) },
      message: { groupe: 'maison', cle: 'messages.rangeOffert', valeurs: {} },
    };
  }
  const prix = modeleModule(m.sorte).prix;
  return {
    ok: true,
    ferme: { ...ferme, pieces: ferme.pieces + prix, maison: maisonAvec(reste, offerts) },
    message: { groupe: 'maison', cle: 'messages.range', valeurs: { n: prix } },
  };
}

/** Un voisin d'un élément de la maison, du même étage, par un côté. */
export interface VoisinMaison {
  /** L'id du voisin ('cabane' pour la cabane de base). */
  id: string;
  /** De quel côté de l'élément il est (avant = +j, arrière = −j, gauche = −i, droite = +i). */
  cote: CoteAcces;
  /** Les cases de l'élément qui le touchent de ce côté (où mettre l'arche). */
  cases: CaseFerme[];
}

/** Un élément de la maison avec ses voisins (pour la scène : arches, rampes). */
export interface NoeudMaison {
  id: string;
  sorte: SorteModule | 'cabane';
  etage: EtageMaison;
  i: number;
  j: number;
  cases: CaseFerme[];
  /** Voisins du même étage, côté par côté (dans l'ordre avant, gauche, arrière, droite). */
  voisins: VoisinMaison[];
  /** L'élément qui le porte (étages 2 et 3), sinon `null`. */
  dessous: string | null;
  /** Le module posé dessus, sinon `null`. */
  dessus: string | null;
}

const DIRECTIONS: readonly { cote: CoteAcces; di: number; dj: number }[] = [
  { cote: 'avant', di: 0, dj: 1 },
  { cote: 'gauche', di: -1, dj: 0 },
  { cote: 'arriere', di: 0, dj: -1 },
  { cote: 'droite', di: 1, dj: 0 },
];

/**
 * Le petit graphe de la maison pour la scène : la cabane de base puis chaque module (ordre de
 * pose), avec ses voisins du même étage par côté (une arche entre deux pièces voisines, un tunnel
 * qui suit ses voisins) et ce qu'il y a dessous et dessus (la rampe).
 */
export function voisinsMaison(ferme: Ferme): NoeudMaison[] {
  const els = elements(ferme);
  return els.map((e) => {
    const voisins: VoisinMaison[] = [];
    for (const { cote, di, dj } of DIRECTIONS) {
      for (const x of els) {
        if (x === e || x.etage !== e.etage) continue;
        const dans = new Set(x.cases.map(cle));
        const cases = e.cases.filter((c) => dans.has(cle({ i: c.i + di, j: c.j + dj })));
        if (cases.length > 0) voisins.push({ id: x.id, cote, cases });
      }
    }
    const dessous = e.etage > 1 ? (supportDe(els, e.etage, e)?.id ?? null) : null;
    const dessus = els.find((x) => x.etage === e.etage + 1 && memeCase(x, e))?.id ?? null;
    return {
      id: e.id,
      sorte: e.sorte,
      etage: e.etage,
      i: e.i,
      j: e.j,
      cases: e.cases,
      voisins,
      dessous,
      dessus,
    };
  });
}

/** Rang de chaque côté dans l'ordre des voisins (avant, gauche, arrière, droite). */
const RANG_COTE = new Map(DIRECTIONS.map((d, n) => [d.cote, n]));
const parRangee = (a: CaseFerme, b: CaseFerme) => a.j - b.j || a.i - b.i;

/**
 * Le graphe de la maison (`voisinsMaison`) quand la cabane passe de la pose `depuis` à la pose
 * `vers`, toute la maison tournée d'un bloc autour du centre de la cabane (`caseTournee`) : les
 * cases tournent, les côtés des voisins aussi (avant → gauche → arrière → droite à chaque quart
 * de tour). Donne exactement `voisinsMaison` de la ferme où la cabane a été déplacée ainsi. Pour
 * la scène : la maison montrée tournée pendant qu'on déplace la cabane.
 */
export function noeudsTournes(
  noeuds: readonly NoeudMaison[],
  depuis: Pose,
  vers: Pose,
): NoeudMaison[] {
  const tours = (((vers.rotation - depuis.rotation) % 4) + 4) % 4;
  const tourne = (cases: readonly CaseFerme[]) =>
    cases.map((c) => caseTournee(c, depuis, vers)).sort(parRangee);
  const cote = (c: CoteAcces): CoteAcces => DIRECTIONS[(RANG_COTE.get(c)! + tours) % 4]!.cote;
  return noeuds.map((n) => {
    const cases = tourne(n.cases);
    const voisins = n.voisins
      .map((v) => ({ id: v.id, cote: cote(v.cote), cases: tourne(v.cases) }))
      .sort((a, b) => RANG_COTE.get(a.cote)! - RANG_COTE.get(b.cote)!);
    return {
      ...n,
      i: Math.min(...cases.map((c) => c.i)),
      j: Math.min(...cases.map((c) => c.j)),
      cases,
      voisins,
    };
  });
}

/* ===================================================================== *
 * Lecture d'une sauvegarde
 * ===================================================================== */

type Objet = Record<string, unknown>;
const estObjet = (x: unknown): x is Objet =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const estEntierDans = (x: unknown, min: number, max: number): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;

/**
 * Relit le champ `maison` d'une sauvegarde : absent ou abîmé → `undefined` (comme un ancien
 * joueur). Un module abîmé (sorte inconnue, case hors de la plus grande ferme, étage pas 1 à 3,
 * id vide ou en double) est oublié ; `offerts` abîmé → 0. La forme de la maison est vérifiée
 * ensuite (`reparerMaison`).
 */
export function lireMaison(x: unknown): MaisonFerme | undefined {
  if (!estObjet(x) || !Array.isArray(x.modules)) return undefined;
  const ids = new Set<string>();
  const modules: ModuleMaison[] = [];
  for (const m of x.modules as unknown[]) {
    if (
      !estObjet(m) ||
      typeof m.id !== 'string' ||
      m.id.length === 0 ||
      ids.has(m.id) ||
      !(SORTES_MODULES as readonly unknown[]).includes(m.sorte) ||
      !estEntierDans(m.i, BORNES_POSES_MAX.min, BORNES_POSES_MAX.max) ||
      !estEntierDans(m.j, BORNES_POSES_MAX.min, BORNES_POSES_MAX.max) ||
      !estEntierDans(m.etage, 1, ETAGES_MAISON.max)
    ) {
      continue;
    }
    ids.add(m.id);
    modules.push({
      id: m.id,
      sorte: m.sorte as SorteModule,
      i: m.i,
      j: m.j,
      etage: m.etage as EtageMaison,
      ...(m.offert === true ? { offert: true as const } : {}),
    });
  }
  const offerts = estEntierDans(x.offerts, 0, Number.MAX_SAFE_INTEGER) ? x.offerts : undefined;
  return offerts === undefined ? { modules } : { modules, offerts };
}

/** La ferme sans ces modules, leur prix rendu (ou leur crédit offert). Rien ne se perd. */
function rendre(ferme: Ferme, partis: readonly ModuleMaison[]): Ferme {
  if (partis.length === 0) return ferme;
  const ids = new Set(partis.map((m) => m.id));
  const reste = modulesDe(ferme).filter((m) => !ids.has(m.id));
  const credits = partis.filter((m) => m.offert).length;
  const pieces = partis
    .filter((m) => !m.offert)
    .reduce((s, m) => s + modeleModule(m.sorte).prix, 0);
  return {
    ...ferme,
    pieces: ferme.pieces + pieces,
    maison: maisonAvec(reste, modulesOfferts(ferme) + credits),
  };
}

/**
 * Remet en ordre la maison et la disposition d'une ferme relue (ou bricolée), sans rien perdre :
 * 1. les modules qui ne tiennent pas (case de sol hors de la ferme ou interdite, sur la cabane ou
 *    un autre module, tunnel en hauteur, module sans support exact, élément de l'étage 1 qui ne
 *    touche plus la cabane) sont rangés, leur prix rendu (ou leur crédit offert) ;
 * 2. la disposition est réparée (`reparerDisposition` : la cabane et sa maison d'abord, les
 *    objets gênés s'écartent) ;
 * 3. si la maison ne tient toujours pas, tous ses modules sont rangés (prix rendus).
 * Une ferme déjà en ordre est rendue telle quelle.
 */
export function reparerMaison(ferme: Ferme): Ferme {
  const partis: ModuleMaison[] = [];
  let gardes = [...modulesDe(ferme)];
  const cabane = new Set(casesCabane(ferme).map(cle));
  // Étage 1 : cases constructibles, sans chevauchement (premier posé gardé).
  const prises = new Set(cabane);
  for (const m of gardes) {
    if (m.etage !== 1) continue;
    const cases = casesModule(m);
    if (cases.some((c) => !caseConstructible(ferme, c) || prises.has(cle(c)))) {
      partis.push(m);
      continue;
    }
    for (const c of cases) prises.add(cle(c));
  }
  gardes = gardes.filter((m) => !partis.includes(m));
  // Étage 1 : tout relié à la cabane.
  const sol = elements(ferme, gardes).filter((e) => e.etage === 1);
  const reliesIds = relies(sol);
  for (const m of gardes) if (m.etage === 1 && !reliesIds.has(m.id)) partis.push(m);
  gardes = gardes.filter((m) => !partis.includes(m));
  // Étages 2 et 3 : pile sur un support gardé, une seule pièce par support, pas de tunnel.
  for (const etage of [2, 3] as const) {
    const vus = new Set<string>();
    const els = elements(ferme, gardes);
    for (const m of gardes) {
      if (m.etage !== etage) continue;
      const support = supportDe(els, etage, m);
      const memesCases =
        support !== undefined &&
        support.cases.map(cle).join(';') === casesModule(m).map(cle).join(';');
      if (modeleModule(m.sorte).solSeulement || !memesCases || vus.has(cle(m))) {
        partis.push(m);
        continue;
      }
      vus.add(cle(m));
    }
    gardes = gardes.filter((m) => !partis.includes(m));
  }
  let g = rendre(ferme, partis);
  g = reparerDisposition(g);
  if (!dispositionValide(g) && modulesDe(g).length > 0) {
    g = reparerDisposition(rendre(g, modulesDe(g)));
  }
  return g;
}
