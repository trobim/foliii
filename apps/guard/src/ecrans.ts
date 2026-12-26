import { t } from '@foliii/langues';
import { adresse, paysage } from './images';
import { NIVEAUX_PAR_MONDE, aBoss, genreDe, mondeDe, tourDe, type Progression } from './regles';
import { EPREUVES, MONDES } from './textes';

/** Où se tient le niveau en cours à l'écran, en part de la largeur : on voit ce qui attend. */
const ICI = 0.42;

/**
 * Le chemin peint sur chaque paysage : deux vagues, les mêmes partout, pour que les mondes se
 * suivent sans couture. En parts de la largeur et de la hauteur du paysage.
 */
const place = (k: number): [number, number] => {
  const x = (k + 0.5) / NIVEAUX_PAR_MONDE;
  return [x, 0.485 - 0.17 * Math.sin(4 * Math.PI * (x + 0.005))];
};

/** Ce qui attend à ce niveau, posé sur son rondin : le Méga-Aspi, ou une épreuve. */
function tete(n: number): string {
  const genre = genreDe(n);
  const image = aBoss(n) ? 'boss' : genre !== 'garde' ? EPREUVES[genre].image : null;
  if (!image) return '';
  return `<img class="tete${image === 'boss' ? '' : ' epreuve'}" src="${adresse(image)}" alt="" />`;
}

function rondin(n: number, p: Progression): string {
  const ici = n === p.niveau;
  const etoiles = p.etoiles[n - 1] ?? 0;
  const [x, y] = place((n - 1) % NIVEAUX_PAR_MONDE);
  const grains = `<img src="${adresse('grain')}" alt="" />`.repeat(etoiles);
  return `<button type="button" class="rondin${ici ? ' ici' : ''}" data-n="${n}"
    data-x="${x * 100}" data-y="${y * 100}" aria-label="${t('Niveau {n}', { n })}" ${n > p.niveau ? 'disabled' : ''}>
    ${ici ? `<img class="heros" src="${adresse('popcorn')}" alt="" />` : ''}
    ${ici ? '' : tete(n)}
    <b>${n}</b>
    ${etoiles ? `<span class="gains">${grains}</span>` : ''}
  </button>`;
}

/** Un monde : dix niveaux sur son paysage. */
function terre(t: number, p: Progression): string {
  const premier = t * NIVEAUX_PAR_MONDE + 1;
  const monde = mondeDe(premier);
  // Le monde en cours et ses voisins sont peut-être déjà en vue : pas d'attente.
  const proche = Math.abs(t - tourDe(p.niveau)) <= 1;
  const numeros = Array.from({ length: NIVEAUX_PAR_MONDE }, (_, k) => premier + k);
  return `<section class="terre" aria-label="${MONDES[monde]}">
    <img class="paysage" src="${paysage(monde, t === 0)}" alt="" decoding="async" loading="${proche ? 'eager' : 'lazy'}" />
    ${numeros.map((n) => rondin(n, p)).join('')}
  </section>`;
}

/** La carte : les mondes l'un après l'autre, de gauche à droite, jusqu'au suivant. */
export function dessinerCarte(ou: HTMLElement, p: Progression, lancer: (n: number) => void): void {
  const mondes = Array.from({ length: tourDe(p.niveau) + 2 }, (_, t) => terre(t, p));
  ou.innerHTML = `<div class="mondes">${mondes.join('')}</div>`;
  // La page interdit les styles écrits dans le HTML : les places passent par le script.
  for (const b of ou.querySelectorAll<HTMLElement>('[data-x]')) {
    b.style.left = `${b.dataset.x}%`;
    b.style.top = `${b.dataset.y}%`;
  }
  ou.onclick = (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('[data-n]');
    if (b && !b.disabled) lancer(Number(b.dataset.n));
  };
  recentrer(ou);
}

/** Ramène le niveau en cours à sa place. */
export function recentrer(ou: HTMLElement): void {
  const ici = ou.querySelector<HTMLElement>('.ici');
  const monde = ici?.closest<HTMLElement>('.terre');
  if (ici && monde) ou.scrollLeft = monde.offsetLeft + ici.offsetLeft - ou.clientWidth * ICI;
}
