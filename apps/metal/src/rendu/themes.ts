import type { NiveauMetal } from '@foliii/protocol';
import type { Theme } from './decor';
import { JARDIN } from './decorJardin';
import { SERRE } from './decorSerre';

const THEMES: Partial<Record<NiveauMetal, Theme>> = { potager: JARDIN, serre: SERRE };
export const theme = (niveau: NiveauMetal): Theme => THEMES[niveau] ?? JARDIN;
