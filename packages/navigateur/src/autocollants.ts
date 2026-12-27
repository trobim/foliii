import {
  autocollantsGagnes,
  imageAutocollant,
  TEXTES_AUTOCOLLANTS,
  type Autocollant,
  type Mesures,
} from '@foliii/content/autocollants';
import type { JeuId } from '@foliii/content/jeux';
import './autocollants.css';
import type { Stockage } from './compte';

/**
 * L'album d'autocollants, côté appareil (voir docs/decisions/0021). Le compte sait déjà tout, par
 * les sauvegardes ; ici on retient seulement ce qui a été fêté et vu, et l'album marche sans réseau.
 * Une clé par joueur : la tablette se partage.
 */
export interface Album {
  /** Gagnés sur cet appareil, donc déjà fêtés dans leur jeu. */
  readonly gagnes: readonly string[];
  /** Déjà regardés dans l'album. */
  readonly vus: readonly string[];
}
const cle = (joueurId: string | null) => `foliii.autocollants.v1.${joueurId ?? 'appareil'}`;
const mots = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

export function lireAlbum(stockage: Stockage, joueurId: string | null): Album {
  try {
    const lu = Object(JSON.parse(stockage.getItem(cle(joueurId)) ?? '{}')) as Record<
      string,
      unknown
    >;
    return { gagnes: mots(lu.gagnes), vus: mots(lu.vus) };
  } catch {
    return { gagnes: [], vus: [] };
  }
}
/** false : pas de place pour l'écrire. */
export function noterAlbum(
  stockage: Stockage,
  joueurId: string | null,
  quoi: keyof Album,
  ids: readonly string[],
): boolean {
  const album = lireAlbum(stockage, joueurId);
  const neuf = { ...album, [quoi]: [...new Set([...album[quoi], ...ids])] };
  try {
    stockage.setItem(cle(joueurId), JSON.stringify(neuf));
    return true;
  } catch {
    return false;
  }
}

/** Ceux que ces mesures font gagner et que le joueur n'a encore vus nulle part ; notés aussitôt. */
export function prendreNouveaux(
  stockage: Stockage,
  joueurId: string | null,
  jeu: JeuId,
  mesures: Mesures,
): Autocollant[] {
  const { gagnes, vus } = lireAlbum(stockage, joueurId);
  const neufs = autocollantsGagnes(jeu, mesures).filter(
    ({ id }) => !gagnes.includes(id) && !vus.includes(id),
  );
  if (neufs.length === 0) return [];
  const ids = neufs.map((a) => a.id);
  // Sans place pour le retenir, la fenêtre reviendrait à chaque niveau.
  return noterAlbum(stockage, joueurId, 'gagnes', ids) ? neufs : [];
}

const ID = 'nouvel-autocollant';
/** La même règle que #tourner dans les jeux couchés. */
const DEBOUT = '(orientation: portrait) and (max-width: 600px)';

/** Un jeu couché, téléphone debout : sa page « Tourne ton téléphone » passe d'abord. */
const tourneToi = (): boolean =>
  (document.getElementById('tourner')?.getClientRects().length ?? 0) > 0;

/**
 * « Nouvel autocollant ! » : à appeler une fois le niveau gagné et rangé, et en arrivant sur la
 * carte ; jamais pendant un niveau. Ne montre rien s'il n'y a rien de neuf. Sur la carte, elle
 * laisse passer une fenêtre déjà ouverte et reviendra ; `parDessus` : elle se pose sur celle de la
 * victoire.
 */
export function feterAutocollants(
  stockage: Stockage,
  joueurId: string | null,
  jeu: JeuId,
  mesures: Mesures,
  parDessus = false,
): void {
  if (document.getElementById(ID) || (!parDessus && document.querySelector('dialog[open]'))) return;
  if (tourneToi()) return;
  const neufs = prendreNouveaux(stockage, joueurId, jeu, mesures);
  if (neufs.length > 0) montrer(jeu, neufs);
}

/** Le OK de la fenêtre des autocollants, si elle est ouverte : elle passe avant le reste du jeu. */
export const okAutocollants = (): HTMLButtonElement | null =>
  document.querySelector(`#${ID} button`);

function montrer(jeu: JeuId, neufs: readonly Autocollant[]): void {
  const T = TEXTES_AUTOCOLLANTS;
  const creer = <K extends keyof HTMLElementTagNameMap>(quoi: K, texte = '', classe = '') => {
    const e = document.createElement(quoi);
    e.textContent = texte;
    e.className = classe;
    return e;
  };
  const seul = neufs.length === 1;
  const fenetre = creer('dialog');
  fenetre.id = ID;
  fenetre.dataset.jeu = jeu;
  const titre = creer('h2', seul ? T.nouveau : T.nouveaux);
  titre.id = `${ID}-titre`;
  fenetre.setAttribute('aria-labelledby', titre.id);
  const images = creer('div', '', seul ? 'seul' : 'plusieurs');
  for (const a of neufs) {
    const place = creer('div');
    const image = creer('img');
    image.src = imageAutocollant(a.id);
    image.alt = '';
    place.append(image);
    if (!seul) place.append(creer('b', a.titre));
    images.append(place);
  }
  const ok = creer('button', T.ok);
  ok.type = 'button';
  ok.addEventListener('click', () => fenetre.close());
  fenetre.append(titre, images, creer('p', seul ? neufs[0]!.texte : T.album), ok);
  // Rien ne passe au jeu dessous, ni les touches ni le toucher.
  for (const quoi of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'click'] as const)
    fenetre.addEventListener(quoi, (e) => e.stopPropagation());
  const poser = (): void => {
    document.body.append(fenetre);
    fenetre.showModal();
    ok.focus();
  };
  // Le jeu rouvre sa propre fenêtre quand on tourne le téléphone : celle-ci repasse devant, sinon
  // elle réapparaîtrait en plein niveau. (Retirée de la page, elle ne se « ferme » pas.)
  const debout = matchMedia(DEBOUT);
  const tourner = (): void => {
    fenetre.remove();
    fenetre.open = false;
    if (!tourneToi()) poser();
  };
  debout.addEventListener('change', tourner);
  fenetre.addEventListener('close', () => {
    debout.removeEventListener('change', tourner);
    fenetre.remove();
  });
  poser();
}
