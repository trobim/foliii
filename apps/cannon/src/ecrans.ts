import { icone } from '@foliii/navigateur';
import { adresse, type Images, type NomImage } from './images';
import {
  AMELIORATIONS,
  BLOC,
  Hasard,
  HEROS,
  PAR_MONDE,
  construire,
  creerNiveau,
  places,
  prixDe,
  type Amelioration,
  type Heros,
  type Progression,
} from './regles';
import { ACHATS, EQUIPE, MOTS } from './textes';

const ICI = 0.42;
/** Chaque image de la carte porte deux mondes. */
const PAR_IMAGE = PAR_MONDE * 2;
const IMAGES_CARTE = 4;
/** Hauteurs des étapes sur chaque image : le chemin passe dans les parties dégagées. */
const HAUTEURS = [0.56, 0.45, 0.42, 0.57];
const X = (k: number): number => (k + 0.5) / PAR_IMAGE;

export const etoile = (pleine: boolean): string =>
  `<svg class="etoile${pleine ? '' : ' vide'}" viewBox="0 0 11 11" shape-rendering="crispEdges" aria-hidden="true"><path class="bord" d="M5 0h1v2h1v2h4v1h-1v1h-1v1h-1v1h1v3h-2v-1h-3v1h-2v-3h1v-1h-1v-1h-1v-1h-1v-1h4v-2h1z"/><path d="M5 2h1v2h1v1h2v1h-1v1h-1v2h1v1h-1v-1h-3v1h-1v-1h1v-2h-1v-1h-1v-1h2v-1h1z"/></svg>`;
export const piece = '<i class="piece" aria-hidden="true"></i>';

function etape(n: number, p: Progression): string {
  const k = (n - 1) % PAR_IMAGE;
  const ici = n === p.niveau;
  const gagnees = p.etoiles[n] ?? 0;
  const chef = creerNiveau(n).chef && !ici;
  return `<button type="button" class="etape${ici ? ' ici' : ''}" data-n="${n}" data-x="${X(k) * 100}"
    data-y="${HAUTEURS[k]! * 100}" aria-label="${MOTS.niveau(n)}" ${n > p.niveau ? 'disabled' : ''}>
    ${ici ? `<img class="debout" src="${adresse('heros/grand-popcorn-calme')}" alt="" />` : ''}
    ${chef ? `<img class="debout chef" src="${adresse('renards/grand-chef')}" alt="" />` : ''}
    <b>${n}</b>
    ${gagnees ? `<span class="gains">${[1, 2, 3].map((e) => etoile(e <= gagnees)).join('')}</span>` : ''}
  </button>`;
}
/** Les pointillés du chemin, d'un bord à l'autre de l'image. */
function sentier(): string {
  const y = (x: number): number => {
    // Une courbe douce qui passe par les étapes et se raccorde à l'image voisine.
    const f = x * PAR_IMAGE - 0.5;
    const i = Math.floor(f);
    const u = (1 - Math.cos((f - i) * Math.PI)) / 2;
    const h = (j: number): number => HAUTEURS[(j + PAR_IMAGE) % PAR_IMAGE]!;
    return h(i) * (1 - u) + h(i + 1) * u;
  };
  return Array.from({ length: 24 }, (_, i) => {
    const x = (i + 0.5) / 24;
    return `<i class="pas" data-x="${x * 100}" data-y="${y(x) * 100}"></i>`;
  }).join('');
}
export function dessinerCarte(ou: HTMLElement, p: Progression, lancer: (n: number) => void): void {
  const tours = Math.floor((p.niveau - 1) / PAR_IMAGE) + 3;
  ou.innerHTML = `<div class="mondes">${Array.from(
    { length: tours },
    (_, i) => `<section class="terre">
      <img class="paysage" src="${adresse(`carte/${((i % IMAGES_CARTE) + 1) as 1 | 2 | 3 | 4}`)}" alt="" />
      ${sentier()}${Array.from({ length: PAR_IMAGE }, (_, k) => etape(i * PAR_IMAGE + k + 1, p)).join('')}
    </section>`,
  ).join('')}</div>`;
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
  const terre = ici?.closest<HTMLElement>('.terre');
  if (ici && terre) ou.scrollLeft = terre.offsetLeft + ici.offsetLeft - ou.clientWidth * ICI;
}

/** La base telle qu'elle sera au prochain combat, avec son équipe. */
export function dessinerBase(toile: HTMLCanvasElement, img: Images, p: Progression): void {
  const plan = creerNiveau(p.niveau, p.ameliorations).bases[0];
  let id = 0;
  const { blocs, canon } = construire(0, plan, new Hasard(p.niveau * 9176 + 41), () => id++);
  const l = plan.colonnes + 1.6;
  const h = plan.hauteur + 3.6;
  // Les grands dessins des blocs font 112 pixels.
  const t = 56;
  toile.width = Math.round(l * t);
  toile.height = Math.round(h * t);
  const ctx = toile.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  const x0 = Math.min(...blocs.map((b) => b.x));
  const sol = Math.max(...blocs.map((b) => b.y)) + BLOC;
  const X0 = (x: number): number => ((x - x0) / BLOC + 0.3) * t;
  const Y0 = (y: number): number => toile.height - ((sol - y) / BLOC) * t;
  const noms = { toit: 'toit-bleu' } as Record<string, string>;
  for (const b of blocs)
    ctx.drawImage(
      img(`blocs/grand-${noms[b.matiere] ?? b.matiere}` as NomImage),
      X0(b.x),
      Y0(b.y),
      t,
      t,
    );
  const { amis } = places(plan);
  p.equipe.forEach((q, i) => {
    const im = img(`heros/grand-${q}-joie`);
    const g = (t * 1.75) / im.height;
    const x = X0(x0 + (amis[i % 2]! + 0.5) * BLOC);
    ctx.drawImage(
      im,
      x - (im.width * g) / 2,
      Y0(canon.y) - im.height * g + 3,
      im.width * g,
      im.height * g,
    );
  });
  const tube = img(`canons/tube-${Math.min(2, Math.ceil(p.ameliorations.canon / 2)) + 1}`);
  const g = (t * 1.9) / tube.width;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(X0(canon.x), Y0(canon.y) - t * 0.62);
  ctx.rotate(-0.55);
  ctx.drawImage(
    tube,
    -tube.width * g * 0.36,
    (-tube.height * g) / 2,
    tube.width * g,
    tube.height * g,
  );
  ctx.restore();
  const roue = (r: number, c: string): void => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(X0(canon.x), Y0(canon.y) - t * 0.3, r * t, 0, 7);
    ctx.fill();
  };
  roue(0.32, '#34201e');
  roue(0.25, '#c98a4b');
  roue(0.09, '#ffd23f');
}

export function dessinerAchats(ou: HTMLElement, p: Progression): void {
  ou.innerHTML = (Object.keys(AMELIORATIONS) as Amelioration[])
    .map((q) => {
      const prix = prixDe(p.ameliorations, q);
      const niveau = p.ameliorations[q];
      const points = Array.from(
        { length: AMELIORATIONS[q].max },
        (_, i) => `<i class="${i < niveau ? 'fait' : ''}"></i>`,
      ).join('');
      const cher = prix !== null && prix > p.pieces;
      return `<button type="button" class="achat${cher ? ' cher' : ''}" data-achat="${q}" ${prix === null || cher ? 'disabled' : ''}>
        <img src="${adresse(ACHATS[q].image)}" alt="" />
        <span class="nom">${ACHATS[q].titre}<span class="points">${points}</span></span>
        <span class="prix">${prix === null ? icone('coche') : `${piece}${prix}`}</span>
      </button>`;
    })
    .join('');
}
export function dessinerEquipe(ou: HTMLElement, equipe: readonly Heros[]): void {
  ou.innerHTML = HEROS.map(
    (q) => `<button type="button" class="ami" data-ami="${q}" aria-pressed="${equipe.includes(q)}"
      aria-label="${EQUIPE[q].titre}. ${EQUIPE[q].texte}"><img src="${adresse(EQUIPE[q].image)}" alt="" />${equipe.includes(q) ? icone('coche') : ''}</button>`,
  ).join('');
}
