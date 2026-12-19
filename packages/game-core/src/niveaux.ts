import { ACHATS, ETAGES_MAISON, NIVEAUX, ORIGINES, type EtageMaison } from '@foliii/content';
import type { Evenement, Ferme, Message } from './types';

/** Le niveau du joueur, lu dans son XP cumulée. */
export interface NiveauJoueur {
  /** 1 à NIVEAUX.length. */
  niveau: number;
  /** XP gagnée depuis le début de ce niveau. */
  xpDansNiveau: number;
  /** XP du niveau entier (de son début au suivant) ; `null` au dernier niveau. */
  xpPourSuivant: number | null;
}

/**
 * Niveau, XP dans le niveau et XP qu'il faut pour le niveau entier (barre d'XP de la carte de
 * Piquou). Ex. 0 → niveau 1 (0 / 75), 75 → niveau 2 (0 / 110), 1900 → niveau 10 (dernier du contenu).
 */
export function niveauDe(xp: number): NiveauJoueur {
  const v = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  let i = 0;
  while (i + 1 < NIVEAUX.length && v >= NIVEAUX[i + 1]!.xp) i += 1;
  const actuel = NIVEAUX[i]!;
  const suivant = NIVEAUX[i + 1];
  return {
    niveau: actuel.niveau,
    xpDansNiveau: v - actuel.xp,
    xpPourSuivant: suivant ? suivant.xp - actuel.xp : null,
  };
}

/** Premier niveau qui donne un cadeau : les joueurs d'avant les cadeaux n'en ratent aucun. */
const PREMIER_CADEAU = Math.min(
  ...NIVEAUX.filter((n) => n.cadeau !== undefined).map((n) => n.niveau),
);

/** Plus haut niveau dont le cadeau est déjà donné (champ absent : voir `Ferme.cadeauxNiveau`). */
export const cadeauxDonnes = (ferme: Ferme) =>
  ferme.cadeauxNiveau ?? Math.min(niveauDe(ferme.xp).niveau, PREMIER_CADEAU - 1);

/**
 * Donne les cadeaux de Piquou (NIVEAUX[].cadeau) des niveaux atteints et pas encore fêtés, une
 * seule fois chacun, quel que soit le chemin de l'XP (action, naissance pendant l'absence…).
 */
export function donnerCadeauxNiveau(ferme: Ferme): Ferme {
  const deja = cadeauxDonnes(ferme);
  const niveau = niveauDe(ferme.xp).niveau;
  // Rien à donner : la ferme ne change pas (le champ absent reste absent).
  if (niveau <= deja) return ferme;
  const pieces = NIVEAUX.filter((n) => n.niveau > deja && n.niveau <= niveau).reduce(
    (s, n) => s + (n.cadeau ?? 0),
    0,
  );
  return { ...ferme, pieces: ferme.pieces + pieces, cadeauxNiveau: niveau };
}

/** Ce que Piquou dit d'un niveau franchi : monde, achat débloqué (ou bientôt), sinon le cadeau. */
function annonce(n: (typeof NIVEAUX)[number]): Message {
  const valeurs = { n: n.niveau, nom: String(n.cadeau) };
  const cadeau: Message | undefined =
    n.cadeau === undefined ? undefined : { groupe: 'marche', cle: 'niveaux.cadeauEnPlus', valeurs };
  if (n.monde) {
    const m: Message = {
      groupe: 'marche',
      cle: 'niveaux.monde',
      valeurs: { n: n.niveau, nom: ORIGINES[n.monde].nom },
    };
    return cadeau ? { ...m, suite: cadeau } : m;
  }
  const achat = ACHATS.find((x) => x.id === n.debloque);
  if (achat) {
    const bientot = achat.effet.genre === 'bientot';
    const m: Message = {
      groupe: 'marche',
      cle: bientot ? 'niveaux.bientot' : 'niveaux.gagne',
      valeurs: { n: n.niveau, nom: achat.nom },
    };
    return cadeau ? { ...m, suite: cadeau } : m;
  }
  return cadeau
    ? { groupe: 'marche', cle: 'niveaux.cadeau', valeurs }
    : { groupe: 'marche', cle: 'niveaux.max', valeurs: { n: n.niveau } };
}

/** Un événement `niveauGagne` par niveau franchi entre deux XP (annoncé par Piquou). */
export function evenementsNiveau(xpAvant: number, xpApres: number): Evenement[] {
  const de = niveauDe(xpAvant).niveau;
  const a = niveauDe(xpApres).niveau;
  return NIVEAUX.filter((n) => n.niveau > de && n.niveau <= a).map((n) => ({
    type: 'niveauGagne' as const,
    niveau: n.niveau,
    ...(n.debloque === undefined ? {} : { debloque: n.debloque }),
    ...(n.monde === undefined ? {} : { monde: n.monde }),
    ...(n.cadeau === undefined ? {} : { cadeau: n.cadeau }),
    message: avecEtageOuvert(annonce(n), n.niveau),
  }));
}

/** `suite` ajoutée au bout de la chaîne de messages. */
const auBout = (m: Message, suite: Message): Message =>
  m.suite ? { ...m, suite: auBout(m.suite, suite) } : { ...m, suite };

/**
 * Maison : au niveau qui ouvre un étage (ETAGES_MAISON.niveau, étages 2 et 3), Piquou dit aussi
 * TEXTES_MAISON.messages.etageOuvert après l'annonce du niveau.
 */
function avecEtageOuvert(m: Message, niveau: number): Message {
  const etages = ([2, 3] as EtageMaison[]).filter((e) => ETAGES_MAISON.niveau[e] === niveau);
  return etages.reduce<Message>(
    (acc, etage) =>
      auBout(acc, { groupe: 'maison', cle: 'messages.etageOuvert', valeurs: { etage } }),
    m,
  );
}
