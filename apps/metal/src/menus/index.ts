import { DIFFICULTES_METAL, MEDAILLES_METAL } from '@foliii/protocol';
import type { DifficulteMetal, MedailleMetal, NiveauMetal, PartieMetal } from '@foliii/protocol';
import { remplir, t, traduire } from '@foliii/langues';
import type { Heros, Monde, Note } from '../regles';
import {
  bilanMonde,
  bossNouveau,
  bossRestants,
  commence,
  difficulteDe,
  estOuvert,
  FORCES,
  MONDES,
  ORDRE,
  mondeDe,
  niveauActuel,
  NIVEAUX,
  noteNiveau,
  scoreTotal,
} from '../regles';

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
  recif: 'RECIF',
  algues: 'ALGUES',
  crique: 'CRIQUE',
  epave: 'EPAVE',
  courants: 'COURANTS',
  port: 'PORT',
  abysses: 'ABYSSES',
  palais: 'PALAIS',
  fougeres: 'FOUGERES',
  nids: 'NIDS',
  cascade: 'CASCADE',
  geysers: 'GEYSERS',
  cavalcade: 'CAVALCADE',
  falaise: 'FALAISE',
  goudron: 'GOUDRON',
  cratere: 'CRATERE',
  ruelle: 'RUELLE',
  toits: 'TOITS',
  marche: 'MARCHE',
  metro: 'METRO',
  autoroute: 'AUTOROUTE',
  atelier: 'ATELIER',
  tour: 'TOUR',
  gratteciel: 'GRATTE-CIEL',
  dunes: 'DUNES',
  oasis: 'OASIS',
  souk: 'SOUK',
  temple: 'TEMPLE',
  tombeau: 'TOMBEAU',
  fleuve: 'FLEUVE',
  tresor: 'TRESOR',
  pyramide: 'PYRAMIDE',
  pontlevis: 'PONT-LEVIS',
  foret: 'FORET',
  cuisines: 'CUISINES',
  cachots: 'CACHOTS',
  sortileges: 'MAGIE',
  remparts: 'REMPARTS',
  banquet: 'BANQUET',
  donjon: 'DONJON',
  autos: 'AUTOS',
  stands: 'STANDS',
  manoir: 'MANOIR',
  roue: 'ROUE',
  miroirs: 'MIROIRS',
  montagnes: 'RAILS',
  voyance: 'ROULOTTE',
  chapiteau: 'CIRQUE',
  grange: 'GRANGE',
  cave: 'CAVE',
  cuisine: 'CUISINE',
  ski: 'SKI',
  western: 'WESTERN',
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
  grange: {
    phrase: 'La grange est en bazar. Le foin a des yeux, et un poivron a pris le tracteur.',
    fini: 'Poivron labouré',
  },
  cave: {
    phrase: 'La cave est toute noire. Une vieille patate y dort depuis dix ans… enfin, dormait.',
    fini: 'Patate épluchée',
  },
  cuisine: {
    phrase: 'La cuisine, en pleine nuit. Tout est géant, et la laitue tourne à fond.',
    fini: 'Laitue essorée',
  },
  western: {
    phrase: 'Le western. Le shérif est parti, et Jalapeño dégaine avant de dire bonjour.',
    fini: 'Jalapeño à l’ombre',
  },
  ski: {
    phrase: 'La piste de ski. Ça glisse, ça souffle, et un yéti pousse derrière le sapin.',
    fini: 'Yéti décongelé',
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
  recif: {
    phrase: 'Tout le monde à l’eau ! Tape sur SAUT pour nager, autant que tu veux.',
    fini: 'Artichaut vinaigrette',
  },
  algues: {
    phrase: 'Une forêt toute verte. Les petits choux endormis, on ne les réveille pas.',
    fini: 'Daikon râpé',
  },
  crique: {
    phrase: 'Des perles partout ! Leur roi a une couronne, dix pattes et très mauvais caractère.',
    fini: 'Crabe à la vapeur',
  },
  epave: {
    phrase: 'Un bateau de concert coulé en plein rappel. Il fait noir, et le plafond tombe.',
    fini: 'Rutabaga rôti',
  },
  courants: {
    phrase: 'L’eau pousse, l’eau tire. Heureusement, un petit sous-marin jaune t’attend.',
    fini: 'Caviar d’aubergine',
  },
  port: {
    phrase: 'Les grenades pleuvent. Le Commandant Courgette ne laisse passer personne.',
    fini: 'Courgette farcie',
  },
  abysses: {
    phrase: 'Tout au fond, plus de soleil. Suis les lueurs, sauf celles qui ont des dents.',
    fini: 'Céleri rémoulade',
  },
  palais: {
    phrase: 'Le Kraken-Fenouil a huit bras et une seule envie : te goûter.',
    fini: 'Fenouil braisé',
  },
  fougeres: {
    phrase:
      'Tu tombes dans un œuf, et te voilà il y a très, très longtemps. Les raptors sont verts et pressés.',
    fini: 'Raptors en purée',
  },
  nids: {
    phrase:
      'Des œufs partout. S’ils craquent, recule : il y a une carotte de mauvaise humeur dedans.',
    fini: 'Omelette de carottes',
  },
  cascade: {
    phrase:
      'Saute de pierre en pierre au pied des cascades. Derrière l’eau, un gros chou à trois cornes gratte la terre.',
    fini: 'Chou farci',
  },
  geysers: {
    phrase:
      'L’eau bleue te lance en l’air, le feu orange te grille les moustaches. Ne te trompe pas !',
    fini: 'Légumes vapeur',
  },
  cavalcade: {
    phrase: 'Un petit dinosaure t’attend avec une selle. Accroche-toi, il ne sait pas freiner !',
    fini: 'Meilleur cavalier',
  },
  falaise: {
    phrase:
      'Tout en haut des falaises, le vent souffle et des laitues volent. Leur Reine a vu ton casque.',
    fini: 'Salade de Reine',
  },
  goudron: {
    phrase:
      'La nuit tombe, le goudron colle aux pattes, et l’ambre brille. Quelqu’un ronfle là-dessous.',
    fini: 'Pattes toutes propres',
  },
  cratere: {
    phrase: 'Des étoiles tombent, la lave court, et le Cornichon-Rex a faim. Vise la bouche !',
    fini: 'Rex au vinaigre',
  },
  ruelle: {
    phrase: 'Des néons, de la pluie, et des asperges ninjas dans l’ombre. Leur maître t’observe.',
    fini: 'Asperge en botte',
  },
  toits: {
    phrase: 'Saute de toit en toit ! Si un hélico tremble au-dessus de toi, bouge vite.',
    fini: 'Chou haché',
  },
  marche: {
    phrase: 'Au marché de nuit, tout le monde fait du skate. Au bout, un sumo a très faim.',
    fini: 'Oignon caramélisé',
  },
  metro: {
    phrase: 'Il fait noir, et le courant passe par moments. Attention à la fermeture des portes !',
    fini: 'Petits pois en gare',
  },
  autoroute: {
    phrase: 'Une moto t’attend, le plein est fait. Le Dragster-Carotte veut faire la course.',
    fini: 'Carotte sans permis',
  },
  atelier: {
    phrase: 'L’usine de robots tourne jour et nuit. Quelque chose marche au plafond…',
    fini: 'Radis débranché',
  },
  tour: {
    phrase: 'Un concert tout en haut de la tour ! DJ Chou-Fleur monte le son, garde le rythme.',
    fini: 'Meilleur danseur',
  },
  gratteciel: {
    phrase: 'Le dernier toit, dans le vent. Un petit chou conduit un très gros robot.',
    fini: 'Robot en compote',
  },
  dunes: {
    phrase: 'Du sable partout, même dans la fourrure. Si ça bouge dessous, saute !',
    fini: 'Céleri en branche',
  },
  oasis: {
    phrase: 'De l’eau, des palmiers, des barques… et un tronc vert à rayures qui te regarde.',
    fini: 'Courgette farcie',
  },
  souk: {
    phrase: 'Ce tapis vole, et il n’est même pas cher. Mais qui a frotté la lampe ?',
    fini: 'Vœu exaucé',
  },
  temple: {
    phrase: 'Des boules à pics se balancent. Au fond, un sphinx pose des colles.',
    fini: 'Bonne réponse',
  },
  tombeau: {
    phrase: 'Chut, les momies dorment. Enfin… elles dormaient.',
    fini: 'Navet déballé',
  },
  fleuve: {
    phrase: 'Saute de barque en barque, et surveille le ciel. Un cobra sort de son panier.',
    fini: 'Haricot charmé',
  },
  tresor: {
    phrase: 'Tout brille, tout est piégé. Et la plus grosse pièce roule vers toi !',
    fini: 'Aubergine dorée',
  },
  pyramide: {
    phrase: 'Le Pharaon-Butternut a une cuillère géante, et il a mis ton nom au menu.',
    fini: 'Velouté royal',
  },
  pontlevis: {
    phrase: 'Toc toc ! Le pont-levis est baissé, mais les herses ont faim.',
    fini: 'Panais en purée',
  },
  foret: {
    phrase: 'Une forêt enchantée. Si un coffre te sourit, recule !',
    fini: 'Poireau vinaigrette',
  },
  cuisines: {
    phrase: 'Le chef cuisine de la soupe de cochon d’Inde. Sans toi, il lui manque un ingrédient.',
    fini: 'Sauce tomate',
  },
  cachots: {
    phrase: 'Il fait noir, des boules de fer se balancent, et le geôlier a perdu sa bonne humeur.',
    fini: 'Radis libéré',
  },
  sortileges: {
    phrase: 'La sorcière cherche un cobaye pour ses potions. Mauvaise nouvelle : c’est toi.',
    fini: 'Potion renversée',
  },
  remparts: {
    phrase:
      'Un petit dragon bleu t’attend pour survoler les remparts. Attention, il pleut des choux !',
    fini: 'Retour à l’envoyeur',
  },
  banquet: {
    phrase: 'Le roi Romanesco t’invite à table. Enfin… il t’invite sur la table.',
    fini: 'Roi gratiné',
  },
  donjon: {
    phrase: 'Tout en haut, le Dragon-Piment ronfle. Chaque ronflement brûle un rideau.',
    fini: 'Piment refroidi',
  },
  autos: {
    phrase:
      'Entrée gratuite ! Les autos tamponneuses n’ont pas de freins, et les tomates pas de permis.',
    fini: 'Guacamole maison',
  },
  stands: {
    phrase: 'Tout le monde gagne un lot ! Sauf si le Maïs costaud soulève ton stand.',
    fini: 'Maïs soufflé',
  },
  manoir: {
    phrase:
      'La maison hantée. Un fantôme transparent, on ne le touche pas : attends qu’il se montre !',
    fini: 'Aubergine au soleil',
  },
  roue: {
    phrase:
      'Monte dans les nacelles, la vue est superbe. Mais la grande roue n’aime pas les passagers.',
    fini: 'Pâtisson farci',
  },
  miroirs: {
    phrase: 'Lequel est le vrai clown ? Celui qui jongle avec des pétards.',
    fini: 'Radis au beurre',
  },
  montagnes: {
    phrase: 'Accroche-toi au wagonnet ! Il monte, il plonge, et il pleut des pétards.',
    fini: 'Petit pois écossé',
  },
  voyance: {
    phrase:
      'La voyante sait ce que tu vas faire… puisque tu viens de le faire. Ne reviens pas sur tes pas !',
    fini: 'Endive au jambon',
  },
  chapiteau: {
    phrase: 'Mesdames et messieurs, le dernier numéro ! Monsieur Betterave t’attend sur la piste.',
    fini: 'Betterave en salade',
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
      const rang = ORDRE.indexOf(niveau) + 1;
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

/** Un piment dessiné au pixel : v la queue, r le fruit, c son reflet. */
const PIMENT = ['......vv', '.....v..', '...rrv..', '..rcrr..', '..rrrr..', '.rrrr...', 'rrr.....'];
const PIXELS = PIMENT.flatMap((ligne, y) =>
  [...ligne].flatMap((c, x) =>
    c === '.' ? [] : [`<rect class="${c}" x="${x}" y="${y}" width="1.02" height="1.02" />`],
  ),
).join('');
export const DIFFICULTES_NOMS: Record<DifficulteMetal, string> = traduire({
  facile: 'FACILE',
  moyen: 'MOYEN',
  difficile: 'DIFFICILE',
});
/** Un, deux ou trois piments allumés. */
export function htmlPiments(d: DifficulteMetal): string {
  const allumes = DIFFICULTES_METAL.indexOf(d);
  return `<span class="piments" aria-hidden="true">${DIFFICULTES_METAL.map(
    (_, i) => `<svg class="${i <= allumes ? '' : 'eteint'}" viewBox="0 0 8 7">${PIXELS}</svg>`,
  ).join('')}</span>`;
}
/** Le choix dans le menu : les trois à la fois. */
export const htmlDifficultes = (choisie: DifficulteMetal): string =>
  DIFFICULTES_METAL.map(
    (
      d,
    ) => `<button class="plaque ${d === choisie ? 'feu' : ''}" type="button" data-difficulte="${d}"
      aria-pressed="${d === choisie}">${htmlPiments(d)}${DIFFICULTES_NOMS[d]}</button>`,
  ).join('');
/** À côté de JOUER : celle du prochain niveau ; la toucher passe à la suivante. */
export function htmlDifficulte(d: DifficulteMetal): string {
  const suivante = DIFFICULTES_METAL[(DIFFICULTES_METAL.indexOf(d) + 1) % 3]!;
  return `<button class="plaque" type="button" data-difficulte="${suivante}"
    aria-label="${t('Difficulté : {nom}', { nom: DIFFICULTES_NOMS[d] })}">${htmlPiments(d)}
    <span>${DIFFICULTES_NOMS[d]}</span></button>`;
}

/** Le tampon d'une note, de C à S. */
export const htmlNote = (note: Note | null, classe = ''): string =>
  note
    ? `<b class="note note-${note} ${classe}" role="img" aria-label="${t('Note {note}', { note })}">${note}</b>`
    : '';

/** Une page de la carte par monde, avec ce qui y est fini puis sa note ; après le dernier, le premier. */
export function htmlMondes(partie: PartieMetal, vu: number): string {
  const { finis, total, note } = bilanMonde(partie, vu);
  const fleche = (vers: number, dessin: string, nom: string): string =>
    `<button class="plaque" type="button" data-monde="${(vers + MONDES.length) % MONDES.length}"
      aria-label="${nom}">${dessin}</button>`;
  return `${fleche(vu - 1, '&#9664;', t('Monde d’avant'))}
    <strong aria-live="polite">${t('MONDE {n}', { n: vu + 1 })}
      ${htmlNote(note) || `<small>${finis}/${total}</small>`}</strong>
    ${fleche(vu + 1, '&#9654;', t('Monde d’après'))}`;
}

/** `neuf` : le niveau qui vient d'être fini, sa note se tamponne sous les yeux du joueur. */
export function htmlNiveaux(
  partie: PartieMetal,
  choisi: NiveauMetal,
  monde: number,
  neuf: NiveauMetal | null = null,
): string {
  return MONDES[monde]!.map((n) => {
    const ouvert = estOuvert(partie, n);
    const gagnees = partie.niveaux[n]?.medailles ?? [];
    const dedans = ouvert && n === choisi ? img(`tete-${partie.heros}`, 'tete') : '';
    return `<button class="niveau ${n}" type="button" data-niveau="${n}"
        aria-pressed="${n === choisi}" ${ouvert ? '' : 'disabled'}>
      <span class="rond">${ouvert ? dedans : img('cadenas', 'cadenas')}
        ${htmlNote(noteNiveau(partie, n), n === neuf ? 'neuve' : '')}
        ${bossNouveau(partie, n) ? '<em class="boss">BOSS</em>' : ''}</span>
      <strong>${LIEUX[n]}</strong>
      <span class="citrouilles" ${ouvert ? `role="img" aria-label="${t('{n} citrouilles sur 3', { n: gagnees.length })}"` : ''}>
        ${ouvert ? citrouilles(gagnees) : n in NIVEAUX ? '' : t('Bientôt')}</span>
    </button>`;
  }).join('');
}

export function phraseCarte(partie: PartieMetal, niveau: NiveauMetal): string {
  if (!estOuvert(partie, niveau)) {
    const attend = bossRestants(partie);
    return attend && attend.monde < mondeDe(niveau)
      ? t('Boss à battre dans le monde {m} pour ouvrir celui-ci : {n}.', {
          m: attend.monde + 1,
          n: attend.reste,
        })
      : t('Finis le niveau d’avant pour ouvrir celui-ci.');
  }
  if (commence(partie, niveau)) return t('Ton héros t’attend au dernier point de reprise.');
  if (bossNouveau(partie, niveau)) return t('Un nouveau boss s’est installé ici. Va le déloger !');
  const finis = partie.niveaux[niveau];
  if (!finis?.score) return NIVEAU[niveau]?.phrase ?? '';
  const record = t('Record : {n}', { n: nombre(finis.score) });
  if (noteNiveau(partie, niveau) === 'A')
    return `${record}. ${t('Gagne en difficile pour un S !')}`;
  return `${record}, ${DIFFICULTES_NOMS[difficulteDe(finis)]}`;
}

/** Pause : ce qu'il faut faire dans ce niveau. */
export const htmlRappel = (niveau: NiveauMetal, d: DifficulteMetal): string =>
  `${img(`vue-${niveau}`)}<p>${NIVEAU[niveau]?.phrase ?? ''}</p>
  <span role="img" aria-label="${DIFFICULTES_NOMS[d]}">${htmlPiments(d)}</span>`;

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
  palais: 'La mer est calme, et tous les copains sont libres ! Sur la plage, un œuf géant craque…',
  cratere:
    'Les dinosaures dansent, et tu rentres chez toi à dos de Rex ! Mais en ville, tous les néons s’allument…',
  gratteciel:
    'La ville fait la fête, et les néons chantent du metal ! Mais dans le désert, une pyramide s’ouvre…',
  pyramide:
    'Le désert danse, et les momies jouent de la batterie ! Mais sur la colline, un château s’allume…',
  donjon:
    'Le château danse, et le petit dragon joue de la guitare ! Mais au loin, une grande roue s’allume…',
  chapiteau:
    'La fête continue toute la nuit, et tu as gagné tous les lots ! Le feu d’artifice est pour toi.',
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

export function htmlBilan(m: Monde, note: Note): string {
  const s = Math.round(m.t / 60);
  const lignes = [
    [t('Score'), nombre(m.score)],
    [t('Légumes'), nombre(m.legumes)],
    [t('Temps'), `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`],
  ];
  return (
    `<div class="bilan-note">${htmlNote(note, 'neuve')}${htmlPiments(m.difficulte)}</div>` +
    lignes.map(([nom, v]) => `<div><dt>${nom}</dt><dd>${v}</dd></div>`).join('')
  );
}
