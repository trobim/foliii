import { NIVEAUX_METAL } from '@foliii/protocol';
import type { Avatar, DifficulteMetal, LigneClassementMetal, NiveauMetal } from '@foliii/protocol';
import { t } from '@foliii/langues';
import { imageAvatar } from '@foliii/navigateur';
import { mondeDe, MONDES, NIVEAUX, type Heros } from '../regles';
import { DIFFICULTES_NOMS, htmlPiments, image, LIEUX, NOMS, nombre } from './index';

/** Tous les niveaux ensemble, ou un seul. */
export type Onglet = 'total' | NiveauMetal;

/** Un score sur un niveau pas encore sorti ne peut pas être vrai : il ne compte pas. */
const SORTIS = NIVEAUX_METAL.filter((n) => n in NIVEAUX);

export interface Rang {
  rang: number;
  pseudo: string;
  avatar: Avatar;
  moi: boolean;
  heros: Heros;
  score: number;
  /** Sur un seul niveau : la plus dure où il l'a fini. */
  difficulte: DifficulteMetal | null;
}

/**
 * Du meilleur score au plus petit ; à égalité, le même rang. Qui n'a rien fini n'y est pas : on ne
 * montre pas un zéro à un enfant.
 */
export function classer(lignes: readonly LigneClassementMetal[], onglet: Onglet): Rang[] {
  const joueurs = lignes.flatMap(({ pseudo, avatar, moi, records }) => {
    const niveaux = onglet === 'total' ? SORTIS : [onglet];
    const siens = niveaux.flatMap((n) => records[n] ?? []);
    // Au total, la tête du héros qui a fait le plus gros score.
    const meilleur = siens.reduce((a, b) => (b.score > a.score ? b : a), siens[0]!);
    const score = siens.reduce((s, r) => s + r.score, 0);
    return score > 0
      ? [
          {
            pseudo,
            avatar,
            moi,
            heros: meilleur.heros,
            score,
            difficulte: onglet === 'total' ? null : (meilleur.difficulte ?? 'moyen'),
          },
        ]
      : [];
  });
  return joueurs
    .sort((a, b) => b.score - a.score || a.pseudo.localeCompare(b.pseudo, 'fr'))
    .map((j) => ({ ...j, rang: 1 + joueurs.filter((x) => x.score > j.score).length }));
}

/** La phrase sous le classement : où j'en suis, ou ce qui manque. */
export function astuce(
  classement: readonly LigneClassementMetal[] | 'attente' | 'panne',
  onglet: Onglet,
): string {
  if (classement === 'attente') return t('Les scores arrivent…');
  if (classement === 'panne')
    return t('Les scores n’arrivent pas. Vérifie ta connexion et reviens.');
  const rangs = classer(classement, onglet);
  const moi = rangs.find((r) => r.moi);
  if (!moi)
    return onglet === 'total'
      ? t('Finis un niveau pour entrer dans le classement.')
      : t('Finis ce niveau pour entrer dans son classement.');
  if (classement.length === 1)
    return t('Ajoute des copains sur la page des jeux pour les défier ici.');
  const devant = rangs.filter((r) => r.score > moi.score).at(-1);
  if (devant)
    return t('Encore {n} points pour doubler {pseudo}.', {
      n: nombre(devant.score - moi.score + 1),
      pseudo: devant.pseudo,
    });
  return t('Personne devant toi. Garde ta place !');
}

export function htmlOnglets(choisi: Onglet): string {
  const bouton = (o: Onglet, nom: string, oui: boolean): string =>
    `<button class="plaque ${oui ? 'feu' : ''}" type="button" data-fait="onglet"
      data-onglet="${o}" aria-pressed="${oui}">${nom}</button>`;
  // Les mondes d'abord, puis les niveaux de celui qu'on regarde.
  const monde = choisi === 'total' ? undefined : MONDES[mondeDe(choisi)];
  const mondes = MONDES.map((m, i) => bouton(m[0]!, t('MONDE {n}', { n: i + 1 }), m === monde));
  const niveaux = (monde ?? []).filter((n) => n in NIVEAUX);
  return `<div>${bouton('total', t('TOTAL'), !monde)}${mondes.join('')}</div>
    ${monde ? `<div>${niveaux.map((n) => bouton(n, LIEUX[n], n === choisi)).join('')}</div>` : ''}`;
}

/** Les pseudos sont écrits par des joueurs : ils passent par `textContent`, jamais par du HTML. */
export function remplirClassement(
  liste: HTMLElement,
  lignes: readonly LigneClassementMetal[],
  onglet: Onglet,
): void {
  const texte = (classe: string, contenu: string): HTMLElement => {
    const e = document.createElement('span');
    e.className = classe;
    e.textContent = contenu;
    return e;
  };
  const piments = (d: DifficulteMetal | null): HTMLElement => {
    const e = texte('dur', '');
    if (!d) return e;
    e.innerHTML = htmlPiments(d);
    e.role = 'img';
    e.ariaLabel = DIFFICULTES_NOMS[d];
    return e;
  };
  liste.replaceChildren(
    ...classer(lignes, onglet).map((r) => {
      const li = document.createElement('li');
      li.classList.toggle('moi', r.moi);
      const tete = document.createElement('img');
      tete.src = image(`tete-${r.heros}`);
      tete.alt = NOMS[r.heros];
      li.append(
        texte('rang', String(r.rang)),
        imageAvatar(r.avatar, 'avatar'),
        tete,
        texte('pseudo', r.pseudo),
        piments(r.difficulte),
        texte('score', nombre(r.score)),
      );
      return li;
    }),
  );
  liste.hidden = liste.childElementCount === 0;
  liste.querySelector('.moi')?.scrollIntoView({ block: 'nearest' });
}
