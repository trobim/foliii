import type { NiveauMetal } from '@foliii/protocol';
import type { Theme } from './decor';
import { JARDIN } from './decorJardin';
import { SURGELES } from './decorFrigo';
import { GROTTE } from './decorGrotte';
import { PIRATES } from './decorPirates';
import { SERRE } from './decorSerre';
import { TRAIN } from './decorTrain';
import { VOLCAN } from './decorVolcan';

const THEMES: Partial<Record<NiveauMetal, Theme>> = {
  potager: JARDIN,
  serre: SERRE,
  grotte: GROTTE,
  frigo: SURGELES,
  volcan: VOLCAN,
  train: TRAIN,
  pirates: PIRATES,
};
export const theme = (niveau: NiveauMetal): Theme => THEMES[niveau] ?? JARDIN;
