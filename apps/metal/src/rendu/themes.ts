import type { NiveauMetal } from '@foliii/protocol';
import type { Theme } from './decor';
import { CIEL } from './decorCiel';
import { ESPACE } from './decorEspace';
import { JARDIN } from './decorJardin';
import { SURGELES } from './decorFrigo';
import { GROTTE } from './decorGrotte';
import { MARAIS } from './decorMarais';
import { PIRATES } from './decorPirates';
import { SERRE } from './decorSerre';
import { TRAIN } from './decorTrain';
import { USINE } from './decorUsine';
import { VOLCAN } from './decorVolcan';

const THEMES: Partial<Record<NiveauMetal, Theme>> = {
  potager: JARDIN,
  serre: SERRE,
  grotte: GROTTE,
  frigo: SURGELES,
  volcan: VOLCAN,
  train: TRAIN,
  pirates: PIRATES,
  marais: MARAIS,
  usine: USINE,
  ciel: CIEL,
  espace: ESPACE,
};
export const theme = (niveau: NiveauMetal): Theme => THEMES[niveau] ?? JARDIN;
