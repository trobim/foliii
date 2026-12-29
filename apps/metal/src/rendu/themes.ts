import type { NiveauMetal } from '@foliii/protocol';
import type { Theme } from './decor';
import { CIEL } from './decorCiel';
import { ESPACE } from './decorEspace';
import { JARDIN } from './decorJardin';
import { SURGELES } from './decorFrigo';
import { GROTTE } from './decorGrotte';
import { MARAIS } from './decorMarais';
import { PIRATES } from './decorPirates';
import * as chateau from './decorChateau';
import * as fete from './decorFete';
import * as detours from './decorDetours';
import * as dinos from './decorDinos';
import * as mer from './decorMer';
import * as neon from './decorNeon';
import * as pyramides from './decorPyramides';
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
  recif: mer.THEME_RECIF,
  algues: mer.THEME_ALGUES,
  crique: mer.THEME_CRIQUE,
  epave: mer.THEME_EPAVE,
  courants: mer.THEME_COURANTS,
  port: mer.THEME_PORT,
  abysses: mer.THEME_ABYSSES,
  palais: mer.THEME_PALAIS,
  fougeres: dinos.THEME_FOUGERES,
  nids: dinos.THEME_NIDS,
  cascade: dinos.THEME_CASCADE,
  geysers: dinos.THEME_GEYSERS,
  cavalcade: dinos.THEME_CAVALCADE,
  falaise: dinos.THEME_FALAISE,
  goudron: dinos.THEME_GOUDRON,
  cratere: dinos.THEME_CRATERE,
  ruelle: neon.THEME_RUELLE,
  toits: neon.THEME_TOITS,
  marche: neon.THEME_MARCHE,
  metro: neon.THEME_METRO,
  autoroute: neon.THEME_AUTOROUTE,
  atelier: neon.THEME_ATELIER,
  tour: neon.THEME_TOUR,
  gratteciel: neon.THEME_GRATTECIEL,
  dunes: pyramides.THEME_DUNES,
  oasis: pyramides.THEME_OASIS,
  souk: pyramides.THEME_SOUK,
  temple: pyramides.THEME_TEMPLE,
  tombeau: pyramides.THEME_TOMBEAU,
  fleuve: pyramides.THEME_FLEUVE,
  tresor: pyramides.THEME_TRESOR,
  pyramide: pyramides.THEME_PYRAMIDE,
  pontlevis: chateau.THEME_PONTLEVIS,
  foret: chateau.THEME_FORET,
  cuisines: chateau.THEME_CUISINES,
  cachots: chateau.THEME_CACHOTS,
  sortileges: chateau.THEME_SORTILEGES,
  remparts: chateau.THEME_REMPARTS,
  banquet: chateau.THEME_BANQUET,
  donjon: chateau.THEME_DONJON,
  autos: fete.THEME_AUTOS,
  stands: fete.THEME_STANDS,
  manoir: fete.THEME_MANOIR,
  roue: fete.THEME_ROUE,
  miroirs: fete.THEME_MIROIRS,
  montagnes: fete.THEME_MONTAGNES,
  voyance: fete.THEME_VOYANCE,
  chapiteau: fete.THEME_CHAPITEAU,
  grange: detours.THEME_GRANGE,
  cave: detours.THEME_CAVE,
  cuisine: detours.THEME_CUISINE,
  ski: detours.THEME_SKI,
  western: detours.THEME_WESTERN,
};
export const theme = (niveau: NiveauMetal): Theme => THEMES[niveau] ?? JARDIN;
