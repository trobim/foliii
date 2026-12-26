import {
  CARTES_POSTALES,
  CHAMPIGNONS,
  DUO_DEPART,
  GARDE_MANGER,
  HEROS,
  NOURRITURES,
  PEROU,
  POTS_OFFERTS,
  SOINS,
  type NidId,
} from '@foliii/content';
import {
  HEURE,
  MAX,
  MINUTE,
  SECONDE,
  borne,
  modifierCochon,
  satisfaction,
  trouverCochon,
} from './etat';
import { acheter } from './achats';
import {
  cueillir,
  donnerRecolte,
  planter,
  planterArbre,
  planterPot,
  recolter,
  recolterPot,
} from './cultures';
import { cueillirSerre, tenirSerre } from './serre';
import {
  acheterGranules,
  ajouterStock,
  conseilStockVide,
  estSorteStock,
  lireStock,
  stockDe,
} from './gardeManger';
import { jouerCacheCache } from './cacheCache';
import { satisfaireEnvie } from './envies';
import { evenementsEntre } from './evenements';
import {
  avancerMarche,
  champsJ3,
  estHeros,
  evenementsProgression,
  garder,
  servirVillageois,
} from './marche';
import { installerAuNid, messageNid, naitre } from './naissances';
import { agirNeige, neigeDe, neigeDepart, rechargerAdoptions, type ActionNeige } from './neige';
import { agirMonde, rechargerMondes, type ActionMonde } from './mondes';
import { aLeNid, auNid as nidDuCochon, avecNid, nidDe, nidsDe } from './nids';
import { nettoyerNom, validerNom } from './noms';
import { deplacerObjet, dispositionDepart } from './placement';
import { deplacerAventure } from './aventures';
import { poserModule, retirerModule } from './maison';
import { rangerObjet, sortirDeReserve, vendreObjet } from './reserve';
import { evolutionsTerrain, figerMaison } from './maisonCases';
import { finirCourse } from './course';
import { recevoirCadeauxJour } from './cadeauJour';
import { recevoirLettres } from './lettres';
import { donnerCadeauxNiveau } from './niveaux';
import { avancerQuete, recompenserQuete } from './quetes';
import { recompenserQueteDuJour, renouvelerQuetesDuJour } from './quetesDuJour';
import { agirTuto, estActionTuto, suivreTuto, tutoDepart, type ActionTuto } from './tuto';
import type { Action, Cochon, Ferme, Message, Reaction, Resultat } from './types';

export type { Action, Cochon, Ferme, Reaction, Resultat } from './types';
export { satisfaction } from './etat';
export { remplirTexte } from './textes';

/** = clés de VISAGES. */
export type Humeur = 'content' | 'bof' | 'triste';

export type ConseilCactus = {
  cle: 'faim' | 'soif' | 'sale' | 'triste' | 'toutVaBien';
  cochonId?: string;
};

/** Perte due au temps : jamais sous le plancher, sans remonter une valeur déjà plus basse. */
const perdre = (avant: number, perte: number) =>
  borne(Math.max(Math.min(avant, SOINS.plancher), avant - perte));

export function creerFerme(maintenant: number): Ferme {
  return {
    version: 6,
    creeLe: maintenant,
    majLe: maintenant,
    proprete: MAX,
    champignons: CHAMPIGNONS.stockDepart,
    champignonsMajLe: maintenant,
    visites: 1,
    cochons: DUO_DEPART.map((id) => {
      const heros = HEROS.find((h) => h.id === id);
      if (!heros) throw new Error(`Héros introuvable : ${id}`);
      return {
        id: heros.id,
        nom: heros.nom,
        satiete: SOINS.depart,
        hydratation: SOINS.depart,
        bonheur: SOINS.depart,
        dernierCalinLe: 0,
        type: id,
        sexe: heros.sexe,
        neLe: maintenant,
      };
    }),
    carnet: { types: Object.fromEntries(DUO_DEPART.map((id) => [id, 1])), recettes: [] },
    nid: { etat: 'vide' },
    nidsEnPlus: {},
    prochainId: 1,
    voyages: [],
    ...champsJ3(maintenant, maintenant),
    disposition: dispositionDepart(),
    extensions: {},
    potager: [],
    verger: [],
    // Garde-manger : le stock de départ et les pots offerts (vides).
    stock: lireStock(GARDE_MANGER.depart),
    pots: Object.fromEntries(POTS_OFFERTS.map((p) => [p, null])),
    neige: neigeDepart(maintenant, maintenant),
    // Tutoriel : une ferme neuve démarre les premiers pas (Bienvenue).
    tuto: tutoDepart(),
  };
}

/** Recharge des champignons sur le temps réel écoulé (non plafonné). */
function rechargerChampignons(ferme: Ferme, maintenant: number) {
  if (ferme.champignons >= CHAMPIGNONS.stockMax) {
    return {
      champignons: ferme.champignons,
      champignonsMajLe: maintenant,
    };
  }
  // Une base dans le futur (horloge corrigée, sauvegarde abîmée) est ramenée à maintenant.
  const base = Math.min(ferme.champignonsMajLe, maintenant);
  const periode = CHAMPIGNONS.rechargeHeures * HEURE;
  const gagnes = Math.floor((maintenant - base) / periode);
  const champignons = Math.min(CHAMPIGNONS.stockMax, ferme.champignons + gagnes);
  const champignonsMajLe =
    champignons >= CHAMPIGNONS.stockMax ? maintenant : base + gagnes * periode;
  return { champignons, champignonsMajLe };
}

/** Les soins baissent pendant `heures` ; la ferme est datée de `jusqua`. */
function degrader(ferme: Ferme, heures: number, jusqua: number): Ferme {
  const cabaneSale = ferme.proprete < SOINS.seuilBesoin;
  return {
    ...ferme,
    majLe: Math.max(ferme.majLe, jusqua),
    proprete: perdre(ferme.proprete, heures * SOINS.propreteParHeure),
    cochons: ferme.cochons.map((c) => {
      const besoin =
        cabaneSale || c.satiete < SOINS.seuilBesoin || c.hydratation < SOINS.seuilBesoin;
      const parHeure = besoin ? SOINS.bonheurParHeureSiBesoin : SOINS.bonheurParHeure;
      return {
        ...c,
        satiete: perdre(c.satiete, heures * SOINS.satieteParHeure),
        hydratation: perdre(c.hydratation, heures * SOINS.hydratationParHeure),
        bonheur: perdre(c.bonheur, heures * parHeure),
      };
    }),
  };
}

/**
 * Fait avancer la ferme de sa dernière mise à jour jusqu'à `maintenant`.
 * Le temps de soin est plafonné (SOINS.plafondHeures) ; la recharge des champignons, la sieste au
 * nid et la croissance des bébés suivent le temps réel.
 * Nid préparé (chaque nid, voir `nidsDe`) : le duo s'installe au départ s'il le peut, sinon à
 * `maintenant` s'il le peut (pas de simulation minute par minute). Un nid préparé donne au plus
 * une portée, puis il redevient plat ; les portées de plusieurs nids naissent dans l'ordre de leur
 * `finPrevue`. J2+ : cartes postales du Pérou (`recevoirCartes`). J3 : mangeoire et abreuvoir,
 * XP des naissances, villageois et envies (`avancerMarche`). Pour savoir quoi annoncer :
 * `evenementsEntre(avant, apres)`.
 */
export function avancerFerme(ferme: Ferme, maintenant: number): Ferme {
  // Une heure invalide ne doit jamais abîmer la sauvegarde.
  if (!Number.isFinite(maintenant)) return ferme;
  const t = Math.max(ferme.majLe, maintenant);
  let f = installerAuNid(ferme, ferme.majLe);
  let budget = SOINS.plafondHeures;
  for (;;) {
    // La prochaine naissance d'ici `t` (la plus tôt ; à égalité, l'ordre de NIDS).
    let prochain: { id: NidId; fin: number } | null = null;
    for (const { id, nid } of nidsDe(f)) {
      if (nid.etat !== 'occupe' || nid.finPrevue > t) continue;
      if (!prochain || nid.finPrevue < prochain.fin) prochain = { id, fin: nid.finPrevue };
    }
    if (!prochain) break;
    // Les soins baissent jusqu'à la naissance, puis les bébés suivent le même temps.
    const fin = Math.max(f.majLe, prochain.fin);
    const heures = Math.min((fin - f.majLe) / HEURE, budget);
    budget -= heures;
    f = naitre(degrader(f, heures, fin), prochain.id);
  }
  f = degrader(f, Math.min((t - f.majLe) / HEURE, budget), t);
  f = installerAuNid(f, t);
  // Les cartes du Pérou d'abord (champignons offerts), puis le marché, qui compare à l'état
  // d'avant le passage du temps (naissances → XP, villageois, envies).
  // J7 : les adoptions du Mont Givre se rechargent comme les champignons (jusqu'à `t`).
  const neige = rechargerAdoptions(neigeDe(ferme), t);
  // Le nouveau jour d'abord : une naissance de ce matin compte pour les quêtes d'aujourd'hui.
  const g = avancerMarche(
    ferme,
    renouvelerQuetesDuJour(
      recevoirCartes(
        { ...f, ...rechargerChampignons(ferme, maintenant), neige, ...rechargerMondes(ferme, t) },
        t,
      ),
      t,
    ),
  );
  return progression(g, t);
}

/**
 * Après le temps ou une action : la serre posée ou retirée (`tenirSerre`), les cadeaux des niveaux atteints (`donnerCadeauxNiveau`), puis
 * les quêtes du jour du jour de `t` (`renouvelerQuetesDuJour`).
 */
function progression(ferme: Ferme, t: number): Ferme {
  return renouvelerQuetesDuJour(donnerCadeauxNiveau(tenirSerre(ferme, t)), t);
}

/** Heure d'arrivée de la carte postale d'un voyage (ms). */
export const arriveeCarte = (parti: number) => parti + PEROU.carteApresMinutes * MINUTE;

/**
 * J2+ : les cartes postales arrivées du Pérou d'ici `t` (temps réel, même hors jeu), chacune avec
 * son champignon offert. Le cadeau peut dépasser le stock maximal : c'est un cadeau.
 */
function recevoirCartes(ferme: Ferme, t: number): Ferme {
  let recues = 0;
  const voyages = ferme.voyages.map((v) => {
    if (v.recueLe !== undefined || arriveeCarte(v.parti) > t) return v;
    recues++;
    return { ...v, recueLe: arriveeCarte(v.parti) };
  });
  if (recues === 0) return ferme;
  return {
    ...ferme,
    voyages,
    champignons: ferme.champignons + recues * PEROU.champignonsParCarte,
  };
}

/**
 * Nouvelle visite du joueur : avance le temps puis compte la visite. Maison en modules : un
 * ancien joueur qui avait agrandi sa cabane reçoit ses modules offerts (`maison` figée ; Piquou
 * l'annonce, événement `maisonOfferte`).
 */
export function nouvelleVisite(ferme: Ferme, maintenant: number): Ferme {
  const f = avancerFerme(ferme, maintenant);
  const g = !f.maison && evolutionsTerrain(f) > 0 ? figerMaison(f) : f;
  return { ...g, visites: g.visites + 1 };
}

/** Messages des vacances au Pérou et du nom des héros (TEXTES.reproduction). */
const MESSAGES_PEROU_NOM = {
  perou: { groupe: 'reproduction', cle: 'perou' },
  refusPerouHeros: { groupe: 'reproduction', cle: 'refusPerouHeros' },
  refusPerouNid: { groupe: 'reproduction', cle: 'refusPerouNid' },
  nomHeros: { groupe: 'reproduction', cle: 'nomHeros' },
} as const satisfies Record<string, Omit<Message, 'valeurs'>>;

const message = (m: Omit<Message, 'valeurs'>, nom?: string): Message =>
  ({ ...m, valeurs: nom === undefined ? {} : { nom } }) as Message;

/**
 * Applique une action du joueur. Avance d'abord le temps ; un refus est toujours gentil.
 * Après l'action, si le nid est préparé et qu'un duo peut venir, il s'installe : les
 * `evenements` du résultat contiennent alors aussi l'`installation`.
 */
export function agir(ferme: Ferme, action: Action, maintenant: number): Resultat {
  if (!Number.isFinite(maintenant)) throw new Error(`Heure invalide : ${maintenant}`);
  const f = avancerFerme(ferme, maintenant);
  const evenements = evenementsEntre(ferme, f);
  let r: Resultat;
  if (estActionTuto(action)) {
    r = resultatJ3(agirTuto(f, action), evenements);
  } else if (estActionNeige(action)) {
    r = resultatNeige(agirNeige(f, action), evenements);
  } else if (estActionMonde(action)) {
    const m = agirMonde(f, action);
    r = {
      ...resultatJ3(m, [...evenements, ...m.evenements], m.cochonId),
      ...(m.detail ? { monde: m.detail } : {}),
    };
  } else if (estActionMarche(action)) {
    r = agirMarche(f, action, maintenant, evenements);
  } else if (estActionCulture(action)) {
    r = agirCulture(f, action, evenements);
  } else {
    const refus = refusNourriture(f, action, evenements);
    const envie = refus ? null : nourrirEnvie(f, action, maintenant, evenements);
    r = refus ?? envie ?? appliquer(f, action, maintenant, evenements);
    // J3 : un repas compte pour la quête « nourrir » (l'envie la compte déjà).
    if (!envie && r.ok && action.type === 'nourrir') {
      r = { ...r, ferme: avancerQuete(r.ferme, 'nourrir') };
    }
    // Quêtes du jour : câlin, ménage, nid préparé avec le mini-défi réussi.
    const objectif = !r.ok
      ? null
      : action.type === 'calin'
        ? 'calin'
        : action.type === 'nettoyer'
          ? 'nettoyer'
          : action.type === 'preparerNid' && action.miniDefiReussi
            ? 'preparerNid'
            : null;
    if (objectif) r = { ...r, ferme: avancerQuete(r.ferme, objectif) };
  }
  // Tutoriel : l'action du jeu qui termine l'étape en cours la fait avancer.
  let apres = suivreTuto(r.ferme, action, r.ok);
  // Une envie ne survit pas à son cochon d'Inde (parti au Pérou).
  if (apres.envie && !apres.cochons.some((c) => c.id === apres.envie!.cochonId)) {
    apres = { ...apres, envie: null };
  }
  apres = progression(apres, apres.majLe);
  const progres = evenementsProgression(f, apres);
  const g = installerAuNid(apres, apres.majLe);
  const suite = g === apres ? [] : evenementsEntre(apres, g);
  return { ...r, ferme: g, evenements: [...r.evenements, ...progres, ...suite] };
}

type ActionMarche = Extract<
  Action,
  {
    type:
      | 'servirVillageois'
      | 'acheter'
      | 'garder'
      | 'recompenseQuete'
      | 'recompenseQueteDuJour'
      | 'deplacerObjet'
      | 'deplacerAventure'
      | 'poserModule'
      | 'retirerModule'
      | 'vendreObjet'
      | 'rangerObjet'
      | 'sortirDeReserve'
      | 'finirCourse'
      | 'cacheCache'
      | 'cadeauJour'
      | 'cadeauxLettres';
  }
>;
type ActionCulture = Extract<
  Action,
  {
    type:
      | 'planter'
      | 'recolter'
      | 'planterPot'
      | 'recolterPot'
      | 'cueillirSerre'
      | 'planterArbre'
      | 'cueillir'
      | 'donnerRecolte'
      | 'acheterGranules';
  }
>;
const estActionCulture = (a: Action): a is ActionCulture =>
  a.type === 'planter' ||
  a.type === 'recolter' ||
  a.type === 'cueillirSerre' ||
  a.type === 'planterPot' ||
  a.type === 'recolterPot' ||
  a.type === 'planterArbre' ||
  a.type === 'cueillir' ||
  a.type === 'donnerRecolte' ||
  a.type === 'acheterGranules';
type ActionSoin = Exclude<
  Action,
  ActionMarche | ActionCulture | ActionNeige | ActionMonde | ActionTuto
>;
const estActionMonde = (a: Action): a is ActionMonde =>
  a.type === 'momentMonde' ||
  a.type === 'champignonMonde' ||
  a.type === 'adopterMonde' ||
  a.type === 'herosMonde';
const estActionNeige = (a: Action): a is ActionNeige =>
  a.type === 'gesteNeige' ||
  a.type === 'adopterNeige' ||
  a.type === 'momentNeige' ||
  a.type === 'glissadePoupi';

/** Résultat d'une action de la Neige (J7) : comme J3, avec le détail `neige` et la page du carnet. */
const resultatNeige = (
  r: ReturnType<typeof agirNeige>,
  evenements: Resultat['evenements'],
): Resultat => ({
  ...resultatJ3(r, [...evenements, ...r.evenements], r.cochonId),
  ...(r.neige ? { neige: r.neige } : {}),
});
const estActionMarche = (a: Action): a is ActionMarche =>
  a.type === 'servirVillageois' ||
  a.type === 'acheter' ||
  a.type === 'garder' ||
  a.type === 'recompenseQuete' ||
  a.type === 'recompenseQueteDuJour' ||
  a.type === 'deplacerObjet' ||
  a.type === 'deplacerAventure' ||
  a.type === 'poserModule' ||
  a.type === 'retirerModule' ||
  a.type === 'vendreObjet' ||
  a.type === 'rangerObjet' ||
  a.type === 'sortirDeReserve' ||
  a.type === 'finirCourse' ||
  a.type === 'cacheCache' ||
  a.type === 'cadeauJour' ||
  a.type === 'cadeauxLettres';

/** Résultat d'une action J3 : `reaction` n'est qu'un repli, le vrai texte est dans `message`. */
const resultatJ3 = (
  r: { ok: boolean; ferme: Ferme; message: Message },
  evenements: Resultat['evenements'],
  cochonId?: string,
): Resultat => ({
  ferme: r.ferme,
  ok: r.ok,
  reaction: r.ok ? 'calin' : 'calinTropTot',
  message: r.message,
  evenements,
  ...(cochonId === undefined ? {} : { cochonId }),
});

/**
 * Garde-manger (19 décembre 2026) : une nourriture retirée du menu (`retireeDuMenu`) ne se donne
 * plus ; une nourriture comptée (`comptee`, les granulés) à 0 non plus, avec le conseil qui dit où
 * en trouver. Rien ne change. `null` : la nourriture peut se donner.
 */
function refusNourriture(
  f: Ferme,
  action: ActionSoin,
  evenements: Resultat['evenements'],
): Resultat | null {
  if (action.type !== 'nourrir') return null;
  const n = NOURRITURES.find((x) => x.id === action.nourriture);
  if (!n) return null;
  trouverCochon(f, action.cochonId);
  if (n.retireeDuMenu) {
    return resultatJ3(
      { ok: false, ferme: f, message: { groupe: 'cultures', cle: 'rienIci', valeurs: {} } },
      evenements,
      action.cochonId,
    );
  }
  if (n.comptee && estSorteStock(n.id) && stockDe(f, n.id) <= 0) {
    return resultatJ3(
      { ok: false, ferme: f, message: conseilStockVide(n.id) },
      evenements,
      action.cochonId,
    );
  }
  return null;
}

/** La nourriture de l'envie en cours (voir `satisfaireEnvie`) ; `null` sinon. */
function nourrirEnvie(
  f: Ferme,
  action: ActionSoin,
  maintenant: number,
  evenements: Resultat['evenements'],
): Resultat | null {
  if (action.type !== 'nourrir') return null;
  const envie = satisfaireEnvie(f, action.cochonId, action.nourriture, maintenant);
  return envie ? resultatJ3({ ok: true, ...envie }, evenements, action.cochonId) : null;
}

/** Actions J3 : marché, achats, quêtes, garder ; v6 : déplacer un objet ; fin d'un cache-cache. `f` est déjà avancée jusqu'à `maintenant`. */
function agirMarche(
  f: Ferme,
  action: ActionMarche,
  maintenant: number,
  evenements: Resultat['evenements'],
): Resultat {
  const resultat = (r: { ok: boolean; ferme: Ferme; message: Message }, cochonId?: string) =>
    resultatJ3(r, evenements, cochonId);
  switch (action.type) {
    case 'servirVillageois':
      return resultat(
        servirVillageois(f, action.villageoisId, action.cochonId, maintenant),
        action.cochonId,
      );
    case 'acheter':
      return resultat(acheter(f, action.achat, action.cote));
    case 'garder':
      return resultat(garder(f, action.cochonId, action.garde), action.cochonId);
    case 'recompenseQuete':
      return resultat(recompenserQuete(f));
    case 'recompenseQueteDuJour':
      return resultat(recompenserQueteDuJour(f, action.quete));
    case 'deplacerObjet':
      return resultat(deplacerObjet(f, action.objet, action.vers, action.rotation));
    case 'poserModule':
      return resultat(
        poserModule(f, { sorte: action.sorte, i: action.i, j: action.j, etage: action.etage }),
      );
    case 'retirerModule':
      return resultat(retirerModule(f, action.id));
    case 'vendreObjet':
      return resultat(vendreObjet(f, action.objet));
    case 'rangerObjet':
      return resultat(rangerObjet(f, action.objet));
    case 'sortirDeReserve':
      return resultat(sortirDeReserve(f, action.objet, action.vers, action.rotation));
    case 'finirCourse':
      return resultat({ ok: true, ...finirCourse(f, action.place, maintenant) });
    case 'deplacerAventure':
      return resultat(deplacerAventure(f, { place: action.place, course: action.course }));
    case 'cacheCache':
      return resultat(jouerCacheCache(f, action.trouvee, maintenant));
    case 'cadeauJour':
      return resultat(recevoirCadeauxJour(f, action.numero));
    case 'cadeauxLettres':
      return resultat(recevoirLettres(f, action.cadeaux));
  }
}

/**
 * Potager et verger (cultures.ts). `f` est déjà avancée : l'heure des cultures est `f.majLe`
 * (jamais en arrière, même si l'horloge du joueur recule).
 */
function agirCulture(
  f: Ferme,
  action: ActionCulture,
  evenements: Resultat['evenements'],
): Resultat {
  const t = f.majLe;
  switch (action.type) {
    case 'planter':
      return resultatJ3(planter(f, action.parcelle, action.legume, t), evenements);
    case 'recolter':
      return resultatJ3(recolter(f, action.parcelle, t), evenements);
    case 'planterPot':
      return resultatJ3(planterPot(f, action.pot, action.legume, t), evenements);
    case 'recolterPot':
      return resultatJ3(recolterPot(f, action.pot, t), evenements);
    case 'cueillirSerre':
      return resultatJ3(cueillirSerre(f, t), evenements);
    case 'acheterGranules':
      return resultatJ3(acheterGranules(f), evenements);
    case 'planterArbre':
      return resultatJ3(planterArbre(f, action.emplacement, action.arbre, t), evenements);
    case 'cueillir':
      return resultatJ3(cueillir(f, action.emplacement, t), evenements);
    case 'donnerRecolte':
      return resultatJ3(
        donnerRecolte(f, action.cochonId, action.recolte, t),
        evenements,
        action.cochonId,
      );
  }
}

function appliquer(
  f: Ferme,
  action: ActionSoin,
  maintenant: number,
  evenements: Resultat['evenements'],
): Resultat {
  const soin = (ok: boolean, reaction: Reaction, g: Ferme, c?: Cochon): Resultat => ({
    ferme: g,
    ok,
    reaction,
    message: message({ groupe: 'reactions', cle: reaction }, c?.nom),
    evenements,
    ...(c ? { cochonId: c.id } : {}),
  });

  if (action.type === 'nettoyer') {
    if (f.proprete >= SOINS.seuilPropre) return soin(false, 'dejaPropre', f);
    return soin(true, 'nettoye', {
      ...f,
      proprete: MAX,
      cochons: f.cochons.map((c) => ({
        ...c,
        bonheur: borne(c.bonheur + SOINS.nettoyage.bonheur),
      })),
    });
  }

  /** Actions du nid : `reaction` n'est qu'un repli, le vrai texte est dans `message`. */
  const auNid = (ok: boolean, m: Message, g: Ferme = f): Resultat => ({
    ferme: g,
    ok,
    reaction: ok ? 'calin' : 'calinTropTot',
    message: m,
    evenements,
  });
  if (action.type === 'preparerNid' || action.type === 'defaireNid') {
    // Sans `nid` (ancien jeu) : le 1er nid. Un nid pas encore dans la ferme : refus, rien ne change.
    const quel = action.nid ?? 'nid';
    if (!aLeNid(f, quel)) return auNid(false, messageNid(f, maintenant, quel));
    const nid = nidDe(f, quel);
    if (action.type === 'defaireNid') {
      if (nid.etat !== 'prepare') return auNid(false, messageNid(f, maintenant, quel));
      return auNid(
        true,
        { groupe: 'reproduction', cle: 'nidDefait', valeurs: {} },
        avecNid(f, quel, { etat: 'vide' }),
      );
    }
    // Règle de Fabio (12/12) : un mini-défi raté ne fait rien, on rejoue jusqu'à réussir.
    if (action.miniDefiReussi !== true) {
      return auNid(false, { groupe: 'reproduction', cle: 'nidPasReussi', valeurs: {} });
    }
    if (nid.etat !== 'vide') return auNid(false, messageNid(f, maintenant, quel));
    return auNid(
      true,
      { groupe: 'reproduction', cle: 'nidDore', valeurs: {} },
      avecNid(f, quel, {
        etat: 'prepare',
        bonusMiniDefi: true,
        graine: Math.trunc(action.graine) | 0,
      }),
    );
  }

  const { cochonId } = action;
  const c = trouverCochon(f, cochonId);
  const refus = (reaction: Reaction) => soin(false, reaction, f, c);
  const reussite = (reaction: Reaction, g: Ferme) => soin(true, reaction, g, c);
  /** Actions J2 : `reaction` n'est qu'un repli, le vrai texte est dans `message`. */
  const j2 = (ok: boolean, m: Message, g: Ferme = f): Resultat => ({
    ferme: g,
    ok,
    reaction: ok ? 'calin' : 'calinTropTot',
    message: m,
    evenements,
    cochonId,
  });

  switch (action.type) {
    case 'nourrir': {
      const n = NOURRITURES.find((x) => x.id === action.nourriture);
      if (!n) throw new Error(`Nourriture inconnue : ${action.nourriture}`);
      if (n.rare && f.champignons <= 0) return refus('plusDeChampignons');
      if (c.satiete >= SOINS.seuilRassasie) return refus('plusFaim');
      let g = modifierCochon(f, cochonId, (x) => ({
        ...x,
        satiete: borne(x.satiete + n.rassasie),
        bonheur: borne(x.bonheur + n.bonheur),
      }));
      // Garde-manger : une nourriture comptée (granulés) en retire une.
      if (n.comptee && estSorteStock(n.id)) g = { ...g, stock: ajouterStock(g.stock, n.id, -1) };
      if (n.rare) {
        g = {
          ...g,
          champignons: f.champignons - 1,
          // Stock plein : la recharge part de maintenant.
          champignonsMajLe:
            f.champignons >= CHAMPIGNONS.stockMax
              ? Math.max(f.champignonsMajLe, maintenant)
              : f.champignonsMajLe,
        };
      }
      const reaction: Reaction = n.rare
        ? 'mangeChampignon'
        : n.id === 'foin'
          ? 'mangeFoin'
          : 'mange';
      return reussite(reaction, g);
    }
    case 'eau': {
      if (c.hydratation >= SOINS.seuilRassasie) return refus('plusSoif');
      return reussite(
        'boit',
        modifierCochon(f, cochonId, (x) => ({
          ...x,
          hydratation: borne(x.hydratation + SOINS.eau.hydratation),
          bonheur: borne(x.bonheur + SOINS.eau.bonheur),
        })),
      );
    }
    case 'calin': {
      const dejaCaline = c.dernierCalinLe !== 0;
      const depuis = maintenant - c.dernierCalinLe;
      // depuis < 0 : l'horloge a reculé, on ne bloque pas le câlin.
      if (dejaCaline && depuis >= 0 && depuis < SOINS.calin.attenteSecondes * SECONDE) {
        return refus('calinTropTot');
      }
      return reussite(
        'calin',
        modifierCochon(f, cochonId, (x) => ({
          ...x,
          bonheur: borne(x.bonheur + SOINS.calin.bonheur),
          dernierCalinLe: maintenant,
        })),
      );
    }
    case 'nommer': {
      // Héros et cochons d'Inde reçus gardent leur nom ; un Givre adopté (J7) se renomme.
      if (estHeros(c)) {
        return j2(false, message(MESSAGES_PEROU_NOM.nomHeros, c.nom));
      }
      const verdict = validerNom(action.nom);
      if (verdict !== 'ok') return j2(false, message({ groupe: 'reproduction', cle: verdict }));
      const nom = nettoyerNom(action.nom);
      return j2(
        true,
        message({ groupe: 'reproduction', cle: 'nomDonne' }, nom),
        modifierCochon(f, cochonId, (x) => ({ ...x, nom, nomDonne: true })),
      );
    }
    case 'perou': {
      // Jamais Popcorn ni Chocolat (ni un cochon d'Inde reçu), jamais un parent au nid.
      // Un Givre adopté (J7) peut partir.
      if (estHeros(c)) {
        return j2(false, message(MESSAGES_PEROU_NOM.refusPerouHeros, c.nom));
      }
      if (nidDuCochon(f, cochonId) !== null) {
        return j2(false, message(MESSAGES_PEROU_NOM.refusPerouNid, c.nom));
      }
      // Les cartes arrivent dans l'ordre de la collection : 8 voyages = toutes les cartes.
      const carte = CARTES_POSTALES[f.voyages.length % CARTES_POSTALES.length]!.id;
      return j2(true, message(MESSAGES_PEROU_NOM.perou, c.nom), {
        ...f,
        cochons: f.cochons.filter((x) => x.id !== cochonId),
        voyages: [...f.voyages, { cochonId, nom: c.nom, type: c.type, parti: f.majLe, carte }],
      });
    }
  }
}

export function humeur(cochon: Cochon, ferme: Ferme): Humeur {
  const s = satisfaction(cochon, ferme);
  if (s >= SOINS.humeur.content) return 'content';
  if (s >= SOINS.humeur.bof) return 'bof';
  return 'triste';
}

export function salutation(ferme: Ferme): 'bienvenue' | 'retour' {
  return ferme.visites <= 1 ? 'bienvenue' : 'retour';
}

/** Le cochon d'Inde le plus en manque pour ce besoin, s'il est sous le seuil « content ». */
function plusEnManque(ferme: Ferme, besoin: 'satiete' | 'hydratation' | 'bonheur') {
  let pire: Cochon | undefined;
  for (const c of ferme.cochons) {
    if (c[besoin] < SOINS.humeur.content && (!pire || c[besoin] < pire[besoin])) pire = c;
  }
  return pire;
}

/** Conseil du cactus. Priorité : soif, faim, cabane sale, câlin, sinon tout va bien. */
export function conseilDuCactus(ferme: Ferme): ConseilCactus {
  const soif = plusEnManque(ferme, 'hydratation');
  if (soif) return { cle: 'soif', cochonId: soif.id };
  const faim = plusEnManque(ferme, 'satiete');
  if (faim) return { cle: 'faim', cochonId: faim.id };
  if (ferme.proprete < SOINS.seuilSale) return { cle: 'sale' };
  const triste = plusEnManque(ferme, 'bonheur');
  if (triste) return { cle: 'triste', cochonId: triste.id };
  return { cle: 'toutVaBien' };
}
