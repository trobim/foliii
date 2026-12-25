import { JEUX, type JeuId } from '@foliii/content';
import { NIVEAUX_METAL, type LigneChampions } from '@foliii/protocol';
import type { Stockage } from '../sauvegarde';

/** Le niveau où l'on en est dans chaque jeu ; absent : rien de gagné encore, pas de pastille. */
export type Niveaux = Partial<Record<JeuId, number>>;

/** Un copain a avancé depuis la dernière visite. */
export interface Nouvelle {
  pseudo: string;
  jeu: JeuId;
  niveau: number;
  /** Le jour où on l'a apprise : elle ne se redit pas le lendemain. */
  jour: string;
}

/** Ce que cet appareil a vu la dernière fois : sert sans réseau, et à trouver les nouvelles. */
export interface Vus {
  moi: Niveaux;
  /** `null` : jamais lus sur cet appareil. */
  amis: Record<string, Niveaux> | null;
  nouvelle: Nouvelle | null;
}

const RIEN: Vus = { moi: {}, amis: null, nouvelle: null };

/** Les niveaux gagnés deviennent le niveau où l'on joue ; Popcorn Metal a un dernier niveau. */
export function niveauxDe(gagnes: LigneChampions['niveaux']): Niveaux {
  const niveaux: Niveaux = {};
  for (const { id } of JEUX) {
    const n = gagnes[id] ?? 0;
    if (n > 0) niveaux[id] = id === 'metal' ? Math.min(n + 1, NIVEAUX_METAL.length) : n + 1;
  }
  return niveaux;
}

/**
 * Compare avec la dernière visite. Un seul copain à la fois : celui qui a le plus avancé. Sans
 * rien de neuf, la nouvelle du jour reste, tant que ce copain en est toujours un.
 */
export function comparer(vus: Vus, lignes: readonly LigneChampions[], jour: string): Vus {
  const moi = lignes.find((l) => l.moi);
  // Sans prototype : un pseudo peut s'appeler « constructor ».
  const amis: Record<string, Niveaux> = Object.create(null) as Record<string, Niveaux>;
  for (const l of lignes) if (!l.moi) amis[l.pseudo] = niveauxDe(l.niveaux);
  let nouvelle = vus.nouvelle;
  if (nouvelle && (nouvelle.jour !== jour || !(nouvelle.pseudo in amis))) nouvelle = null;
  let mieux = 0;
  for (const [pseudo, niveaux] of Object.entries(amis)) {
    const avant = vus.amis && Object.hasOwn(vus.amis, pseudo) ? vus.amis[pseudo] : undefined;
    // Nouveau copain : on ne sait pas encore d'où il part. À la toute première visite, on présente
    // plutôt celui qui est le plus loin.
    if (!avant && vus.amis) continue;
    for (const { id } of JEUX) {
      const niveau = niveaux[id] ?? 1;
      const gain = niveau - (avant?.[id] ?? 1);
      if (gain <= mieux) continue;
      mieux = gain;
      nouvelle = { pseudo, jeu: id, niveau, jour };
    }
  }
  return { moi: moi ? niveauxDe(moi.niveaux) : vus.moi, amis, nouvelle };
}

/** Une clé par joueur : deux enfants sur la même tablette ont chacun leurs copains. */
const cle = (joueurId: string) => `foliii.niveaux.v1.${joueurId}`;

const estObjet = (x: unknown): x is object => typeof x === 'object' && x !== null;

export function lireVus(stockage: Stockage, joueurId: string): Vus {
  try {
    const lu = JSON.parse(stockage.getItem(cle(joueurId)) ?? 'null') as Partial<Vus> | null;
    const bon =
      estObjet(lu?.moi) &&
      (lu.amis === null || (estObjet(lu.amis) && Object.values(lu.amis).every(estObjet))) &&
      (lu.nouvelle === null || estObjet(lu.nouvelle));
    return bon ? (lu as Vus) : RIEN;
  } catch {
    return RIEN;
  }
}
export function ecrireVus(stockage: Stockage, joueurId: string, vus: Vus): void {
  try {
    stockage.setItem(cle(joueurId), JSON.stringify(vus));
  } catch {
    // Stockage refusé : pas de nouvelles des copains, rien d'autre ne manque.
  }
}

/** À la déconnexion : les pseudos des copains ne restent pas sur une tablette partagée. */
export function effacerVus(stockage: Stockage, joueurId: string): void {
  try {
    stockage.removeItem?.(cle(joueurId));
  } catch {
    // Stockage refusé : rien n'y était gardé.
  }
}

// --- « Nouveau ! » --------------------------------------------------------------------------------

/** Les nouveautés déjà vues sur cet appareil, jeu par jeu : leur mot (`Jeu.nouveau`). */
const CLE_NOUVEAU = 'foliii.nouveau-vu.v1';

export function nouveautesVues(stockage: Stockage): Record<string, unknown> {
  try {
    return Object(JSON.parse(stockage.getItem(CLE_NOUVEAU) ?? '{}')) as Record<string, unknown>;
  } catch {
    return {};
  }
}
export function noterNouveauteVue(stockage: Stockage, jeu: JeuId, mot: string): void {
  try {
    stockage.setItem(CLE_NOUVEAU, JSON.stringify({ ...nouveautesVues(stockage), [jeu]: mot }));
  } catch {
    // Stockage refusé : le bandeau reste, sans gêner.
  }
}
