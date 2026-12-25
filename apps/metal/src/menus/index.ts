import { MEDAILLES_METAL, NIVEAUX_METAL } from '@foliii/protocol';
import type { MedailleMetal, NiveauMetal, PartieMetal } from '@foliii/protocol';
import { remplir, t, traduire, traduireListe } from '@foliii/langues';
import type { Heros, Monde } from '../regles';
import { estOuvert, FORCES, MONDES, niveauActuel, NIVEAUX, scoreTotal } from '../regles';

/**
 * Le contenu des menus, en HTML. Tout vient du jeu (noms fixes, nombres) : aucun texte écrit par
 * un joueur n'arrive ici.
 */
const IMAGES = import.meta.glob<string>('./images/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export const image = (nom: string): string => IMAGES[`./images/${nom}.webp`] ?? '';
const img = (nom: string, classe = ''): string =>
  `<img src="${image(nom)}" alt="" class="${classe}" />`;

export const NOMS: Record<Heros, string> = {
  popcorn: 'POPCORN',
  chocolat: 'CHOCOLAT',
  mimou: 'MIMOU',
  poupi: 'POUPI',
};
export const ARMES: Record<Heros, string> = traduire({
  popcorn: 'Mitraillette à popcorn, double saut',
  chocolat: 'Lance-roquettes, encaisse tout',
  mimou: 'Brûle tout de près. Saut deux fois : elle fonce !',
  poupi: 'Gèle et grimpe dessus. Saut deux fois : il glisse !',
});
/** Comment gagner un héros encore caché. */
export const A_GAGNER: Partial<Record<Heros, string>> = traduire({
  mimou: 'Bats le Roi Citrouille au volcan, et Mimou te rejoint !',
  poupi: 'Bats l’Empereur Chou dans l’espace, et Poupi te rejoint !',
});
export const LIEUX: Record<NiveauMetal, string> = traduire({
  potager: 'POTAGER',
  serre: 'SERRE',
  grotte: 'GROTTE',
  frigo: 'FRIGO',
  volcan: 'VOLCAN',
  train: 'TRAIN',
  pirates: 'PIRATES',
  marais: 'MARAIS',
  usine: 'USINE',
  ciel: 'CIEL',
  espace: 'ESPACE',
});
/** Ce qui attend dans chaque niveau, et la citrouille de celui qui bat son boss. */
const NIVEAU: Partial<Record<NiveauMetal, { phrase: string; fini: string }>> = traduire({
  potager: {
    phrase: 'Le jardin hanté. Un tank-patate garde la sortie.',
    fini: 'Tank en purée',
  },
  serre: {
    phrase: 'La serre brûle, les vitres cassent, et Brocolosse a faim.',
    fini: 'Brocoli en gratin',
  },
  grotte: {
    phrase: 'La mine sous les racines. Le Baron Betterave y creuse, et il déteste le bruit.',
    fini: 'Betterave au vinaigre',
  },
  frigo: {
    phrase: 'Le supermarché gelé. Ça glisse, ça souffle, et le Grand Frigo a un petit creux.',
    fini: 'Frigo dégivré',
  },
  volcan: {
    phrase: 'Le volcan est branché sur les amplis. Le Roi Citrouille t’attend tout en haut.',
    fini: 'Roi en soupe',
  },
  train: {
    phrase: 'Le train fou file dans le désert. Cours sur les toits, et baisse les oreilles !',
    fini: 'Loco-patate en frites',
  },
  pirates: {
    phrase: 'Des pirates ont volé tout le maïs ! Saute de pont en pont, et gare au crochet.',
    fini: 'Poireau en vinaigrette',
  },
  marais: {
    phrase: 'Il fait noir, ça remue sous la terre, et un ail géant ne trouve pas le sommeil.',
    fini: 'Fantôme en aïoli',
  },
  usine: {
    phrase: 'Le sol roule, le plafond tape, la soupe bout. Et le Méga-Mixeur a toujours soif.',
    fini: 'Mixeur débranché',
  },
  ciel: {
    phrase:
      'Une forteresse qui vole, du vent dans les oreilles, et un petit avion rouge sans pilote…',
    fini: 'Artichaut effeuillé',
  },
  espace: {
    phrase: 'Ici tu pèses deux fois moins lourd. Saute très haut : l’Empereur Chou attend au bout.',
    fini: 'Chou en salade',
  },
});

export const nombre = (n: number): string => n.toLocaleString('fr-CH').replace(/[^\d]/g, ' ');
/** 135 min → 2:15 */
const duree = (secondes: number): string => {
  const min = Math.floor(secondes / 60);
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
};

export function htmlParties(liste: (PartieMetal | null)[], choisie: string | null): string {
  return liste
    .map((p, i) => {
      if (!p)
        return `<div class="fiche"><button class="cadre vide" type="button" data-fait="nouvelle"
          data-place="${i}"><span class="plus"></span>${t('NOUVELLE')}</button></div>`;
      const niveau = niveauActuel(p);
      const rang = NIVEAUX_METAL.indexOf(niveau) + 1;
      return `<div class="fiche">
        <button class="cadre" type="button" data-partie="${p.id}" aria-pressed="${p.id === choisie}">
          ${img(`portrait-${p.heros}`, 'portrait')}
          <strong>${NOMS[p.heros]}</strong>
          ${img(`vue-${niveau}`, 'vue')}
          <span class="chiffres">
            <span aria-label="${t('Niveau {n}', { n: rang })}">${img('drapeau')}${rang}</span>
            <span aria-label="${t('Score')} ${scoreTotal(p)}">${img('etoile')}${nombre(scoreTotal(p))}</span>
            <span aria-label="${t('Temps de jeu')} ${duree(p.joue)}">${img('horloge')}${duree(p.joue)}</span>
          </span>
        </button>
        <button class="petit poubelle" type="button" data-jeter="${p.id}"
          aria-label="${t('Effacer la partie de {nom}', { nom: NOMS[p.heros] })}">${img('poubelle')}</button>
      </div>`;
    })
    .join('');
}

/** Un héros à gagner reste une ombre ; le toucher dit comment le débloquer. */
export function htmlHeros(choisi: Heros, ouvert: (h: Heros) => boolean): string {
  return (Object.keys(NOMS) as Heros[])
    .map((h) => {
      const libre = ouvert(h);
      return `<button class="cadre ${libre ? '' : 'ferme'}" type="button" data-heros="${h}"
        aria-pressed="${h === choisi}" ${libre ? '' : `aria-label="${remplir(t('{nom}, à débloquer'), { nom: NOMS[h] })}"`}>
        ${img(`${libre ? 'portrait' : 'ombre'}-${h}`, 'portrait')}
        <strong>${NOMS[h]}</strong></button>`;
    })
    .join('');
}

export function htmlForces(heros: Heros): string {
  const noms = traduire({ vie: 'Vie', vitesse: 'Vitesse', force: 'Force' });
  return (Object.keys(noms) as (keyof typeof noms)[])
    .map((f) => {
      const n = FORCES[heros][f];
      const cases = [1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? 'pleine' : ''}"></i>`);
      return `<div><dt>${img(f)}<span class="cache">${noms[f]}</span></dt>
        <dd role="img" aria-label="${t('{n} sur {total}', { n, total: 5 })}">${cases.join('')}</dd></div>`;
    })
    .join('');
}

const citrouilles = (gagnees: readonly MedailleMetal[]): string =>
  MEDAILLES_METAL.map((m) => img(gagnees.includes(m) ? 'citrouille' : 'citrouille-eteinte')).join(
    '',
  );

/** Une page de la carte par monde. */
export const htmlMondes = (vu: number): string =>
  MONDES.map(
    (_, i) => `<button class="plaque ${i === vu ? 'feu' : ''}" type="button" data-monde="${i}"
      aria-current="${i === vu}">${t('MONDE {n}', { n: i + 1 })}</button>`,
  ).join('');

export function htmlNiveaux(partie: PartieMetal, choisi: NiveauMetal, monde: number): string {
  return MONDES[monde]!.map((n) => {
    const ouvert = estOuvert(partie, n);
    const gagnees = partie.niveaux[n]?.medailles ?? [];
    const dedans = ouvert && n === choisi ? img(`tete-${partie.heros}`, 'tete') : '';
    return `<button class="niveau ${n}" type="button" data-niveau="${n}"
        aria-pressed="${n === choisi}" ${ouvert ? '' : 'disabled'}>
      <span class="rond">${ouvert ? dedans : img('cadenas', 'cadenas')}</span>
      <strong>${LIEUX[n]}</strong>
      <span class="citrouilles" ${ouvert ? `role="img" aria-label="${t('{n} citrouilles sur 3', { n: gagnees.length })}"` : ''}>
        ${ouvert ? citrouilles(gagnees) : n in NIVEAUX ? '' : t('Bientôt')}</span>
    </button>`;
  }).join('');
}

export function phraseCarte(partie: PartieMetal, niveau: NiveauMetal): string {
  if (!estOuvert(partie, niveau)) return t('Finis le monde d’avant pour ouvrir celui-ci.');
  if (partie.enCours?.niveau === niveau)
    return t('Ton héros t’attend au dernier point de reprise.');
  const finis = partie.niveaux[niveau];
  if (!finis?.score) return NIVEAU[niveau]?.phrase ?? '';
  return t('Record : {n}', { n: nombre(finis.score) });
}

/** L'aide : une image à toucher par sujet. Le texte du premier dépend des commandes utilisées. */
const AIDE: readonly { image: string; titre: string; texte?: string }[] = traduireListe([
  { image: 'tete-popcorn', titre: 'Commandes' },
  {
    image: 'vie',
    titre: 'Vie',
    texte: 'Les légumes écrasés lâchent parfois une carotte. Croque-la : elle soigne.',
  },
  {
    image: 'vitesse',
    titre: 'Solo',
    texte: 'Tape des légumes pour charger ta guitare. Pleine, elle fait tout sauter autour de toi.',
  },
  {
    image: 'engrenage',
    titre: 'Écrous d’or',
    texte: 'Ramasse-les : ton arme tape plus fort. Enchaîne, car la jauge se vide toute seule !',
  },
  {
    image: 'drapeau',
    titre: 'Reprise',
    texte: 'Tu tombes ? Tu repars du dernier point de reprise. Quitter ne le fait pas perdre.',
  },
  {
    image: 'citrouille',
    titre: 'Citrouilles',
    texte: 'Trois par niveau : le finir, ne jamais tomber, écraser assez de légumes.',
  },
  {
    image: 'arme-pois',
    titre: 'Mission',
    texte: 'Une par jour, en haut de la carte. Réussie, tu commences un niveau avec une arme rare.',
  },
  {
    image: 'force',
    titre: 'Boss',
    texte: 'Un nouveau boss battu, et ton arme devient plus forte pour toujours.',
  },
]);
export function htmlLecon(k: number, commandes: string): string {
  const { image: dessin, titre, texte } = AIDE[k]!;
  return `${img(dessin)}<h2>${titre}</h2><p>${texte ?? commandes}</p>`;
}
export const htmlSujets = (k: number): string =>
  AIDE.map(
    (a, i) => `<button class="cadre" type="button" data-sujet="${i}" aria-label="${a.titre}"
      aria-pressed="${i === k}">${img(a.image)}</button>`,
  ).join('');

/** Pause : ce qu'il faut faire dans ce niveau. */
export const htmlRappel = (niveau: NiveauMetal): string =>
  `${img(`vue-${niveau}`)}<p>${NIVEAU[niveau]?.phrase ?? ''}</p>`;

export function htmlMedailles(m: Monde, gagnees: readonly MedailleMetal[]): string {
  const { id, medaille } = m.niveau;
  const noms: Record<MedailleMetal, string> = {
    fini: NIVEAU[id]?.fini ?? t('Niveau fini'),
    sansChute: t('Zéro chute'),
    legumes: t('{n} légumes', { n: medaille }),
  };
  return MEDAILLES_METAL.map((quoi) => {
    const oui = gagnees.includes(quoi);
    return `<li class="${oui ? 'gagnee' : ''}">
      <img src="${image(oui ? 'citrouille' : 'citrouille-eteinte')}" alt="${oui ? t('Gagnée') : t('Pas encore')} : " />
      ${noms[quoi]}</li>`;
  }).join('');
}

/** Un moment de l'histoire, au lieu de l'arme, quand son boss tombe pour la première fois. */
export const FINS: Partial<Record<NiveauMetal, string>> = traduire({
  volcan: 'Le Roi est cuit, et Mimou rejoint tes héros ! Au loin, un train siffle…',
  ciel: 'Le ciel est à nous ! Mais tout là-haut, une base spatiale clignote…',
  espace: 'Le foin est sauvé, et Poupi rejoint tes héros ! Toute la galaxie chante du metal.',
});

const GROS_COUPS: Record<Heros, string> = traduire({
  popcorn: 'Nouveau : du popcorn géant au caramel !',
  chocolat: 'Nouveau : une roquette géante tous les 3 tirs !',
  mimou: 'Nouveau : des flammes géantes !',
  poupi: 'Nouveau : une boule géante qui roule sur tout le monde !',
});

/** Ce que gagne le héros quand il bat un boss pour la première fois. */
export const phraseArme = (heros: Heros, force: number): string =>
  force > 1 ? t('Ton arme tire encore plus de gros coups !') : GROS_COUPS[heros];

export function htmlBilan(m: Monde): string {
  const s = Math.round(m.t / 60);
  const lignes = [
    [t('Score'), nombre(m.score)],
    [t('Légumes'), nombre(m.legumes)],
    [t('Temps'), `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`],
  ];
  return lignes.map(([nom, v]) => `<div><dt>${nom}</dt><dd>${v}</dd></div>`).join('');
}
