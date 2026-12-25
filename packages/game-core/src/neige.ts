/**
 * J7 : le Mont Givre, chemin de la Neige (docs/game-design.md, section 11.4). Règles pures : l'heure
 * est passée en paramètre, le hasard vient de la graine de l'île (dérivée de `creeLe`, comme le
 * marché) et du numéro de chaque Givre. Tous les chiffres et textes sont dans `NEIGE`, `HUMEURS`,
 * `NOMS_GIVRE` et `TEXTES_NEIGE` (packages/content).
 *
 * L'île n'est pas une deuxième ferme : ses Givre sauvages, le stock d'adoptions et Poupi vivent
 * dans `ferme.neige`. Un Givre adopté (ou Poupi) devient un vrai cochon d'Inde de la ferme.
 */
import {
  CHAMPIGNONS,
  HEROS,
  HUMEURS,
  HUMEURS_GIVRE,
  NEIGE,
  NOMS_GIVRE,
  NOURRITURES,
  REPRODUCTION,
  SOINS,
  type GainsGestes,
  type GesteId,
  type HumeurGivreId,
  type NourritureId,
  type ResultatGeste,
} from '@foliii/content';
import { capaciteCabane } from './achats';
import { HEURE, typeDe } from './etat';
import { hasardNumero } from './hasard';
import { graineMarche } from './marche';
import { niveauDe } from './niveaux';
import type {
  AttenteNeige,
  CleNeige,
  Cochon,
  EtatNeige,
  Evenement,
  Ferme,
  GivreSauvage,
  Message,
  PoupiNeige,
  ResultatNeige,
  Valeurs,
} from './types';

/** Flux de hasard des Givre de l'île (voir `hasardNumero` ; 1 = villageois, 2 = envies). */
const FLUX_GIVRE = 3;

/** La cible des actions qui visent Poupi (`gesteNeige`, `adopterNeige`). */
export const CIBLE_POUPI: string = NEIGE.poupi.type;

const msg = (cle: CleNeige, valeurs: Valeurs = {}, suite?: Message): Message =>
  suite ? { groupe: 'neige', cle, valeurs, suite } : { groupe: 'neige', cle, valeurs };

const pareil = (nom: string) => nom.normalize('NFC').toLocaleLowerCase('fr');

/* ============================================================================
 * L'île : tirage des Givre, départ, recharge des adoptions
 * ========================================================================== */

/**
 * Le Givre numéro `numero` de l'île : caractère, sexe (REPRODUCTION.chanceMale) et nom de
 * NOMS_GIVRE pas encore porté (`nomsPris`, en minuscules ; s'ils le sont tous, un nom au hasard).
 * Toujours le même pour la même graine et le même numéro.
 */
export function tirerGivre(
  graine: number,
  numero: number,
  nomsPris: ReadonlySet<string> = new Set(),
): GivreSauvage {
  const r = hasardNumero(graine, FLUX_GIVRE, numero);
  const humeur = HUMEURS_GIVRE[Math.floor(r() * HUMEURS_GIVRE.length)] ?? HUMEURS_GIVRE[0];
  const sexe = r() * 100 < REPRODUCTION.chanceMale ? 'male' : 'femelle';
  const libres = NOMS_GIVRE.filter((n) => !nomsPris.has(pareil(n)));
  const liste = libres.length > 0 ? libres : NOMS_GIVRE;
  const nom = liste[Math.floor(r() * liste.length)] ?? liste[0] ?? '';
  return { id: `givre-${numero}`, nom, humeur, sexe, confiance: 0, dernierGeste: null };
}

/** Noms déjà portés sur l'île et à la ferme (pour ne pas tirer deux fois le même). */
const nomsPris = (givre: readonly GivreSauvage[], cochons: readonly Pick<Cochon, 'nom'>[]) =>
  new Set([...givre, ...cochons].map((x) => pareil(x.nom)));

/**
 * Remplace chaque place vide (`null`) de l'île par un nouveau Givre, dans l'ordre, puis complète
 * jusqu'à NEIGE.givreSurIle. Les numéros ne sont jamais réutilisés.
 */
function completerIle(
  neige: Omit<EtatNeige, 'givre'> & { givre: (GivreSauvage | null)[] },
  cochons: readonly Pick<Cochon, 'nom'>[],
): EtatNeige {
  let prochain = neige.prochainGivre;
  const places = [...neige.givre];
  while (places.length < NEIGE.givreSurIle) places.push(null);
  const givre: GivreSauvage[] = [];
  for (let i = 0; i < NEIGE.givreSurIle; i++) {
    const place = places[i];
    if (place) {
      givre.push(place);
      continue;
    }
    const presents = [...givre, ...places.slice(i + 1).filter((x) => x !== null)];
    givre.push(tirerGivre(neige.graine, prochain, nomsPris(presents, cochons)));
    prochain += 1;
  }
  return { ...neige, givre, prochainGivre: prochain };
}

/**
 * Le Mont Givre d'une ferme neuve (ou d'une vieille sauvegarde) : 4 Givre tirés avec la graine
 * de `creeLe`, stock d'adoptions plein (recharge comptée depuis `depuis`), Poupi caché.
 */
export function neigeDepart(
  creeLe: number,
  depuis: number,
  cochons: readonly Pick<Cochon, 'nom'>[] = [],
): EtatNeige {
  return completerIle(
    {
      graine: graineMarche(creeLe),
      prochainGivre: 1,
      givre: [],
      adoptions: NEIGE.adoptions.stockDepart,
      adoptionsMajLe: depuis,
      givreAdoptes: 0,
      poupi: { retrouve: false, confiance: 0, dernierGeste: null },
    },
    cochons,
  );
}

/**
 * Recharge des adoptions jusqu'à `t` (temps réel, jeu fermé compris), comme les champignons :
 * +1 toutes les NEIGE.adoptions.rechargeMs, jamais au-dessus de stockMax. `t` ne recule jamais
 * (`avancerFerme` passe max(majLe, maintenant)) ; une base dans le futur (sauvegarde abîmée) est
 * ramenée à `t`.
 */
export function rechargerAdoptions(neige: EtatNeige, t: number): EtatNeige {
  const { stockMax, rechargeMs } = NEIGE.adoptions;
  if (!Number.isFinite(t)) return neige;
  if (neige.adoptions >= stockMax) {
    return neige.adoptionsMajLe === t ? neige : { ...neige, adoptionsMajLe: t };
  }
  const base = Math.min(neige.adoptionsMajLe, t);
  const gagnes = Math.floor((t - base) / rechargeMs);
  const adoptions = Math.min(stockMax, neige.adoptions + gagnes);
  const adoptionsMajLe = adoptions >= stockMax ? t : base + gagnes * rechargeMs;
  if (adoptions === neige.adoptions && adoptionsMajLe === neige.adoptionsMajLe) return neige;
  return { ...neige, adoptions, adoptionsMajLe };
}

/** Le Mont Givre de cette ferme (une ferme d'avant J7 tenue en mémoire reçoit une île neuve). */
export function neigeDe(ferme: Ferme): EtatNeige {
  return (
    (ferme.neige as EtatNeige | undefined) ?? neigeDepart(ferme.creeLe, ferme.majLe, ferme.cochons)
  );
}

/** La porte de glace est ouverte : niveau du joueur ≥ NEIGE.niveauDeblocage. */
export function neigeOuverte(ferme: Ferme): boolean {
  return niveauDe(ferme.xp).niveau >= NEIGE.niveauDeblocage;
}

/* ============================================================================
 * Un geste (la règle de NEIGE, dans l'ordre)
 * ========================================================================== */

/** Ce qu'il faut savoir d'une cible pour calculer un geste. */
export interface CibleGeste {
  gains: GainsGestes;
  /** Sa nourriture préférée (`TYPES[].nourriturePreferee`). */
  preferee: NourritureId;
}

const estChampignon = (n: NourritureId | undefined) =>
  n !== undefined && NOURRITURES.some((x) => x.id === n && x.rare);

/**
 * Le gain et le résultat d'un geste, dans l'ordre de la règle (commentaire de NEIGE) :
 * 1. Offrir un champignon : + `confiance.champignon`, résultat `champignon`.
 * 2. Même geste que `precedent` : + `confiance.repete`, résultat `dejaFait`.
 * 3. Gain de la table ; Offrir une autre nourriture que la préférée : + `autreNourriture`,
 *    jamais sous 0 (`pasSonTruc` s'il tombe à 0).
 * 4. Jamais moins que −`reculeMax` ; résultat selon le gain (≥ 2 adore, 1 aime, 0 bof, < 0 recule).
 * Le stock de champignons et les bornes de la jauge sont l'affaire de l'appelant.
 */
export function calculerGeste(
  cible: CibleGeste,
  geste: GesteId,
  nourriture: NourritureId | undefined,
  precedent: GesteId | null,
): { gain: number; resultat: ResultatGeste } {
  const c = NEIGE.confiance;
  if (geste === 'offrir' && estChampignon(nourriture)) {
    return { gain: c.champignon, resultat: 'champignon' };
  }
  if (geste === precedent) return { gain: c.repete, resultat: 'dejaFait' };
  let gain: number = cible.gains[geste];
  if (geste === 'offrir' && nourriture !== cible.preferee) {
    gain = Math.max(0, gain + c.autreNourriture);
    if (gain === 0) return { gain: 0, resultat: 'pasSonTruc' };
  }
  gain = Math.max(-c.reculeMax, gain);
  const resultat: ResultatGeste =
    gain >= 2 ? 'adore' : gain === 1 ? 'aime' : gain === 0 ? 'bof' : 'recule';
  return { gain, resultat };
}

/** La réaction à afficher (TEXTES_NEIGE.reactions). {nom} = « Le Givre » ou « Poupi ». */
function messageReaction(geste: GesteId, resultat: ResultatGeste, nom: string): Message {
  const cle =
    resultat === 'dejaFait' || resultat === 'pasSonTruc' || resultat === 'champignon'
      ? (`reactions.${resultat}` as const)
      : (`reactions.${geste}.${resultat}` as const);
  return msg(cle, { nom });
}

const humeurDe = (id: HumeurGivreId) => HUMEURS.find((h) => h.id === id) ?? HUMEURS[0]!;

/**
 * Nom d'un Givre sauvage dans les réactions : « Le Givre ».
 * À FAIRE (game-designer) : un libellé TEXTES_NEIGE.libelles.leGivre éviterait l'article écrit ici.
 */
const nomGivreSauvage = () => `Le ${typeDe(NEIGE.typeSauvage).nom}`;
const nomPoupi = () => typeDe(NEIGE.poupi.type).nom;

/* ============================================================================
 * Adoption
 * ========================================================================== */

/** Pourquoi un Givre à la jauge pleine attend (ferme pleine d'abord), ou `null` s'il peut venir. */
function attenteGivre(ferme: Ferme, neige: EtatNeige): AttenteNeige | null {
  if (ferme.cochons.length >= capaciteCabane(ferme)) return 'fermePleine';
  if (neige.adoptions <= 0) return 'plusAujourdhui';
  return null;
}

/** Le texte d'attente d'un Givre prêt (heures jusqu'à la prochaine adoption, arrondies au-dessus). */
function messageAttente(attente: AttenteNeige, neige: EtatNeige, t: number): Message {
  if (attente === 'fermePleine') return msg('adoption.fermePleine');
  const reste = neige.adoptionsMajLe + NEIGE.adoptions.rechargeMs - t;
  if (reste < HEURE) return msg('adoption.plusAujourdhuiBientot');
  return msg('adoption.plusAujourdhui', { n: Math.ceil(reste / HEURE) });
}

/** Page du carnet comptée (+1) ; un événement `nouvellePage` la première fois. */
function compterPage(
  ferme: Ferme,
  type: Cochon['type'],
): { ferme: Ferme; evenements: Evenement[] } {
  const avant = ferme.carnet.types[type] ?? 0;
  const g = {
    ...ferme,
    carnet: { ...ferme.carnet, types: { ...ferme.carnet.types, [type]: avant + 1 } },
  };
  const evenements: Evenement[] =
    avant > 0
      ? []
      : [
          {
            type: 'nouvellePage',
            typeId: type,
            message: { groupe: 'carnet', cle: 'nouvellePage', valeurs: { type: typeDe(type).nom } },
          },
        ];
  return { ferme: g, evenements };
}

/** Ce que rend une action de la Neige à `agir`. */
export interface ResultatAgirNeige {
  ok: boolean;
  ferme: Ferme;
  message: Message;
  neige?: ResultatNeige;
  /** Le cochon d'Inde arrivé à la ferme. */
  cochonId?: string;
  /** Page nouvelle du carnet (comme pour une naissance). */
  evenements: Evenement[];
}

/**
 * Le Givre à la place `i` vient à la ferme, s'il le peut (place libre, adoption en stock) :
 * cochon d'Inde adulte sans parents (même id, donc même robe), `adopteAu: 'neige'`, besoins de
 * départ ; XP et pièces de NEIGE.recompenses.givre ; stock −1 ; un nouveau Givre prend sa place ;
 * page du carnet. Sinon il attend, jauge pleine (`ok: false`, ferme inchangée).
 */
function adopterGivre(f: Ferme, i: number, t: number): ResultatAgirNeige {
  const neige = f.neige;
  const g = neige.givre[i]!;
  const attente = attenteGivre(f, neige);
  if (attente) {
    return {
      ok: false,
      ferme: f,
      message: messageAttente(attente, neige, t),
      neige: { attente },
      evenements: [],
    };
  }
  const cochon: Cochon = {
    id: g.id,
    nom: g.nom,
    satiete: SOINS.depart,
    hydratation: SOINS.depart,
    bonheur: SOINS.depart,
    dernierCalinLe: 0,
    type: NEIGE.typeSauvage,
    sexe: g.sexe,
    neLe: t,
    adopteAu: NEIGE.monde,
  };
  const cochons = [...f.cochons, cochon];
  const givreAdoptes = neige.givreAdoptes + 1;
  const { stockMax } = NEIGE.adoptions;
  const ile = completerIle(
    { ...neige, givre: neige.givre.map((x, j) => (j === i ? null : x)) },
    cochons,
  );
  const { ferme, evenements } = compterPage(
    {
      ...f,
      cochons,
      xp: f.xp + NEIGE.recompenses.givre.xp,
      pieces: f.pieces + NEIGE.recompenses.givre.pieces,
      neige: {
        ...ile,
        adoptions: neige.adoptions - 1,
        // Stock plein : la recharge part de maintenant (comme un champignon mangé).
        adoptionsMajLe:
          neige.adoptions >= stockMax ? Math.max(neige.adoptionsMajLe, t) : neige.adoptionsMajLe,
        givreAdoptes,
      },
    },
    cochon.type,
  );
  const grotte =
    givreAdoptes === NEIGE.poupi.givreAvant && !neige.poupi.retrouve
      ? msg('poupi.grotteOuverte')
      : undefined;
  return {
    ok: true,
    ferme,
    message: msg('adoption.reussie', { nom: g.nom }, grotte),
    neige: { adopte: g.id },
    cochonId: g.id,
    evenements,
  };
}

/** Poupi rejoint la ferme (place libre ; il n'utilise pas le stock d'adoptions). */
function retrouverPoupi(f: Ferme, t: number): ResultatAgirNeige {
  if (f.cochons.length >= capaciteCabane(f)) {
    return {
      ok: false,
      ferme: f,
      message: msg('poupi.fermePleine'),
      neige: { attente: 'fermePleine' },
      evenements: [],
    };
  }
  const h = HEROS.find((x) => x.id === NEIGE.poupi.type);
  if (!h) throw new Error(`Héros introuvable : ${NEIGE.poupi.type}`);
  const poupi: Cochon = {
    id: h.id,
    nom: h.nom,
    satiete: SOINS.depart,
    hydratation: SOINS.depart,
    bonheur: SOINS.depart,
    dernierCalinLe: 0,
    type: NEIGE.poupi.type,
    sexe: h.sexe,
    neLe: t,
  };
  const { ferme, evenements } = compterPage(
    {
      ...f,
      cochons: [...f.cochons, poupi],
      xp: f.xp + NEIGE.recompenses.poupi.xp,
      pieces: f.pieces + NEIGE.recompenses.poupi.pieces,
      neige: { ...f.neige, poupi: { ...f.neige.poupi, retrouve: true } },
    },
    poupi.type,
  );
  return {
    ok: true,
    ferme,
    // Le toboggan (`poupi.pouvoir`) sera annoncé quand la scène le montrera.
    message: msg('poupi.retrouve'),
    neige: { adopte: poupi.id },
    cochonId: poupi.id,
    evenements,
  };
}

/* ============================================================================
 * Les actions (appelées par `agir`, ferme déjà avancée jusqu'à maintenant)
 * ========================================================================== */

export type ActionNeige =
  | { type: 'gesteNeige'; cible: string; geste: GesteId; nourriture?: NourritureId | undefined }
  | { type: 'adopterNeige'; cible: string }
  | { type: 'momentNeige'; cible: string }
  | { type: 'glissadePoupi' };

const poupiParti = (f: Ferme) =>
  f.neige.poupi.retrouve || f.cochons.some((c) => c.id === CIBLE_POUPI);

/** Le message de la grotte fermée, avec le nombre de Givre qui manquent. */
const grotteFermee = (f: Ferme) =>
  msg(
    'poupi.grotteFermee',
    {},
    msg('poupi.indiceGivre', { n: NEIGE.poupi.givreAvant - f.neige.givreAdoptes }),
  );

/**
 * La nourriture d'Offrir (obligatoire, parmi NEIGE.nourrituresOffertes) ; `undefined` pour un
 * autre geste. Une nourriture absente ou hors du menu est une erreur du jeu, pas du joueur.
 */
function nourritureDe(action: Extract<ActionNeige, { type: 'gesteNeige' }>) {
  if (action.geste !== 'offrir') return undefined;
  const n = action.nourriture;
  if (n === undefined || !NEIGE.nourrituresOffertes.includes(n)) {
    throw new Error(`Nourriture à offrir invalide : ${String(n)}`);
  }
  return n;
}

/**
 * Applique un geste, avec le champignon consommé s'il y en a un. Rend la nouvelle confiance
 * (bornée ; une jauge déjà pleine le reste : un Givre prêt qui attend ne perd rien) et la ferme.
 * `null` : plus de champignon (refus).
 */
function appliquerGeste(
  f: Ferme,
  cible: CibleGeste,
  avant: { confiance: number; dernierGeste: GesteId | null },
  flocons: number,
  action: Extract<ActionNeige, { type: 'gesteNeige' }>,
  t: number,
) {
  const nourriture = nourritureDe(action);
  const champignon = estChampignon(nourriture);
  if (champignon && f.champignons <= 0) return null;
  const calcul = calculerGeste(cible, action.geste, nourriture, avant.dernierGeste);
  const confiance =
    avant.confiance >= flocons
      ? flocons
      : Math.min(flocons, Math.max(0, avant.confiance + calcul.gain));
  const ferme: Ferme = champignon
    ? {
        ...f,
        champignons: f.champignons - 1,
        champignonsMajLe:
          f.champignons >= CHAMPIGNONS.stockMax
            ? Math.max(f.champignonsMajLe, t)
            : f.champignonsMajLe,
      }
    : f;
  return { ...calcul, confiance, ferme };
}

const plusDeChampignons = (f: Ferme): ResultatAgirNeige => ({
  ok: false,
  ferme: f,
  message: { groupe: 'reactions', cle: 'plusDeChampignons', valeurs: {} },
  evenements: [],
});

/**
 * Une action de la Neige sur la ferme `f`, déjà avancée jusqu'à maintenant (`f.majLe`). Refus
 * gentil (ferme inchangée) avant le niveau de la porte, grotte fermée, Poupi déjà retrouvé, plus de
 * champignon, Givre pas encore prêt ; refus gentil pour un Givre parti ; erreur pour une nourriture invalide.
 * - `gesteNeige` : la confiance bouge selon `calculerGeste` ; jauge pleine, il vient tout de suite
 *   s'il le peut (message de réaction + suite d'adoption), sinon il attend (suite d'attente).
 * - `adopterNeige` : un Givre (ou Poupi) prêt qui attendait vient, s'il le peut maintenant.
 * - `momentNeige` (l'aventure, sur un Givre seulement) : un flocon de plus, puis comme un geste.
 * - `glissadePoupi` : il est battu : sa jauge est pleine et il vient s'il le peut.
 */
export function agirNeige(f: Ferme, action: ActionNeige): ResultatAgirNeige {
  const t = f.majLe;
  const refus = (message: Message): ResultatAgirNeige => ({
    ok: false,
    ferme: f,
    message,
    evenements: [],
  });
  if (!neigeOuverte(f)) {
    return refus(msg('porte.verrouillee', { n: NEIGE.niveauDeblocage }));
  }

  if (action.type === 'glissadePoupi') {
    if (poupiParti(f)) return refus(msg('poupi.grotteVide'));
    if (f.neige.givreAdoptes < NEIGE.poupi.givreAvant) return refus(grotteFermee(f));
    const poupi: PoupiNeige = { ...f.neige.poupi, confiance: NEIGE.poupi.flocons };
    // Gagnée, mais ferme pleine : la victoire compte, il attend jauge pleine (`adopterNeige`).
    return { ...retrouverPoupi({ ...f, neige: { ...f.neige, poupi } }, t), ok: true };
  }

  if (action.cible === CIBLE_POUPI) {
    // Poupi ne s'apprivoise pas au bon moment : il veut sa glissade.
    if (action.type === 'momentNeige') return refus(messageGrotte(f));
    if (poupiParti(f)) return refus(msg('poupi.grotteVide'));
    if (f.neige.givreAdoptes < NEIGE.poupi.givreAvant) return refus(grotteFermee(f));
    const p = f.neige.poupi;
    const { flocons } = NEIGE.poupi;
    if (action.type === 'adopterNeige') {
      return p.confiance >= flocons ? retrouverPoupi(f, t) : refus(msg('poupi.indiceGlissade'));
    }
    const cible = {
      gains: NEIGE.poupi.gains,
      preferee: typeDe(NEIGE.poupi.type).nourriturePreferee,
    };
    const g = appliquerGeste(f, cible, p, flocons, action, t);
    if (!g) return plusDeChampignons(f);
    // Poupi ne recule jamais.
    const poupi: PoupiNeige = {
      ...p,
      confiance: Math.max(p.confiance, g.confiance),
      dernierGeste: action.geste,
    };
    const ferme = { ...g.ferme, neige: { ...g.ferme.neige, poupi } };
    const reaction = messageReaction(action.geste, g.resultat, nomPoupi());
    const detail = { resultat: g.resultat, gain: g.gain };
    if (poupi.confiance < flocons) {
      return { ok: true, ferme, message: reaction, neige: detail, evenements: [] };
    }
    return suiteAdoption(retrouverPoupi(ferme, t), reaction, detail);
  }

  const i = f.neige.givre.findIndex((x) => x.id === action.cible);
  // Id périmé (double appui, ferme remplacée par la synchro pendant le geste) : refus gentil.
  if (i < 0) return refus(msg('reactions.parti'));
  const sauvage = f.neige.givre[i]!;
  if (action.type === 'adopterNeige') {
    if (sauvage.confiance < NEIGE.flocons) return refus(msg(`humeurs.${sauvage.humeur}`));
    return adopterGivre(f, i, t);
  }
  if (action.type === 'momentNeige') {
    const confiance = Math.min(NEIGE.flocons, sauvage.confiance + 1);
    const givre = f.neige.givre.map((x, j) => (j === i ? { ...x, confiance } : x));
    const ferme = { ...f, neige: { ...f.neige, givre } };
    const reaction = msg('reactions.offrir.adore', { nom: nomGivreSauvage() });
    const detail: ResultatNeige = { resultat: 'aime', gain: 1 };
    if (confiance < NEIGE.flocons) {
      return { ok: true, ferme, message: reaction, neige: detail, evenements: [] };
    }
    return suiteAdoption(adopterGivre(ferme, i, t), reaction, detail);
  }
  const cible = {
    gains: humeurDe(sauvage.humeur).gains,
    preferee: typeDe(NEIGE.typeSauvage).nourriturePreferee,
  };
  const g = appliquerGeste(f, cible, sauvage, NEIGE.flocons, action, t);
  if (!g) return plusDeChampignons(f);
  const givre = f.neige.givre.map((x, j) =>
    j === i ? { ...x, confiance: g.confiance, dernierGeste: action.geste } : x,
  );
  const ferme = { ...g.ferme, neige: { ...g.ferme.neige, givre } };
  const reaction = messageReaction(action.geste, g.resultat, nomGivreSauvage());
  const detail = { resultat: g.resultat, gain: g.gain };
  if (g.confiance < NEIGE.flocons) {
    return { ok: true, ferme, message: reaction, neige: detail, evenements: [] };
  }
  return suiteAdoption(adopterGivre(ferme, i, t), reaction, detail);
}

/**
 * Un geste qui remplit la jauge : le geste compte toujours (`ok`), l'adoption (ou l'attente) suit
 * la réaction dans le message.
 */
function suiteAdoption(
  a: ResultatAgirNeige,
  reaction: Message,
  detail: ResultatNeige,
): ResultatAgirNeige {
  return {
    ...a,
    ok: true,
    message: { ...reaction, suite: a.message },
    neige: { ...detail, ...a.neige },
  };
}

/* ============================================================================
 * Lecture pour la scène et l'interface
 * ========================================================================== */

/** Ce qu'attend un Givre (ou Poupi) : `pret` = jauge pleine, il vient au toucher. */
export type AttenteVue = AttenteNeige | 'pret' | null;

/** Un Givre sauvage, avec sa jauge. Son `id` est la graine de sa robe (`variationCochon`). */
export interface VueGivre extends GivreSauvage {
  /** Taille de la jauge (NEIGE.flocons). */
  flocons: number;
  pleine: boolean;
  /** Jauge pleine : il vient au toucher (`pret`) ou il attend ; `null` tant qu'elle n'est pas pleine. */
  attente: AttenteVue;
}

export interface VuePoupi {
  /** `cache` : mur de glace ; `grotteOuverte` : on peut l'apprivoiser ; `retrouve` : à la ferme. */
  etat: 'cache' | 'grotteOuverte' | 'retrouve';
  confiance: number;
  flocons: number;
  dernierGeste: GesteId | null;
  /** Givre encore à adopter avant que le mur fonde (0 une fois ouvert). */
  givreManquants: number;
  attente: 'fermePleine' | 'pret' | null;
}

export interface VueNeige {
  /** La porte de glace est ouverte (niveau ≥ NEIGE.niveauDeblocage). */
  ouvert: boolean;
  niveauDeblocage: number;
  /** Les Givre de l'île, dans l'ordre de leurs places (NEIGE.givreSurIle). */
  givre: VueGivre[];
  adoptions: {
    /** Adoptions possibles maintenant (TEXTES_NEIGE.libelles.adoptionsRestantes). */
    stock: number;
    max: number;
    /** ms : la prochaine adoption revient à cet instant ; `null` si le stock est plein. */
    prochaineLe: number | null;
  };
  givreAdoptes: number;
  poupi: VuePoupi;
}

/** Le Mont Givre à `maintenant` (recharge comprise), pour la scène de l'île et l'interface. */
export function etatNeige(ferme: Ferme, maintenant: number): VueNeige {
  const t = Number.isFinite(maintenant) ? Math.max(ferme.majLe, maintenant) : ferme.majLe;
  const neige = rechargerAdoptions(neigeDe(ferme), t);
  const attente = attenteGivre(ferme, neige);
  const { stockMax, rechargeMs } = NEIGE.adoptions;
  const p = neige.poupi;
  const etatPoupi: VuePoupi['etat'] = poupiParti({ ...ferme, neige })
    ? 'retrouve'
    : neige.givreAdoptes >= NEIGE.poupi.givreAvant
      ? 'grotteOuverte'
      : 'cache';
  const poupiPlein = etatPoupi === 'grotteOuverte' && p.confiance >= NEIGE.poupi.flocons;
  return {
    ouvert: neigeOuverte(ferme),
    niveauDeblocage: NEIGE.niveauDeblocage,
    givre: neige.givre.map((g) => {
      const pleine = g.confiance >= NEIGE.flocons;
      return { ...g, flocons: NEIGE.flocons, pleine, attente: pleine ? (attente ?? 'pret') : null };
    }),
    adoptions: {
      stock: neige.adoptions,
      max: stockMax,
      prochaineLe: neige.adoptions >= stockMax ? null : neige.adoptionsMajLe + rechargeMs,
    },
    givreAdoptes: neige.givreAdoptes,
    poupi: {
      etat: etatPoupi,
      confiance: p.confiance,
      flocons: NEIGE.poupi.flocons,
      dernierGeste: p.dernierGeste,
      givreManquants: Math.max(0, NEIGE.poupi.givreAvant - neige.givreAdoptes),
      attente: !poupiPlein
        ? null
        : ferme.cochons.length >= capaciteCabane(ferme)
          ? 'fermePleine'
          : 'pret',
    },
  };
}

/**
 * Le texte à afficher quand on touche ce Givre (avant le menu) : jauge pas pleine, l'indice de son
 * caractère (TEXTES_NEIGE.humeurs) ; jauge pleine, « prêt » ou la raison de l'attente. `null` si ce
 * Givre n'est pas (ou plus) sur l'île.
 */
export function messageGivre(ferme: Ferme, givreId: string, maintenant: number): Message | null {
  const t = Number.isFinite(maintenant) ? Math.max(ferme.majLe, maintenant) : ferme.majLe;
  const neige = rechargerAdoptions(neigeDe(ferme), t);
  const g = neige.givre.find((x) => x.id === givreId);
  if (!g) return null;
  if (g.confiance < NEIGE.flocons) return msg(`humeurs.${g.humeur}`);
  const attente = attenteGivre(ferme, neige);
  return attente ? messageAttente(attente, neige, t) : msg('adoption.pret');
}

/**
 * Le texte de la grotte de glace : fermée (« On entend grignoter du foin… » puis combien de Givre
 * il manque), ouverte (Poupi apparaît, puis l'indice du foin), ou vide (Poupi est à la ferme).
 */
export function messageGrotte(ferme: Ferme): Message {
  const neige = neigeDe(ferme);
  const f = { ...ferme, neige };
  if (poupiParti(f)) return msg('poupi.grotteVide');
  if (neige.givreAdoptes < NEIGE.poupi.givreAvant) return grotteFermee(f);
  return msg('poupi.apparait', {}, msg('poupi.indiceGlissade'));
}

/** Le texte de la porte de glace sur la ferme : verrouillée (niveau requis) ou « En route ». */
export function messagePorte(ferme: Ferme): Message {
  return neigeOuverte(ferme)
    ? msg('porte.depart')
    : msg('porte.verrouillee', { n: NEIGE.niveauDeblocage });
}

/* ============================================================================
 * Sauvegarde : relire `neige` (facultatif dans la v6)
 * ========================================================================== */

type Objet = Record<string, unknown>;
const estObjet = (x: unknown): x is Objet =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const estEntierEntre = (x: unknown, min: number, max: number): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;
const estGeste = (x: unknown): x is GesteId => x === 'parler' || x === 'offrir' || x === 'attendre';
const lireGeste = (x: unknown): GesteId | null => (estGeste(x) ? x : null);
const numeroGivre = (id: string) => {
  const m = /^givre-(\d+)$/.exec(id);
  return m ? Number(m[1]) : 0;
};

/**
 * Relit le Mont Givre d'une sauvegarde v6 (`migrerFerme`). Absent ou illisible : île neuve
 * (`neigeDepart`). Sinon chaque morceau lisible est gardé, le reste repris au départ : un Givre
 * abîmé, en double, ou déjà à la ferme (jamais à deux endroits) laisse sa place à un nouveau ; un
 * stock abîmé redevient plein ; Poupi abîmé redevient caché, et retrouvé s'il est à la ferme.
 */
export function lireNeige(
  x: unknown,
  ferme: Pick<Ferme, 'creeLe' | 'majLe' | 'cochons'>,
): EtatNeige {
  const depart = neigeDepart(ferme.creeLe, ferme.majLe, ferme.cochons);
  if (!estObjet(x)) return depart;
  const graine =
    typeof x.graine === 'number' && Number.isInteger(x.graine) ? x.graine : depart.graine;
  const aLaFerme = new Set(ferme.cochons.map((c) => c.id));
  const vus = new Set<string>();
  const lus = Array.isArray(x.givre) ? x.givre.slice(0, NEIGE.givreSurIle) : [];
  const givre = lus.map((g): GivreSauvage | null => {
    if (!estObjet(g) || typeof g.id !== 'string' || g.id.length === 0) return null;
    if (aLaFerme.has(g.id) || vus.has(g.id)) return null;
    if (typeof g.nom !== 'string' || g.nom.length === 0) return null;
    if (!HUMEURS_GIVRE.includes(g.humeur as HumeurGivreId)) return null;
    if (g.sexe !== 'male' && g.sexe !== 'femelle') return null;
    if (!estEntierEntre(g.confiance, 0, NEIGE.flocons)) return null;
    vus.add(g.id);
    return {
      id: g.id,
      nom: g.nom,
      humeur: g.humeur as HumeurGivreId,
      sexe: g.sexe,
      confiance: g.confiance,
      dernierGeste: lireGeste(g.dernierGeste),
    };
  });
  // Jamais un numéro déjà donné (sur l'île ou à la ferme).
  const dejaDonnes = [...vus, ...aLaFerme].map(numeroGivre);
  const prochainLu = estEntierEntre(x.prochainGivre, 1, Number.MAX_SAFE_INTEGER)
    ? x.prochainGivre
    : 1;
  const prochainGivre = Math.max(prochainLu, ...dejaDonnes.map((n) => n + 1));
  const stockOk = estEntierEntre(x.adoptions, 0, NEIGE.adoptions.stockMax);
  const majOk = typeof x.adoptionsMajLe === 'number' && Number.isFinite(x.adoptionsMajLe);
  const poupiA = estObjet(x.poupi) ? x.poupi : null;
  const poupiLu =
    poupiA &&
    typeof poupiA.retrouve === 'boolean' &&
    estEntierEntre(poupiA.confiance, 0, NEIGE.poupi.flocons)
      ? {
          retrouve: poupiA.retrouve,
          confiance: poupiA.confiance,
          dernierGeste: lireGeste(poupiA.dernierGeste),
        }
      : depart.poupi;
  const poupi: PoupiNeige = aLaFerme.has(CIBLE_POUPI) ? { ...poupiLu, retrouve: true } : poupiLu;
  return completerIle(
    {
      graine,
      prochainGivre,
      givre,
      adoptions: stockOk && majOk ? (x.adoptions as number) : NEIGE.adoptions.stockMax,
      adoptionsMajLe: stockOk && majOk ? (x.adoptionsMajLe as number) : ferme.majLe,
      givreAdoptes: estEntierEntre(x.givreAdoptes, 0, Number.MAX_SAFE_INTEGER) ? x.givreAdoptes : 0,
      poupi,
    },
    ferme.cochons,
  );
}
