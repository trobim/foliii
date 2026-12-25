import { SOL } from '../regles';
import type { NomSprite } from './sprites';

/** Décor qui ne sert qu'à faire joli, plan par plan. `x` est compté dans son propre plan. */
export interface Objet {
  nom: NomSprite;
  x: number;
  y: number;
}

function semer(noms: NomSprite[], pas: number, y: number, longueur: number, debut = 0): Objet[] {
  const objets: Objet[] = [];
  for (let i = 0; debut + i * pas < longueur; i++) {
    // Un décalage calculé évite l'effet « papier peint ».
    const ecart = ((i * 7919) % 61) - 30;
    objets.push({ nom: noms[i % noms.length]!, x: debut + i * pas + ecart, y });
  }
  return objets;
}

/** Plan du milieu (glisse à mi-vitesse) : arbres morts, puis bacs en feu et épouvantails. */
export const MILIEU: Objet[] = [
  ...semer(['arbre-1', 'arbre-2', 'arbre-1', 'arbre-2', 'arbre-2'], 310, SOL - 24, 4400, 40),
  ...semer(['epouvantail-feu', 'bac-choux', 'epouvantail', 'bac-feu'], 175, SOL - 16, 4400, 130),
];

const proche = (nom: NomSprite, ...xs: number[]): Objet[] =>
  xs.map((x) => ({ nom, x, y: SOL + 1 }));

/** Dans le jardin, juste derrière les héros. */
export const PROCHE: Objet[] = [
  ...proche('cloture', 330, 760, 1700, 2690, 3330, 3860, 5140, 5980, 6330),
  ...proche('brouette', 470, 1880, 3480, 5400),
  ...proche('caisses', 1560, 3060, 5790),
  ...proche('panneau', 190, 4670),
];

/** Tout devant, presque noir : glisse plus vite que le jeu et reste sous les pieds des héros. */
export const VITESSE_AVANT = 1.6;
const PLANTES: NomSprite[] = [
  'avant-feuille',
  'avant-ronces',
  'avant-poteau',
  'avant-chou',
  'avant-ronces',
  'avant-fourche',
];
export const AVANT: Objet[] = semer(PLANTES, 470, 0, 11200, 60);
export const CHAINES: Objet[] = semer(['avant-chaine'], 1130, 0, 11200, 760);
