import {
  ACHATS,
  ETAGES_MAISON,
  MARCHE_EXIGEANT,
  NIVEAUX,
  NIVEAUX_SUIVANTS,
  ORIGINES,
  type EtageMaison,
  type Niveau,
} from '@foliii/content';
import { creerHasard } from './hasard';
import type { Evenement, Ferme, Message } from './types';

/** Le niveau du joueur, lu dans son XP cumulée. */
export interface NiveauJoueur {
  /** 1 à NIVEAUX_SUIVANTS.niveauMax. */
  niveau: number;
  /** XP gagnée depuis le début de ce niveau. */
  xpDansNiveau: number;
  /** XP du niveau entier (de son début au suivant) ; `null` au tout dernier (niveauMax). */
  xpPourSuivant: number | null;
}

const DERNIER_ECRIT = NIVEAUX[NIVEAUX.length - 1]!;

/**
 * Tout ce que donne un niveau (1 à NIVEAUX_SUIVANTS.niveauMax) : la ligne de NIVEAUX, puis, après
 * la dernière, un niveau fabriqué avec NIVEAUX_SUIVANTS (toujours le même pour un même numéro).
 */
export function infosNiveau(niveau: number): Niveau {
  const ecrit = NIVEAUX[niveau - 1];
  if (ecrit) return ecrit;
  const { xpParNiveau, cadeaux, grandCadeau } = NIVEAUX_SUIVANTS;
  const xp = DERNIER_ECRIT.xp + (niveau - DERNIER_ECRIT.niveau) * xpParNiveau;
  if (niveau % grandCadeau.tousLes === 0) {
    return { niveau, xp, cadeau: grandCadeau.cadeau, champignons: grandCadeau.champignons };
  }
  return { niveau, xp, ...cadeaux[Math.floor(creerHasard(niveau)() * cadeaux.length)]! };
}

/** Les niveaux de `de` + 1 à `a`, dans l'ordre. */
const niveauxEntre = (de: number, a: number) =>
  Array.from({ length: Math.max(0, a - de) }, (_, i) => infosNiveau(de + 1 + i));

/** La renommée de la ferme, en % : ce que les villageois paient en plus (NIVEAUX[].renommee). */
export const renommeeDe = (xp: number): number =>
  NIVEAUX.reduce((r, n) => (xp >= n.xp ? (n.renommee ?? r) : r), 0);

/**
 * Niveau, XP dans le niveau et XP qu'il faut pour le niveau entier (barre d'XP de la carte de
 * Piquou). Ex. 0 → niveau 1 (0 / 75), 75 → niveau 2 (0 / 110), 29 850 → niveau 51 (les
 * niveaux continuent après NIVEAUX).
 */
export function niveauDe(xp: number): NiveauJoueur {
  const v = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  let i = 0;
  while (i + 1 < NIVEAUX.length && v >= NIVEAUX[i + 1]!.xp) i += 1;
  let niveau = NIVEAUX[i]!.niveau;
  if (niveau === DERNIER_ECRIT.niveau) {
    niveau += Math.floor((v - DERNIER_ECRIT.xp) / NIVEAUX_SUIVANTS.xpParNiveau);
    niveau = Math.min(niveau, NIVEAUX_SUIVANTS.niveauMax);
  }
  const { xp: debut } = infosNiveau(niveau);
  return {
    niveau,
    xpDansNiveau: v - debut,
    xpPourSuivant: niveau < NIVEAUX_SUIVANTS.niveauMax ? infosNiveau(niveau + 1).xp - debut : null,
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
 * Donne les cadeaux de Piquou (pièces et champignons, voir `infosNiveau`) des niveaux atteints et pas encore fêtés, une
 * seule fois chacun, quel que soit le chemin de l'XP (action, naissance pendant l'absence…).
 */
export function donnerCadeauxNiveau(ferme: Ferme): Ferme {
  const deja = cadeauxDonnes(ferme);
  const niveau = niveauDe(ferme.xp).niveau;
  // Rien à donner : la ferme ne change pas (le champ absent reste absent).
  if (niveau <= deja) return ferme;
  const gagnes = niveauxEntre(deja, niveau);
  return {
    ...ferme,
    pieces: gagnes.reduce((s, n) => s + (n.cadeau ?? 0), ferme.pieces),
    champignons: gagnes.reduce((s, n) => s + (n.champignons ?? 0), ferme.champignons),
    cadeauxNiveau: niveau,
  };
}

/**
 * Ce que Piquou dit d'un niveau franchi : monde, achat débloqué (ou bientôt), sinon le cadeau ;
 * puis les champignons, la renommée et les commandes qui se corsent.
 */
function annonce(n: Niveau): Message {
  const exigeants = n.niveau === MARCHE_EXIGEANT.niveau;
  return suitesDe(n, exigeants).reduce(auBout, annoncePrincipale(n));
}

function suitesDe(n: Pick<Niveau, 'champignons' | 'renommee'>, exigeants: boolean): Message[] {
  const suites: Message[] = [];
  const suite = (cle: Extract<Message, { groupe: 'marche' }>['cle'], nom?: number) =>
    suites.push({ groupe: 'marche', cle, valeurs: nom === undefined ? {} : { nom: String(nom) } });
  if (n.champignons !== undefined) suite('niveaux.champignons', n.champignons);
  if (n.renommee !== undefined) suite('niveaux.renommee', n.renommee);
  if (exigeants) suite('niveaux.exigeants');
  return suites;
}

function annoncePrincipale(n: Niveau): Message {
  const valeurs = { n: n.niveau, nom: String(n.cadeau ?? 0) };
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
  return { groupe: 'marche', cle: 'niveaux.cadeau', valeurs };
}

/**
 * Le jeu a gagné des niveaux que l'XP du joueur dépassait déjà : aucun n'est franchi, mais leurs
 * cadeaux viennent d'arriver. Une seule annonce pour tous (total des cadeaux, renommée du moment).
 */
export function evenementRattrapage(avant: Ferme, apres: Ferme): Evenement[] {
  const de = cadeauxDonnes(avant);
  const a = Math.min(niveauDe(avant.xp).niveau, cadeauxDonnes(apres));
  if (a <= de) return [];
  const rates = niveauxEntre(de, a);
  const somme = (cle: 'cadeau' | 'champignons') => rates.reduce((s, n) => s + (n[cle] ?? 0), 0);
  const cadeau = somme('cadeau');
  const champignons = somme('champignons');
  const renommee = renommeeDe(infosNiveau(a).xp);
  const bonus = {
    ...(champignons > 0 ? { champignons } : {}),
    ...(renommee > renommeeDe(infosNiveau(de).xp) ? { renommee } : {}),
  };
  const debut: Message = {
    groupe: 'marche',
    cle: 'niveaux.rattrapage',
    valeurs: { n: a, nom: String(cadeau) },
  };
  const exigeants = rates.some((n) => n.niveau === MARCHE_EXIGEANT.niveau);
  return [
    {
      type: 'niveauGagne',
      niveau: a,
      cadeau,
      message: suitesDe(bonus, exigeants).reduce(auBout, debut),
    },
  ];
}

/** Un événement `niveauGagne` par niveau franchi entre deux XP (annoncé par Piquou). */
export function evenementsNiveau(xpAvant: number, xpApres: number): Evenement[] {
  const de = niveauDe(xpAvant).niveau;
  const a = niveauDe(xpApres).niveau;
  return niveauxEntre(de, a).map((n) => ({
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
