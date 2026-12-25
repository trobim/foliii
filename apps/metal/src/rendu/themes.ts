import type { NiveauMetal } from '@foliii/protocol';
import type { Theme } from './decor';
import { JARDIN } from './decorJardin';
import { SURGELES } from './decorFrigo';
import { GROTTE } from './decorGrotte';
import { SERRE } from './decorSerre';

const THEMES: Partial<Record<NiveauMetal, Theme>> = {
  potager: JARDIN,
  serre: SERRE,
  grotte: GROTTE,
  frigo: SURGELES,
};
export const theme = (niveau: NiveauMetal): Theme => THEMES[niveau] ?? JARDIN;
