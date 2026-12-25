import {
  FRUITS,
  LEGUMES,
  MARCHE,
  MARCHE_EXIGEANT,
  NOURRITURES,
  RARETES,
  REPRODUCTION,
  SOINS,
  TYPES,
  VILLAGEOIS,
  XP,
  type IconeCommande,
  type NourritureId,
  type RareteId,
  type RecolteId,
  type TypeCommande,
  type Villageois,
  type VillageoisId,
} from '@foliii/content';
import { appliquerBesoinsAuto, besoinsAuto } from './achats';
import { HEURE, MINUTE, naitALaFerme, satisfaction, typeDe } from './etat';
import { avancerEnvies, envieDe, evenementsEnvie, intervalleEnvie, FLUX_ENVIES } from './envies';
import { estSorteStock, stockDe } from './gardeManger';
import { hasardNumero } from './hasard';
import { estAdulte } from './naissances';
import { auNid } from './nids';
import { evenementRattrapage, evenementsNiveau, niveauDe, renommeeDe } from './niveaux';
import { avancerQuete, evenementsQuete } from './quetes';
import { evenementsQuetesDuJour } from './quetesDuJour';
import type {
  Cochon,
  Commande,
  EtatMarche,
  Evenement,
  Ferme,
  Message,
  VillageoisAttente,
} from './types';

/** Flux de hasard des arrivées de villageois (voir `hasardNumero`). */
const FLUX_ARRIVEES = 1;
const ATTENTE_MS = MARCHE.attenteMinutes * MINUTE;

/* ============================================================================
 * Le temps du marché
 * ========================================================================== */

/** Graine du marché, dérivée de la date de création de la ferme (toujours la même). */
export function graineMarche(creeLe: number): number {
  return Math.trunc(creeLe % 4294967296) | 0;
}

/** Écart (ms) jusqu'à la prochaine arrivée, tiré entre MARCHE.arriveeMinutes.min et .max. */
function intervalleArrivee(u: number): number {
  const { min, max } = MARCHE.arriveeMinutes;
  return Math.round((min + u * (max - min)) * MINUTE);
}

/**
 * L'horloge du marché d'une ferme neuve (ou tout juste migrée) : graine tirée de `creeLe`,
 * premier villageois 2 à 3 min et première envie 2 à 4 min après `depuis`.
 */
export function marcheDeDepart(creeLe: number, depuis: number): EtatMarche {
  const graine = graineMarche(creeLe);
  return {
    graine,
    arrivees: 1,
    envies: 1,
    prochaineArriveeLe: depuis + intervalleArrivee(hasardNumero(graine, FLUX_ARRIVEES, 0)()),
    prochaineEnvieLe: depuis + intervalleEnvie(hasardNumero(graine, FLUX_ENVIES, 0)()),
  };
}

/**
 * Champs J3 d'une ferme neuve ou migrée : 0 pièce, 0 XP, rien d'acheté, personne à la barrière,
 * aucune envie, 1re quête, horloge du marché qui part de `depuis`.
 */
export function champsJ3(creeLe: number, depuis: number) {
  return {
    pieces: 0,
    xp: 0,
    achats: [],
    villageois: [],
    envie: null,
    quete: { index: 0, progres: 0 },
    marche: marcheDeDepart(creeLe, depuis),
  } satisfies Partial<Ferme>;
}

/** Les réglages des commandes pour le niveau du joueur : MARCHE, puis MARCHE_EXIGEANT. */
const reglagesCommandes = (ferme: Ferme) =>
  niveauDe(ferme.xp).niveau >= MARCHE_EXIGEANT.niveau ? MARCHE_EXIGEANT : MARCHE;

/** Races qu'un villageois peut demander : déjà dans le carnet et nées à la ferme. */
function racesCommandables(ferme: Ferme) {
  return TYPES.filter((t) => t.source === 'naissance' && (ferme.carnet.types[t.id] ?? 0) > 0);
}

/**
 * Chances de chaque type de commande pour la ferme du moment (total = 1), d'après
 * les poids du moment (`reglagesCommandes`). Sans race née à la ferme dans le carnet, « type » ne sort jamais (on
 * tire parmi les autres).
 */
export function chancesCommandes(ferme: Ferme): Record<TypeCommande, number> {
  const poids: Record<TypeCommande, number> = { ...reglagesCommandes(ferme).poidsCommandes };
  if (racesCommandables(ferme).length === 0) poids.type = 0;
  const total = Object.values(poids).reduce((s, x) => s + x, 0);
  const chances = { ...poids };
  for (const k of Object.keys(chances) as TypeCommande[]) chances[k] = poids[k] / total;
  return chances;
}

function tirerCommande(ferme: Ferme, u: number, v: number): Commande {
  const chances = chancesCommandes(ferme);
  const types = Object.keys(chances) as TypeCommande[];
  let choisi: TypeCommande = 'bebe';
  let reste = u;
  for (const k of types) {
    if (chances[k] <= 0) continue;
    choisi = k;
    if (reste < chances[k]) break;
    reste -= chances[k];
  }
  if (choisi === 'type') {
    const races = racesCommandables(ferme);
    const race = races[Math.floor(v * races.length)] ?? races[0]!;
    return { type: 'type', race: race.id };
  }
  if (choisi === 'rarete') {
    return { type: 'rarete', rarete: reglagesCommandes(ferme).rareteMinCommande };
  }
  return { type: choisi };
}

/**
 * Les villageois pendant le temps écoulé jusqu'à `t` : un toutes les 2 à 3 min, tiré parmi ceux
 * qui ne sont pas à la barrière ; pas d'arrivée (juste la date suivante) si 3 attendent ; départ
 * au bout de MARCHE.attenteMinutes. Après une très longue absence, seules les
 * SOINS.plafondHeures dernières heures sont rejouées : au plus 3 attendent au retour.
 */
function avancerVillageois(ferme: Ferme, t: number): Ferme {
  const { graine } = ferme.marche;
  let numero = ferme.marche.arrivees;
  let prochaine = ferme.marche.prochaineArriveeLe;
  let presents: VillageoisAttente[] = ferme.villageois;
  const fenetre = SOINS.plafondHeures * HEURE;
  if (t - prochaine > fenetre) {
    presents = [];
    prochaine = t - fenetre + intervalleArrivee(hasardNumero(graine, FLUX_ARRIVEES, numero)());
    numero += 1;
  }
  while (prochaine <= t) {
    const date = prochaine;
    presents = presents.filter((v) => v.arriveLe + ATTENTE_MS > date);
    const hasard = hasardNumero(graine, FLUX_ARRIVEES, numero);
    numero += 1;
    const ecart = intervalleArrivee(hasard());
    const [qui, commande, race] = [hasard(), hasard(), hasard()];
    const absents = VILLAGEOIS.filter((v) => !presents.some((p) => p.id === v.id));
    if (presents.length < MARCHE.maxQuiAttendent && absents.length > 0) {
      const v = absents[Math.floor(qui * absents.length)] ?? absents[0]!;
      presents = [
        ...presents,
        { id: v.id, arriveLe: date, commande: tirerCommande(ferme, commande, race) },
      ];
    }
    prochaine += ecart;
  }
  presents = presents.filter((v) => v.arriveLe + ATTENTE_MS > t);
  return {
    ...ferme,
    villageois: presents,
    marche: { ...ferme.marche, arrivees: numero, prochaineArriveeLe: prochaine },
  };
}

/**
 * Le marché pendant le temps écoulé de `avant` à `apres` (appelé par `avancerFerme`) :
 * mangeoire et abreuvoir, XP et quête des naissances, villageois, envies.
 */
export function avancerMarche(avant: Ferme, apres: Ferme): Ferme {
  const t = apres.majLe;
  let f = appliquerBesoinsAuto(avant, apres);
  const nes = f.cochons.filter(
    (c) => c.parents && !c.offertPar && !avant.cochons.some((x) => x.id === c.id),
  );
  if (nes.length > 0) {
    f = avancerQuete({ ...f, xp: f.xp + XP.naissance * nes.length }, 'voirNaissance');
  }
  return avancerEnvies(avancerVillageois(f, t), t);
}

/** Niveaux franchis et quête finie entre deux états (actions comprises). */
export function evenementsProgression(avant: Ferme, apres: Ferme): Evenement[] {
  return [
    ...evenementRattrapage(avant, apres),
    ...evenementsNiveau(avant.xp, apres.xp),
    ...evenementsQuete(avant, apres),
    ...evenementsQuetesDuJour(avant, apres),
  ];
}

/**
 * Ce que Piquou annonce pour le marché entre deux états : villageois arrivés, villageois repartis
 * (« À demain ! »), nouvelle envie, niveaux franchis, quête finie.
 */
export function evenementsMarche(avant: Ferme, apres: Ferme): Evenement[] {
  const evenements: Evenement[] = [];
  const meme = (a: VillageoisAttente, b: VillageoisAttente) =>
    a.id === b.id && a.arriveLe === b.arriveLe;
  for (const v of apres.villageois) {
    if (avant.villageois.some((a) => meme(a, v))) continue;
    evenements.push({
      type: 'villageoisArrive',
      villageoisId: v.id,
      message: { groupe: 'marche', cle: 'arrivee', valeurs: { nom2: prenom(v.id) } },
    });
  }
  for (const v of avant.villageois) {
    if (apres.villageois.some((a) => meme(a, v))) continue;
    if (v.arriveLe + ATTENTE_MS > apres.majLe) continue;
    evenements.push({
      type: 'villageoisParti',
      villageoisId: v.id,
      message: { groupe: 'marche', cle: 'aDemain', valeurs: { nom2: prenom(v.id) } },
    });
  }
  return [...evenements, ...evenementsEnvie(avant, apres), ...evenementsProgression(avant, apres)];
}

/* ============================================================================
 * Lecture pour la scène et l'interface
 * ========================================================================== */

function villageoisDe(id: VillageoisId): Villageois {
  const v = VILLAGEOIS.find((x) => x.id === id);
  if (!v) throw new Error(`Villageois inconnu : ${id}`);
  return v;
}
const prenom = (id: VillageoisId) => villageoisDe(id).prenom;

/** Un villageois qui attend, avec tout ce qu'il faut pour le dessiner. */
export interface VillageoisALaBarriere {
  id: VillageoisId;
  prenom: string;
  /** Fiche du contenu (visuel, accueil, départ). */
  villageois: Villageois;
  /** ms */
  arriveLe: number;
  /** ms : il repart (« À demain ! ») à cet instant s'il n'est pas servi. */
  partLe: number;
  commande: Commande;
  /** Icône dessinée de la bulle de commande (MARCHE.icones). */
  icone: IconeCommande;
}

/** Les villageois qui attendent à la barrière, dans l'ordre d'arrivée (3 au plus). */
export function villageoisALaBarriere(ferme: Ferme): VillageoisALaBarriere[] {
  return ferme.villageois.map((v) => ({
    id: v.id,
    prenom: prenom(v.id),
    villageois: villageoisDe(v.id),
    arriveLe: v.arriveLe,
    partLe: v.arriveLe + ATTENTE_MS,
    commande: v.commande,
    icone: MARCHE.icones[v.commande.type],
  }));
}

/** La commande de ce villageois, ou `null` s'il n'est pas (ou plus) à la barrière. */
export function commandeDe(ferme: Ferme, villageoisId: VillageoisId): Commande | null {
  return ferme.villageois.find((v) => v.id === villageoisId)?.commande ?? null;
}

/**
 * Le texte de la commande (TEXTES_MARCHE.commandes), affiché en haut quand on touche le
 * villageois. `null` s'il n'est pas à la barrière.
 */
export function messageCommande(ferme: Ferme, villageoisId: VillageoisId): Message | null {
  const c = commandeDe(ferme, villageoisId);
  if (!c) return null;
  if (c.type === 'type') {
    return { groupe: 'marche', cle: 'commandes.type', valeurs: { type: typeDe(c.race).nom } };
  }
  if (c.type === 'rarete') {
    const libelle = RARETES.find((r) => r.id === c.rarete)?.libelle ?? '';
    return { groupe: 'marche', cle: 'commandes.rarete', valeurs: { type: libelle } };
  }
  return { groupe: 'marche', cle: `commandes.${c.type}`, valeurs: {} };
}

const rangRarete = (id: RareteId) => RARETES.findIndex((r) => r.id === id);

/** Très content : satisfaction ≥ REPRODUCTION.tresContent.seuil (bonus de prix, commande). */
export function estTresContent(cochon: Cochon, ferme: Ferme): boolean {
  return satisfaction(cochon, ferme) >= REPRODUCTION.tresContent.seuil;
}

/** Ce cochon d'Inde remplit-il cette commande ? (`maintenant` : pour l'âge, par défaut `majLe`.) */
export function commandeRemplie(
  ferme: Ferme,
  commande: Commande,
  cochonId: string,
  maintenant: number = ferme.majLe,
): boolean {
  const c = ferme.cochons.find((x) => x.id === cochonId);
  if (!c) return false;
  switch (commande.type) {
    case 'type':
      return c.type === commande.race;
    case 'bebe':
      return !estAdulte(c, maintenant);
    case 'tresContent':
      return estTresContent(c, ferme);
    case 'rarete':
      return rangRarete(typeDe(c.type).rarete) >= rangRarete(commande.rarete);
  }
}

/** Le prix d'un cochon d'Inde confié, pour la carte de confirmation. */
export interface PrixConfier {
  /** Pièces gagnées : round(base × bonus commande × bonus très content × renommée). */
  prix: number;
  /** Prix de base de sa rareté (MARCHE.prix). */
  base: number;
  commandeRemplie: boolean;
  /** Le bonus « très content » s'applique. */
  tresContent: boolean;
  bonusCommandePourcent: number;
  bonusTresContentPourcent: number;
  /** La renommée de la ferme (0 avant le premier palier), toujours comptée. */
  renommeePourcent: number;
}

/**
 * Combien ce villageois donne pour ce cochon d'Inde : prix de base de la rareté, × 1,5 si la
 * commande est remplie (× 2 après le niveau 50), × 1,2 si très content, puis la renommée, arrondi.
 * Un cochon hors commande se confie au prix de base (avec le bonus très content s'il l'est).
 */
export function prixDe(
  ferme: Ferme,
  villageoisId: VillageoisId,
  cochonId: string,
  maintenant: number = ferme.majLe,
): PrixConfier {
  const c = ferme.cochons.find((x) => x.id === cochonId);
  if (!c) throw new Error(`Cochon d'Inde inconnu : ${cochonId}`);
  const base = MARCHE.prix[typeDe(c.type).rarete];
  const commande = commandeDe(ferme, villageoisId);
  const remplie = commande !== null && commandeRemplie(ferme, commande, cochonId, maintenant);
  const tresContent = estTresContent(c, ferme);
  const { bonusCommandePourcent } = reglagesCommandes(ferme);
  const renommeePourcent = renommeeDe(ferme.xp);
  let prix: number = base;
  if (remplie) prix *= 1 + bonusCommandePourcent / 100;
  if (tresContent) prix *= 1 + MARCHE.bonusTresContentPourcent / 100;
  prix *= 1 + renommeePourcent / 100;
  return {
    prix: Math.round(prix),
    base,
    commandeRemplie: remplie,
    tresContent,
    bonusCommandePourcent,
    bonusTresContentPourcent: MARCHE.bonusTresContentPourcent,
    renommeePourcent,
  };
}

/**
 * La récompense promise par ce villageois (« Je te donne {n} pièces ») : le meilleur prix parmi
 * les cochons d'Inde qui remplissent sa commande et peuvent partir, sinon le prix d'un cochon
 * d'Inde de la rareté demandée qui la remplirait (commun pour un bébé ou un très content).
 */
export function recompenseCommande(ferme: Ferme, villageoisId: VillageoisId): number | null {
  const commande = commandeDe(ferme, villageoisId);
  if (!commande) return null;
  const prix = ferme.cochons
    .filter((c) => peutServir(ferme, c.id).ok)
    .map((c) => prixDe(ferme, villageoisId, c.id))
    .filter((p) => p.commandeRemplie)
    .map((p) => p.prix);
  if (prix.length > 0) return Math.max(...prix);
  const rarete: RareteId =
    commande.type === 'type'
      ? typeDe(commande.race).rarete
      : commande.type === 'rarete'
        ? commande.rarete
        : (RARETES[0]?.id ?? 'commun');
  return Math.round(
    MARCHE.prix[rarete] *
      (1 + reglagesCommandes(ferme).bonusCommandePourcent / 100) *
      (1 + renommeeDe(ferme.xp) / 100),
  );
}

/**
 * Les héros (MARCHE.jamaisConfies) et les cochons d'Inde reçus ne partent jamais. J7 : un Givre
 * adopté au Mont Givre (`adopteAu`) n'est pas un héros, même sans parents.
 */
export function estHeros(cochon: Cochon): boolean {
  if (MARCHE.jamaisConfies.includes(cochon.type)) return true;
  if (cochon.adopteAu !== undefined) return false;
  return !naitALaFerme(typeDe(cochon.type)) || !cochon.parents;
}

/** Pourquoi un cochon d'Inde ne peut pas partir (= clés de TEXTES_MARCHE.refus). */
export type RaisonRefus = 'heros' | 'garde' | 'nid';

export type VerdictServir = { ok: true } | { ok: false; raison: RaisonRefus; message: Message };

/**
 * Ce cochon d'Inde peut-il partir avec un villageois ? Jamais un héros, un cochon gardé (cœur
 * cadenas) ni un parent en sieste au nid ; sinon un refus gentil avec la raison.
 */
export function peutServir(ferme: Ferme, cochonId: string): VerdictServir {
  const c = ferme.cochons.find((x) => x.id === cochonId);
  if (!c) throw new Error(`Cochon d'Inde inconnu : ${cochonId}`);
  const refus = (raison: RaisonRefus): VerdictServir => ({
    ok: false,
    raison,
    message: { groupe: 'marche', cle: `refus.${raison}`, valeurs: { nom: c.nom } },
  });
  if (estHeros(c)) return refus('heros');
  if (c.garde) return refus('garde');
  if (auNid(ferme, cochonId) !== null) return refus('nid');
  return { ok: true };
}

/**
 * Boutons du menu d'un cochon d'Inde (= clés de TEXTES.interface et TEXTES_MARCHE.libelles, ou
 * une récolte du garde-manger : LEGUMES, FRUITS).
 */
export type ActionCochon = NourritureId | RecolteId | 'eau' | 'calin' | 'garder' | 'nePlusGarder';

/**
 * Les boutons du menu de ce cochon d'Inde, dans cet ordre : nourritures (ordre de NOURRITURES,
 * sans celles `retireeDuMenu`), récoltes du garde-manger (légumes toujours, fruits si le verger est
 * acheté), Eau, Câlin, puis Garder ou Ne plus garder (jamais pour un héros, gardé d'office).
 * Les nourritures comptées et les récoltes restent listées même à 0 (l'interface les grise :
 * `compteurMenu`). Après la mangeoire : plus de Foin, sauf si c'est l'envie en cours. Après
 * l'abreuvoir : plus d'Eau.
 */
export function actionsCochon(ferme: Ferme, cochonId: string): ActionCochon[] {
  const c = ferme.cochons.find((x) => x.id === cochonId);
  if (!c) return [];
  const auto = new Set(besoinsAuto(ferme).map((b) => b.besoin));
  const envie = envieDe(ferme, cochonId);
  const actions: ActionCochon[] = NOURRITURES.filter(
    (n) =>
      !n.retireeDuMenu &&
      (n.rare || n.comptee || !auto.has('satiete') || envie?.nourriture === n.id),
  ).map((n) => n.id);
  actions.push(...LEGUMES.map((l) => l.id));
  if (ferme.achats.includes('verger')) actions.push(...FRUITS.map((f) => f.id));
  if (!auto.has('hydratation')) actions.push('eau');
  actions.push('calin');
  if (!estHeros(c)) actions.push(c.garde ? 'nePlusGarder' : 'garder');
  return actions;
}

/**
 * La pastille d'un bouton du menu du cochon d'Inde : combien il en reste (granulés et récoltes :
 * le garde-manger ; champignons : leur stock à recharge), ou `null` si ce n'est pas compté (foin,
 * eau, câlin…). À 0, le bouton est grisé et son toucher montre `conseilStockVide`.
 */
export function compteurMenu(ferme: Ferme, action: ActionCochon): number | null {
  if (estSorteStock(action)) return stockDe(ferme, action);
  if (NOURRITURES.some((n) => n.id === action && n.rare)) return ferme.champignons;
  return null;
}

/* ============================================================================
 * Actions du marché
 * ========================================================================== */

/** Confier un cochon d'Inde à un villageois (voir `agir`, action `servirVillageois`). */
export function servirVillageois(
  ferme: Ferme,
  villageoisId: VillageoisId,
  cochonId: string,
  maintenant: number,
): { ok: boolean; ferme: Ferme; message: Message } {
  const c = ferme.cochons.find((x) => x.id === cochonId);
  if (!c) throw new Error(`Cochon d'Inde inconnu : ${cochonId}`);
  if (!ferme.villageois.some((v) => v.id === villageoisId)) {
    return {
      ok: false,
      ferme,
      message: { groupe: 'marche', cle: 'aDemain', valeurs: { nom2: prenom(villageoisId) } },
    };
  }
  const verdict = peutServir(ferme, cochonId);
  if (!verdict.ok) return { ok: false, ferme, message: verdict.message };
  const { prix } = prixDe(ferme, villageoisId, cochonId, maintenant);
  const g: Ferme = {
    ...ferme,
    pieces: ferme.pieces + prix,
    xp: ferme.xp + XP.vente,
    cochons: ferme.cochons.filter((x) => x.id !== cochonId),
    villageois: ferme.villageois.filter((v) => v.id !== villageoisId),
    envie: ferme.envie?.cochonId === cochonId ? null : ferme.envie,
  };
  return {
    ok: true,
    ferme: avancerQuete(g, 'confierVillageois'),
    message: {
      groupe: 'villageois',
      cle: `${villageoisId}.depart`,
      valeurs: { nom: c.nom, nom2: prenom(villageoisId) },
      suite: { groupe: 'marche', cle: 'confier.gagne', valeurs: { n: prix } },
    },
  };
}

/** Garder (cœur cadenas) ou ne plus garder ; refusé pour un héros, déjà gardé d'office. */
export function garder(
  ferme: Ferme,
  cochonId: string,
  garde: boolean,
): { ok: boolean; ferme: Ferme; message: Message } {
  const c = ferme.cochons.find((x) => x.id === cochonId);
  if (!c) throw new Error(`Cochon d'Inde inconnu : ${cochonId}`);
  if (estHeros(c)) {
    return {
      ok: false,
      ferme,
      message: { groupe: 'marche', cle: 'refus.heros', valeurs: { nom: c.nom } },
    };
  }
  const cochons = ferme.cochons.map((x) => {
    if (x.id !== cochonId) return x;
    const copie: Cochon = { ...x, garde: true };
    if (!garde) delete copie.garde;
    return copie;
  });
  return {
    ok: true,
    ferme: { ...ferme, cochons },
    message: {
      groupe: 'marche',
      cle: garde ? 'garder.garde' : 'garder.libre',
      valeurs: { nom: c.nom },
    },
  };
}
