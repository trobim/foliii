import { icone } from '@foliii/navigateur';
import { adresse, type Images, type NomImage } from './images';
import { COULEURS, dessinerDrapeau, habillerBloc, teinter } from './jeu/chateau';
import {
  AMELIORATIONS,
  BLOC,
  HABILLAGES,
  Hasard,
  HEROS,
  OBUS_DES,
  PAR_MONDE,
  PRIX_STYLES,
  PV,
  RAYONS,
  SOL,
  SORTES,
  construire,
  creerNiveau,
  hauteurDe,
  places,
  prixDe,
  prixStyle,
  type Amelioration,
  type Habillage,
  type Heros,
  type Progression,
  type Sorte,
  type Style,
} from './regles';
import {
  ACHATS,
  BOUTIQUE,
  EFFETS,
  ENTRAINEMENT,
  EQUIPE,
  HABILLAGES_DITS,
  MOTS,
  OBUS_DITS,
  RAYONS_DITS,
  type Carton,
  type Rayon,
} from './textes';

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

/** La base telle qu'elle sera au prochain combat, avec son équipe. `style` : à l'essai. */
export function dessinerBase(
  toile: HTMLCanvasElement,
  img: Images,
  p: Progression,
  style: Style = p.style,
): void {
  // Ici, le château est toujours debout sur son sol.
  const debout = { ...creerNiveau(p.niveau, p.ameliorations), special: undefined };
  const plan = debout.bases[0];
  let id = 0;
  const { blocs, canons } = construire(0, debout, new Hasard(p.niveau * 9176 + 41), () => id++);
  const cave = Math.min(2, plan.cave ?? 0);
  const l = plan.colonnes + 1.6;
  const h = hauteurDe(plan, 0) + cave + 2.6;
  // Les grands dessins des blocs font 112 pixels.
  const t = 56;
  toile.width = Math.round(l * t);
  toile.height = Math.round(h * t);
  const ctx = toile.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  const x0 = Math.min(...blocs.map((b) => b.x));
  const X0 = (x: number): number => ((x - x0) / BLOC + 0.3) * t;
  const Y0 = (y: number): number => toile.height - (cave + (SOL - y) / BLOC) * t;
  if (cave) {
    const droite = X0(x0 + plan.colonnes * BLOC) + 0.3 * t;
    ctx.fillStyle = '#7a4e2c';
    ctx.beginPath();
    ctx.roundRect(0, Y0(SOL), droite, cave * t, [0, 0, 14, 14]);
    ctx.fill();
    ctx.fillStyle = '#6fb53a';
    ctx.fillRect(0, Y0(SOL) - 4, droite, 9);
  }
  const noms = { toit: 'toit-bleu' } as Record<string, string>;
  for (const b of blocs) {
    const im = img(`blocs/grand-${noms[b.matiere] ?? b.matiere}` as NomImage);
    ctx.drawImage(habillerBloc(im, b.matiere, style), X0(b.x), Y0(b.y), t, t);
    if (b.matiere === 'toit')
      dessinerDrapeau(ctx, X0(b.x) + t / 2, Y0(b.y) + 6, style.drapeau, 2.5);
  }
  const { amis } = places(plan);
  p.equipe.forEach((q, i) => {
    const im = img(`heros/grand-${q}-joie`);
    const g = (t * 1.75) / im.height;
    const colonne = amis[i % 2]!;
    const x = X0(x0 + (colonne + 0.5) * BLOC);
    ctx.drawImage(
      im,
      x - (im.width * g) / 2,
      Y0(SOL - hauteurDe(plan, colonne) * BLOC) - im.height * g + 3,
      im.width * g,
      im.height * g,
    );
  });
  const n = Math.min(2, Math.ceil(p.ameliorations.canon / 2)) + 1;
  const tube = teinter(img(`canons/tube-${n}`), COULEURS.canon[style.canon] ?? null);
  const g = (t * 1.9) / tube.width;
  for (const canon of canons) {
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
}

// --- La boutique ----------------------------------------------------------------------------------

/** Ce que le joueur regarde : un premier toucher explique, le suivant achète. */
export type Regard = { quoi: Amelioration } | { habillage: Habillage; n: number } | null;

export function dessinerRayons(ou: HTMLElement, ici: Rayon): void {
  ou.innerHTML = (Object.keys(RAYONS_DITS) as Rayon[])
    .map(
      (r) => `<button type="button" data-rayon="${r}" aria-pressed="${r === ici}"
        aria-label="${RAYONS_DITS[r].titre}"><img src="${adresse(RAYONS_DITS[r].image)}" alt="" /></button>`,
    )
    .join('');
}
const prixEcrit = (prix: number | null): string =>
  `<span class="prix">${prix === null ? icone('coche') : `${piece}${prix}`}</span>`;
/** Des cases quand il y a une fin, un numéro sinon. */
function avancee(p: Progression, q: Amelioration): string {
  // Le premier canon est offert.
  const plus = q === 'canons' ? 1 : 0;
  const max = AMELIORATIONS[q].max + plus;
  const n = p.ameliorations[q] + plus;
  if (max > 8) return `<span class="rang">${MOTS.niveau(n + 1)}</span>`;
  return `<span class="points">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'fait' : ''}"></i>`).join('')}</span>`;
}
const vu = (r: Regard, q: Amelioration): boolean => r !== null && 'quoi' in r && r.quoi === q;

function tuile(
  p: Progression,
  q: Amelioration,
  regard: Regard,
  carton: Carton,
  nom: boolean,
): string {
  const prix = prixDe(p.ameliorations, q);
  const etat = prix === null ? ' fini' : prix > p.pieces ? ' cher' : '';
  return `<button type="button" class="achat${etat}" data-achat="${q}" aria-pressed="${vu(regard, q)}" aria-label="${carton.titre}">
    <img src="${adresse(carton.image)}" alt="" />
    <span class="nom">${nom ? carton.titre : ''}${avancee(p, q)}</span>${prixEcrit(prix)}
  </button>`;
}
function amis(p: Progression, regard: Regard): string {
  return HEROS.map((q) => {
    const prix = prixDe(p.ameliorations, q);
    const { titre, image, texte } = EQUIPE[q];
    const choisi = p.equipe.includes(q);
    return `<div class="copain${choisi ? ' choisi' : ''}">
      <button type="button" class="ami" data-ami="${q}" aria-pressed="${choisi}" aria-label="${titre}. ${texte}"><img src="${adresse(image)}" alt="" />${choisi ? icone('coche') : ''}</button>
      ${avancee(p, q)}
      <button type="button" class="achat${prix === null ? ' fini' : prix > p.pieces ? ' cher' : ''}" data-achat="${q}" aria-pressed="${vu(regard, q)}" aria-label="${BOUTIQUE.entrainer(titre)}">${prixEcrit(prix)}</button>
    </div>`;
  }).join('');
}
/** Un échantillon de chaque couleur, dessiné comme dans le jeu. */
function echantillon(c: HTMLCanvasElement, img: Images, h: Habillage, n: number): void {
  const ctx = c.getContext('2d')!;
  if (h === 'drapeau') {
    [c.width, c.height] = [20, 22];
    dessinerDrapeau(ctx, 3, 20, n);
    return;
  }
  const im =
    h === 'toit'
      ? teinter(img('blocs/grand-toit-bleu'), COULEURS.toit[n] ?? null)
      : h === 'murs'
        ? teinter(img('blocs/grand-pierre'), COULEURS.murs[n] ?? null, true)
        : teinter(img('canons/grand-tube'), COULEURS.canon[n] ?? null);
  [c.width, c.height] = [im.width, im.height];
  ctx.drawImage(im, 0, 0);
}
function styles(p: Progression, regard: Regard): string {
  return HABILLAGES.map((h) => {
    const choix = PRIX_STYLES.map((_, n) => {
      const prix = prixStyle(p, h, n);
      const porte = p.style[h] === n;
      const essaye = regard !== null && 'n' in regard && regard.habillage === h && regard.n === n;
      return `<button type="button" class="habit${porte ? ' porte' : ''}${prix > p.pieces ? ' cher' : ''}" data-habit="${h}" data-n="${n}" aria-pressed="${porte || essaye}" aria-label="${BOUTIQUE.choix(HABILLAGES_DITS[h], n + 1)}"><canvas></canvas>${porte ? icone('coche') : prix ? prixEcrit(prix) : ''}</button>`;
    }).join('');
    return `<div class="habits"><span>${HABILLAGES_DITS[h]}</span>${choix}</div>`;
  }).join('');
}
export function dessinerAchats(
  ou: HTMLElement,
  img: Images,
  p: Progression,
  rayon: Rayon,
  regard: Regard,
): void {
  ou.className = rayon;
  if (rayon === 'equipe') ou.innerHTML = amis(p, regard);
  else if (rayon === 'style') {
    ou.innerHTML = styles(p, regard);
    for (const b of ou.querySelectorAll<HTMLElement>('[data-habit]'))
      echantillon(
        b.querySelector('canvas')!,
        img,
        b.dataset.habit as Habillage,
        Number(b.dataset.n),
      );
  } else if (rayon === 'obus')
    ou.innerHTML = SORTES.filter((s) => OBUS_DES[s] <= Math.max(1, p.niveau))
      .map((s) => tuile(p, s, regard, OBUS_DITS[s], false))
      .join('');
  else ou.innerHTML = RAYONS[rayon].map((q) => tuile(p, q, regard, ACHATS[q], true)).join('');
}
/** Tous les blocs, du plus tendre au plus dur, et les coups que chacun encaisse. */
const solidites = (): string =>
  `<span class="solidites">${(['foin', 'bois', 'pierre', 'metal', 'or', 'cristal'] as const)
    .map((m) => `<span><img src="${adresse(`blocs/grand-${m}`)}" alt="" />${PV[m]}</span>`)
    .join('')}</span>`;
/** La phrase sous la boutique : ce que fait ce qu'on regarde, et s'il se paie. */
export function expliquerRayon(p: Progression, rayon: Rayon, regard: Regard): string {
  const suite = (prix: number | null): string =>
    !prix ? '' : ` <i>${prix > p.pieces ? BOUTIQUE.cher : BOUTIQUE.encore}</i>`;
  if (rayon === 'style')
    return regard && 'n' in regard && prixStyle(p, regard.habillage, regard.n)
      ? `<b>${HABILLAGES_DITS[regard.habillage]}</b>${suite(prixStyle(p, regard.habillage, regard.n))}`
      : BOUTIQUE.style;
  if (!regard || !('quoi' in regard)) {
    const ami = rayon === 'equipe' ? p.equipe[p.equipe.length - 1] : undefined;
    return ami ? `<b>${EQUIPE[ami].titre}</b> ${EQUIPE[ami].texte}` : BOUTIQUE.touche;
  }
  const { quoi } = regard;
  const [titre, texte] =
    quoi in ENTRAINEMENT
      ? [EQUIPE[quoi as Heros].titre, ENTRAINEMENT[quoi as Heros]]
      : quoi in EFFETS
        ? [OBUS_DITS[quoi as Sorte].titre, EFFETS[quoi as Sorte]]
        : [ACHATS[quoi as keyof typeof ACHATS].titre, ACHATS[quoi as keyof typeof ACHATS].texte];
  const dehors = quoi in ENTRAINEMENT && !p.equipe.includes(quoi as Heros);
  const equiper = dehors ? ` ${BOUTIQUE.equiper(titre)}` : '';
  const blocs = quoi === 'murs' ? solidites() : '';
  return `<b>${titre}</b> ${texte}${equiper}${suite(prixDe(p.ameliorations, quoi))}${blocs}`;
}
