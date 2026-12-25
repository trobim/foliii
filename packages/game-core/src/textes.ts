import {
  ACHATS,
  ETAPES_TUTO,
  NOUVEAUTES,
  TEXTES_TUTO,
  QUETES,
  TEXTES,
  TEXTES_COURSE,
  TEXTES_CULTURES,
  TEXTES_CACHE_CACHE,
  TEXTES_CADEAU_JOUR,
  TEXTES_MAISON,
  TEXTES_MARCHE,
  TEXTES_MONDES,
  TEXTES_NEIGE,
  TEXTES_PLACEMENT,
  TEXTES_RESERVE,
  VILLAGEOIS,
  modeleModule,
} from '@foliii/content';
import type { Message, Valeurs } from './types';

const CLES: readonly (keyof Valeurs)[] = [
  'nom',
  'nom2',
  'n',
  'type',
  'a',
  'b',
  'noms',
  'duree',
  'etage',
];

/**
 * Remplit un modèle de TEXTES. Avec une chaîne, remplace `{nom}` (usage J1) ; avec des valeurs,
 * remplace `{nom}`, `{nom2}`, `{n}`, `{type}`, `{a}`, `{b}`, `{noms}`, `{duree}`, `{etage}`. Une valeur absente laisse le modèle.
 */
export function remplirTexte(modele: string, valeurs?: string | Valeurs): string {
  if (valeurs === undefined) return modele;
  const v: Valeurs = typeof valeurs === 'string' ? { nom: valeurs } : valeurs;
  let texte = modele;
  for (const cle of CLES) {
    const val = v[cle];
    if (val !== undefined) texte = texte.replaceAll(`{${cle}}`, String(val));
  }
  return texte;
}

/** Suit un chemin pointé (`refus.heros`) dans un objet de textes imbriqués. */
function parChemin(racine: unknown, chemin: string): string {
  let x: unknown = racine;
  for (const morceau of chemin.split('.')) {
    if (typeof x !== 'object' || x === null) return '';
    x = (x as Record<string, unknown>)[morceau];
  }
  return typeof x === 'string' ? x : '';
}

/** Le modèle (pas encore rempli) d'un message. */
function modeleDe(message: Message): string {
  switch (message.groupe) {
    case 'marche':
      return parChemin(TEXTES_MARCHE, message.cle);
    case 'villageois': {
      const [id, champ] = message.cle.split('.') as [string, 'accueil' | 'depart'];
      return VILLAGEOIS.find((v) => v.id === id)?.[champ] ?? '';
    }
    case 'achat':
      return ACHATS.find((a) => a.id === message.cle)?.achete ?? '';
    case 'quete':
      return QUETES.find((q) => q.id === message.cle)?.consigne ?? '';
    case 'cadeauJour':
      return TEXTES_CADEAU_JOUR[message.cle];
    case 'cacheCache':
      return parChemin(TEXTES_CACHE_CACHE, message.cle);
    case 'placement':
      return TEXTES_PLACEMENT[message.cle];
    case 'course':
      return TEXTES_COURSE[message.cle];
    case 'cultures':
      return parChemin(TEXTES_CULTURES, message.cle);
    case 'neige':
      return parChemin(TEXTES_NEIGE, message.cle);
    case 'monde':
      return parChemin(TEXTES_MONDES[message.monde], message.cle);
    case 'maison':
      return parChemin(TEXTES_MAISON, message.cle);
    case 'reserve':
      return parChemin(TEXTES_RESERVE, message.cle);
    case 'module':
      return modeleModule(message.cle).pose;
    case 'tuto':
      return parChemin(TEXTES_TUTO, message.cle);
    case 'etapeTuto':
      return ETAPES_TUTO.find((e) => e.id === message.cle)?.consigne ?? '';
    case 'nouveau':
      return NOUVEAUTES.find((c) => c.id === message.cle)?.titre ?? '';
    default:
      return (TEXTES[message.groupe] as Record<string, string>)[message.cle] ?? '';
  }
}

/** Le texte prêt à afficher d'un message (résultat d'action, événement, nid, marché). */
export function texteDe(message: Message): string {
  const texte = remplirTexte(modeleDe(message), message.valeurs);
  return message.suite ? `${texte} ${texteDe(message.suite)}` : texte;
}
