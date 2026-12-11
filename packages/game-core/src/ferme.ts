import {
  CHAMPIGNONS,
  HEROS,
  NOURRITURES,
  SOINS,
  type NourritureId,
  type TEXTES,
} from '@foliii/content';

export interface Cochon {
  id: string;
  nom: string;
  /** 0 à 100. */
  satiete: number;
  hydratation: number;
  bonheur: number;
  /** Heure du dernier câlin en ms, 0 = jamais. */
  dernierCalinLe: number;
}

export interface Ferme {
  version: 1;
  /** ms */
  creeLe: number;
  majLe: number;
  /** 0 à 100, commune à la cabane. */
  proprete: number;
  /** Stock actuel de champignons exotiques. */
  champignons: number;
  /** ms, base de la recharge des champignons. */
  champignonsMajLe: number;
  /** 1 à la création. */
  visites: number;
  cochons: Cochon[];
}

export type Action =
  | { type: 'nourrir'; cochonId: string; nourriture: NourritureId }
  | { type: 'eau'; cochonId: string }
  | { type: 'calin'; cochonId: string }
  | { type: 'nettoyer' };

export type Reaction = keyof typeof TEXTES.reactions;

export interface Resultat {
  ferme: Ferme;
  ok: boolean;
  reaction: Reaction;
  cochonId?: string;
}

/** = clés de VISAGES. */
export type Humeur = 'content' | 'bof' | 'triste';

export type ConseilCactus = {
  cle: 'faim' | 'soif' | 'sale' | 'triste' | 'toutVaBien';
  cochonId?: string;
};

const HEURE = 3_600_000;
const SECONDE = 1000;
const MAX = 100;
const HEROS_DEPART = ['mimou', 'poupi'] as const;

const borne = (v: number) => Math.min(MAX, Math.max(0, v));

/** Perte due au temps : jamais sous le plancher, sans remonter une valeur déjà plus basse. */
const perdre = (avant: number, perte: number) =>
  borne(Math.max(Math.min(avant, SOINS.plancher), avant - perte));

export function creerFerme(maintenant: number): Ferme {
  return {
    version: 1,
    creeLe: maintenant,
    majLe: maintenant,
    proprete: MAX,
    champignons: CHAMPIGNONS.stockDepart,
    champignonsMajLe: maintenant,
    visites: 1,
    cochons: HEROS_DEPART.map((id) => {
      const heros = HEROS.find((h) => h.id === id);
      if (!heros) throw new Error(`Héros introuvable : ${id}`);
      return {
        id: heros.id,
        nom: heros.nom,
        satiete: SOINS.depart,
        hydratation: SOINS.depart,
        bonheur: SOINS.depart,
        dernierCalinLe: 0,
      };
    }),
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

/**
 * Fait avancer la ferme de sa dernière mise à jour jusqu'à `maintenant`.
 * Le temps de soin est plafonné (SOINS.plafondHeures) ; la recharge des champignons ne l'est pas.
 */
export function avancerFerme(ferme: Ferme, maintenant: number): Ferme {
  // Une heure invalide ne doit jamais abîmer la sauvegarde.
  if (!Number.isFinite(maintenant)) return ferme;
  const heures = Math.min(Math.max(0, maintenant - ferme.majLe) / HEURE, SOINS.plafondHeures);
  const cabaneSale = ferme.proprete < SOINS.seuilBesoin;
  return {
    ...ferme,
    ...rechargerChampignons(ferme, maintenant),
    majLe: Math.max(ferme.majLe, maintenant),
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

/** Nouvelle visite du joueur : avance le temps puis compte la visite. */
export function nouvelleVisite(ferme: Ferme, maintenant: number): Ferme {
  const f = avancerFerme(ferme, maintenant);
  return { ...f, visites: f.visites + 1 };
}

function trouverCochon(ferme: Ferme, cochonId: string): Cochon {
  const c = ferme.cochons.find((x) => x.id === cochonId);
  if (!c) throw new Error(`Cochon d'Inde inconnu : ${cochonId}`);
  return c;
}

function modifierCochon(ferme: Ferme, cochonId: string, change: (c: Cochon) => Cochon): Ferme {
  return { ...ferme, cochons: ferme.cochons.map((c) => (c.id === cochonId ? change(c) : c)) };
}

/** Applique une action du joueur. Avance d'abord le temps ; un refus est toujours gentil. */
export function agir(ferme: Ferme, action: Action, maintenant: number): Resultat {
  if (!Number.isFinite(maintenant)) throw new Error(`Heure invalide : ${maintenant}`);
  const f = avancerFerme(ferme, maintenant);

  if (action.type === 'nettoyer') {
    if (f.proprete >= SOINS.seuilPropre) return { ferme: f, ok: false, reaction: 'dejaPropre' };
    return {
      ferme: {
        ...f,
        proprete: MAX,
        cochons: f.cochons.map((c) => ({
          ...c,
          bonheur: borne(c.bonheur + SOINS.nettoyage.bonheur),
        })),
      },
      ok: true,
      reaction: 'nettoye',
    };
  }

  const { cochonId } = action;
  const c = trouverCochon(f, cochonId);
  const refus = (reaction: Reaction): Resultat => ({ ferme: f, ok: false, reaction, cochonId });
  const reussite = (reaction: Reaction, ferme: Ferme): Resultat => ({
    ferme,
    ok: true,
    reaction,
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
  }
}

/** Satisfaction globale d'un cochon d'Inde : entier de 0 à 100. */
export function satisfaction(cochon: Cochon, ferme: Ferme): number {
  const { poids } = SOINS;
  return Math.round(
    borne(
      cochon.satiete * poids.satiete +
        cochon.hydratation * poids.hydratation +
        cochon.bonheur * poids.bonheur +
        ferme.proprete * poids.proprete,
    ),
  );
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

/** Remplace toutes les occurrences de `{nom}` dans un texte de TEXTES. */
export function remplirTexte(modele: string, nom?: string): string {
  return nom === undefined ? modele : modele.replaceAll('{nom}', nom);
}
