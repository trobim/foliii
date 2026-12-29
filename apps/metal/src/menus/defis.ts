import { nombre, traduire } from '@foliii/langues';
import type { NiveauMetal } from '@foliii/protocol';
import { bonusDefi, type Monde } from '../regles';
import { image } from '.';

/** Les défis entre amis et « Du nouveau ! » : ce que le jeu en dit à sa façon. */
export const TEXTES_SCENE = traduire({
  legumes: 'Légumes',
  vie: 'Vie qui reste',
  vitesse: 'Vitesse',
  bonus: 'Bats le boss : la vie qui te reste et ta vitesse rapportent des points.',
});
export const NEUF = traduire({
  niveaux: 'Cinq niveaux',
  boss: 'Cinq boss',
  ski: 'Une piste de ski',
  texte: 'Cinq niveaux de plus dans les mondes 1 et 2. Bats leurs boss pour ouvrir la suite !',
});
const img = (nom: string): string => `<img src="${image(nom)}" alt="" />`;
export const IMAGES_NEUF = [
  { image: img('neuf-grange'), titre: NEUF.niveaux },
  { image: img('neuf-boss'), titre: NEUF.boss },
  { image: img('neuf-ski'), titre: NEUF.ski },
];

/** Ce qu'il faut faire : en pause, puis avant de jouer avec ce qui rapporte en plus. */
export const htmlBut = (
  niveau: NiveauMetal,
  but: { titre: string; texte: string },
  plus = '',
): string =>
  `${img(`vue-${niveau}`)}<p><b>${but.titre}</b>${but.texte}${plus && `<br />${plus}`}</p>`;

/** D'où viennent mes points. */
export function htmlBilanDefi(m: Monde): string {
  const { heros, vie, ko } = m.joueur;
  const bonus = ko ? { vie: 0, vitesse: 0 } : bonusDefi(heros, Math.ceil(vie), m.t);
  const lignes = [
    [TEXTES_SCENE.legumes, nombre(m.score)],
    [TEXTES_SCENE.vie, `+${nombre(bonus.vie)}`],
    [TEXTES_SCENE.vitesse, `+${nombre(bonus.vitesse)}`],
  ];
  return `<dl class="defi-bilan">${lignes.map(([nom, v]) => `<div><dt>${nom}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}
