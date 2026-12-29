import type { Evenement, Joueur, TypeEnnemi } from '../regles';
import { ENNEMIS, SOL } from '../regles';
import { dessinerBulle } from './fondMarin';
import type { NomSprite, Planches } from './sprites';
import { poser } from './sprites';

interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  taille: number;
  couleur: string;
  reste: number;
  bulle?: boolean;
}
interface Anim {
  x: number;
  y: number;
  t: number;
  duree: number;
  echelle: number;
  genre: 'explosion' | 'reste' | 'onde';
  sprite?: NomSprite;
}

/** Purée, jamais de rouge sombre : les légumes éclatent en orange, vert et jaune. */
const PUREE: Record<TypeEnnemi, string[]> = {
  patate: ['#ffb84d', '#f08a24', '#ffe08a', '#c98232'],
  pois: ['#8be04a', '#4fae2c', '#d3f58a', '#ff9a2e'],
  tomate: ['#ff8a2e', '#ffc23e', '#ff6a1f', '#ffe08a'],
  tank: ['#ffb84d', '#f08a24', '#ffe08a', '#8a7a70'],
  piment: ['#ff8a2e', '#ffc23e', '#ffe08a', '#8be04a'],
  aubergine: ['#b48ae0', '#f3ecc0', '#8f63c4', '#e2f0a0'],
  oignon: ['#ffe9b8', '#ffc865', '#fff6dc', '#e39a3a'],
  brocolosse: ['#8be04a', '#4fae2c', '#d3f58a', '#2f7a2a'],
  radis: ['#ff8ab4', '#fff6dc', '#ffc2d6', '#8be04a'],
  ail: ['#fff6dc', '#ffe9b8', '#ff9a4a', '#ffffff'],
  chourave: ['#b9e07a', '#8be04a', '#e2f0a0', '#9aa6b4'],
  baron: ['#e05ac0', '#ff8ae0', '#ffc2ee', '#8a7a70'],
  poireau: ['#8be04a', '#fff6dc', '#d3f58a', '#4fae2c'],
  celeri: ['#8be04a', '#d3f58a', '#4fae2c', '#fff6dc'],
  glacon: ['#8be04a', '#d8f6ff', '#4fae2c', '#9fd6e8'],
  frigo: ['#d8f6ff', '#9fd6e8', '#ffffff', '#8a98a4'],
  epi: ['#ffd84a', '#fff6dc', '#ff9a2e', '#8be04a'],
  echalote: ['#d58ae8', '#ffe9b8', '#ffb84d', '#b05ac8'],
  navet: ['#fff6dc', '#e2b8f0', '#8be04a', '#b48ae0'],
  roi: ['#ffb84d', '#ff8a24', '#fff6dc', '#ffe08a'],
  bandit: ['#ff8ab4', '#fff6dc', '#ffc2d6', '#8be04a'],
  draisine: ['#8be04a', '#4fae2c', '#d3f58a', '#9aa6b4'],
  chauffeur: ['#ffb84d', '#f08a24', '#ffe08a', '#fff6dc'],
  loco: ['#ffe08a', '#ffb84d', '#fff6dc', '#9aa6b4'],
  flibustier: ['#ff8a2e', '#ffc23e', '#ffe08a', '#8be04a'],
  matelot: ['#8be04a', '#d3f58a', '#fff6dc', '#4fae2c'],
  canonnier: ['#e2b8f0', '#ffe9b8', '#c98ad8', '#9aa6b4'],
  capitaine: ['#8be04a', '#fff6dc', '#d3f58a', '#ffb84d'],
  zombie: ['#ff8a2e', '#ffc23e', '#ffe08a', '#8be04a'],
  vampire: ['#b48ae0', '#f3ecc0', '#8f63c4', '#e2f0a0'],
  follet: ['#8ae8ff', '#e8ffff', '#4fb8e8', '#e2b8f0'],
  fantome: ['#e8ffff', '#a8e4f0', '#fff6dc', '#8ab8e0'],
  chef: ['#ff8a2e', '#ffc23e', '#fff6dc', '#ffe08a'],
  soldat: ['#fff6dc', '#8be04a', '#d3f58a', '#9aa6b4'],
  batteur: ['#ff8a2e', '#ffc23e', '#8be04a', '#ffe08a'],
  mixeur: ['#a8f03a', '#e4ff7a', '#fff6dc', '#ffb84d'],
  para: ['#8be04a', '#4fae2c', '#d3f58a', '#fff6dc'],
  haricot: ['#8be04a', '#d3f58a', '#ffb84d', '#fff6dc'],
  mecano: ['#fff6dc', '#ffe9b8', '#d3f58a', '#c99a5a'],
  artichaut: ['#8be04a', '#d3f58a', '#4fae2c', '#fff6dc'],
  astro: ['#ff9b2e', '#ffc25c', '#8be04a', '#fff6dc'],
  soucoupe: ['#ff8ac0', '#ffd0e4', '#8be04a', '#fff6dc'],
  robot: ['#ffd75e', '#ffe9a0', '#ffb02e', '#fff6dc'],
  empereur: ['#d878e8', '#f0b8f6', '#8af4ff', '#fff6dc'],
  requin: ['#8be04a', '#4fae2c', '#d3f58a', '#fff6dc'],
  plongeur: ['#ff8a2e', '#ffc23e', '#ffe08a', '#8be04a'],
  meduse: ['#fff6dc', '#ffe9b8', '#ffd84a', '#e2f0a0'],
  crabe: ['#ff8a2e', '#ffc23e', '#ffe08a', '#fff6dc'],
  ballon: ['#ff8ab4', '#fff6dc', '#ffc2d6', '#8be04a'],
  mine: ['#8be04a', '#4fae2c', '#d3f58a', '#9aa6b4'],
  pince: ['#e05ac0', '#ff8ae0', '#ffc2ee', '#ffd84a'],
  commandant: ['#4fae2c', '#8be04a', '#d3f58a', '#ffb84d'],
  kraken: ['#d3f58a', '#8be04a', '#fff6dc', '#4fae2c'],
  raptor: ['#8be04a', '#4fae2c', '#d3f58a', '#fff6dc'],
  ptero: ['#ff8a2e', '#8be04a', '#ffc23e', '#d3f58a'],
  oeuf: ['#ff8a2e', '#ffc23e', '#fff6dc', '#f0e2b8'],
  ankylo: ['#ffb84d', '#c98232', '#ffe08a', '#f08a24'],
  cracheur: ['#ff8ab4', '#fff6dc', '#ffc2d6', '#8be04a'],
  stego: ['#8be04a', '#4fae2c', '#d3f58a', '#b48ae0'],
  trice: ['#8be04a', '#d3f58a', '#fff6dc', '#4fae2c'],
  reine: ['#e05ac0', '#ffc2ee', '#8be04a', '#ffd84a'],
  trex: ['#4fae2c', '#8be04a', '#d3f58a', '#ffd84a'],
  tortue: ['#8be04a', '#4fae2c', '#d3f58a', '#fff6dc'],
  murene: ['#fff6dc', '#ffe9b8', '#8be04a', '#ffffff'],
  rutabaga: ['#c08ae0', '#ffe9b8', '#fff6dc', '#8a5ab8'],
  baleine: ['#9a5ad0', '#e0c0ff', '#8be04a', '#fff6dc'],
  baudroie: ['#ffe0a0', '#e8c078', '#fff6dc', '#ffd84a'],
  rhubarbe: ['#ff6a5a', '#8be04a', '#d3f58a', '#ffb0a0'],
  maman: ['#ff8a4a', '#ffc23e', '#ffe08a', '#8be04a'],
  diplo: ['#fff6dc', '#8be04a', '#d3f58a', '#4fae2c'],
  spino: ['#8be04a', '#ffd84a', '#ff8a2e', '#d3f58a'],
  mammouth: ['#fff6dc', '#ffffff', '#8be04a', '#b8b0c0'],
  robodis: ['#ff6a5a', '#fff6dc', '#8be04a', '#9aa6b4'],
  ninja: ['#8be04a', '#4fae2c', '#d3f58a', '#fff6dc'],
  helico: ['#8be04a', '#d3f58a', '#4fae2c', '#fff6dc'],
  emeutier: ['#ffd75e', '#ffb02e', '#fff0a8', '#8be04a'],
  viseur: ['#8be04a', '#fff6dc', '#d3f58a', '#4fae2c'],
  skateur: ['#c08ae0', '#fff6dc', '#ffffff', '#8be04a'],
  sensei: ['#8be04a', '#4fae2c', '#d3f58a', '#fff6dc'],
  helichou: ['#8be04a', '#4fae2c', '#d3f58a', '#ffd84a'],
  sumo: ['#ffb84d', '#ff9b2e', '#ffe08a', '#fff6dc'],
  metro: ['#8be04a', '#d3f58a', '#4fae2c', '#38e6f7'],
  dragster: ['#ff8a2e', '#ffc23e', '#ffe08a', '#8be04a'],
  araignee: ['#ff6a5a', '#fff6dc', '#ffb0a0', '#38e6f7'],
  dj: ['#fff6dc', '#ffffff', '#8be04a', '#38e6f7'],
  robochou: ['#8be04a', '#4fae2c', '#d3f58a', '#ffd84a'],
  momie: ['#fff6dc', '#c08ae0', '#ffffff', '#8be04a'],
  scarabee: ['#5a6ae0', '#8a5ac8', '#fff6dc', '#ffc23e'],
  jarre: ['#fff6dc', '#e8f0c0', '#ffffff', '#c98a4a'],
  okra: ['#6fc83a', '#4fae2c', '#d3f58a', '#fff6dc'],
  vautour: ['#4fae2c', '#8be04a', '#2f7a2a', '#d3f58a'],
  gardien: ['#ff6a3a', '#ff9a4a', '#ffd75e', '#8be04a'],
  scorpion: ['#a8e06a', '#6fb83a', '#e0f8b0', '#ff8a2e'],
  croco: ['#4fae2c', '#8be04a', '#d3f58a', '#ffd84a'],
  genie: ['#e8ffd8', '#ffffff', '#8be04a', '#6cece2'],
  sphinx: ['#d8a860', '#f0d090', '#fff6dc', '#4a6ae0'],
  momiarque: ['#fff6dc', '#ffffff', '#c08ae0', '#8be04a'],
  cobra: ['#4fae2c', '#8be04a', '#d3f58a', '#c98a4a'],
  scarabor: ['#5a6ae0', '#8a5ac8', '#ffc23e', '#fff2a0'],
  pharaon: ['#ff9a2e', '#ffc23e', '#ffe08a', '#4a6ae0'],
  chevalier: ['#ff8a2e', '#ffb45a', '#c9cfdd', '#8be04a'],
  apprenti: ['#fff6dc', '#e8d0a8', '#8a6ae0', '#4ee04a'],
  chauve: ['#c98ae0', '#e8d0f0', '#fff6dc', '#a8703a'],
  arbaletrier: ['#6fc83a', '#4fae2c', '#d3f58a', '#c98a4a'],
  gargouille: ['#a2a9bc', '#d8a860', '#fff6dc', '#6e7488'],
  mimic: ['#ff6a5a', '#ffffff', '#ffb0a0', '#ffd75e'],
  panais: ['#fff2c8', '#f0d890', '#c9cfdd', '#8be04a'],
  archer: ['#f0ffe0', '#8be04a', '#4fae2c', '#ffffff'],
  cuistot: ['#ff5a3a', '#ff8a5a', '#ffd0a0', '#8be04a'],
  geolier: ['#4a4458', '#ffffff', '#d8d0e0', '#8be04a'],
  sorciere: ['#fff6dc', '#e8d0a8', '#8a6ae0', '#4ee04a'],
  catapulte: ['#8be04a', '#4fae2c', '#d3f58a', '#c98a4a'],
  romanesco: ['#a8e04a', '#d3f58a', '#6fb83a', '#ffc23e'],
  dragon: ['#ff5a2a', '#ff8a24', '#ffd75e', '#8be04a'],
  autotampon: ['#ff6a4a', '#ff9a5a', '#ffd0a0', '#ff8a24'],
  choufleur: ['#fffbe8', '#f0e8c8', '#8be04a', '#d3f58a'],
  echassier: ['#6fc83a', '#a6ec3a', '#d3f58a', '#c98a4a'],
  diablotin: ['#ffb45a', '#ffe0a0', '#4a7ae0', '#ffd75e'],
  esprit: ['#fff6ee', '#e8dcf0', '#9ae8f0', '#d8d0e0'],
  artificier: ['#ff5a2a', '#ff8a24', '#ffd75e', '#8be04a'],
  avocat: ['#d8ec7a', '#a8cc4a', '#5a8a3a', '#a8703a'],
  costaud: ['#ffd75e', '#ffb02e', '#fff2a0', '#6fc83a'],
  comte: ['#a87ad0', '#e8d0f0', '#fff6dc', '#6fc83a'],
  patisson: ['#fff6dc', '#f0e0b0', '#ffd75e', '#c98a4a'],
  clown: ['#ff6a5a', '#ffffff', '#ffc0b0', '#8be04a'],
  hommecanon: ['#7ac83a', '#a6ec3a', '#d3f58a', '#5a7ac8'],
  voyante: ['#fffbe0', '#f0ec9a', '#d8e87a', '#4ac8b8'],
  loyal: ['#e85a6a', '#ff9a8a', '#ffd0c0', '#8be04a'],
  fourcheur: ['#7ac83a', '#a6ec3a', '#d3f58a', '#4f8e2c'],
  botte: ['#ff9a3a', '#ffc06a', '#f0c04a', '#8be04a'],
  sporeux: ['#fff0d0', '#e0b87a', '#b8f07a', '#c98a4a'],
  mineur: ['#f0c878', '#ffe0a0', '#c98a4a', '#ffd75e'],
  fourchette: ['#ff9a8a', '#fff6dc', '#ffd0c0', '#8be04a'],
  tasse: ['#ffe9b8', '#ffc865', '#fff6dc', '#7fd8f4'],
  skieur: ['#ff9a3a', '#ffc06a', '#ffffff', '#8be04a'],
  boulette: ['#8be04a', '#4fae2c', '#d3f58a', '#ffffff'],
  cowboy: ['#ff8a2e', '#ffc23e', '#ff6a1f', '#ffe08a'],
  cavalier: ['#ffd75e', '#ffb02e', '#fff2a0', '#6fc83a'],
  tracteur: ['#ffd75e', '#ffb02e', '#fff2a0', '#8be04a'],
  germe: ['#e0b878', '#f8ecc8', '#c98a4a', '#8be04a'],
  essoreuse: ['#8be04a', '#d3f58a', '#4fae2c', '#e0f8ff'],
  yeti: ['#ffffff', '#f0f8ff', '#c0e4f4', '#8be04a'],
  jalapeno: ['#6fc83a', '#a6ec3a', '#d3f58a', '#ff8a24'],
};
const RESTES: Partial<Record<TypeEnnemi, NomSprite>> = {
  patate: 'patate-aie',
  pois: 'pois-aie',
  tank: 'tank-epave',
  piment: 'piment-aie',
  aubergine: 'aubergine-aie',
  oignon: 'oignon-aie',
  brocolosse: 'brocolosse-frappe',
  ail: 'ail-aie',
  chourave: 'chourave-aie',
  baron: 'baron-epave',
  poireau: 'poireau-aie',
  celeri: 'celeri-aie',
  glacon: 'glacon-aie',
  frigo: 'frigo-epave',
  epi: 'epi-aie',
  echalote: 'echalote-aie',
  navet: 'navet-aie',
  roi: 'roi-epave',
  bandit: 'bandit-aie',
  draisine: 'draisine-aie',
  chauffeur: 'chauffeur-aie',
  loco: 'loco-epave',
  flibustier: 'flibustier-aie',
  matelot: 'matelot-aie',
  canonnier: 'canonnier-aie',
  capitaine: 'capitaine-epave',
  zombie: 'zombie-aie',
  vampire: 'vampire-aie',
  follet: 'follet-aie',
  fantome: 'fantome-epave',
  chef: 'chef-aie',
  soldat: 'soldat-aie',
  batteur: 'batteur-aie',
  mixeur: 'mixeur-epave',
  para: 'para-aie',
  haricot: 'haricot-aie',
  mecano: 'mecano-aie',
  artichaut: 'artichaut-epave',
  astro: 'astro-aie',
  soucoupe: 'soucoupe-aie',
  robot: 'robot-aie',
  empereur: 'empereur-epave',
  requin: 'requin-aie',
  plongeur: 'plongeur-aie',
  meduse: 'meduse-aie',
  crabe: 'crabe-aie',
  ballon: 'ballon-aie',
  pince: 'pince-epave',
  commandant: 'commandant-epave',
  kraken: 'kraken-epave',
  raptor: 'raptor-aie',
  ptero: 'ptero-aie',
  oeuf: 'oeuf-aie',
  ankylo: 'ankylo-aie',
  cracheur: 'cracheur-aie',
  stego: 'stego-aie',
  trice: 'trice-epave',
  reine: 'reine-epave',
  trex: 'trex-epave',
  tortue: 'tortue-epave',
  murene: 'murene-epave',
  rutabaga: 'rutabaga-epave',
  baleine: 'baleine-epave',
  baudroie: 'baudroie-epave',
  rhubarbe: 'rhubarbe-epave',
  maman: 'maman-epave',
  diplo: 'diplo-epave',
  spino: 'spino-epave',
  mammouth: 'mammouth-epave',
  robodis: 'robodis-aie',
  ninja: 'ninja-aie',
  helico: 'helico-aie',
  emeutier: 'emeutier-aie',
  viseur: 'viseur-aie',
  skateur: 'skateur-aie',
  sensei: 'sensei-epave',
  helichou: 'helichou-epave',
  sumo: 'sumo-epave',
  metro: 'metro-epave',
  dragster: 'dragster-epave',
  araignee: 'araignee-epave',
  dj: 'dj-epave',
  robochou: 'robochou-epave',
  momie: 'momie-aie',
  scarabee: 'scarabee-aie',
  jarre: 'jarre-aie',
  okra: 'okra-aie',
  vautour: 'vautour-aie',
  gardien: 'gardien-aie',
  scorpion: 'scorpion-epave',
  croco: 'croco-epave',
  genie: 'genie-epave',
  sphinx: 'sphinx-epave',
  momiarque: 'momiarque-epave',
  cobra: 'cobra-epave',
  scarabor: 'scarabor-epave',
  pharaon: 'pharaon-epave',
  chevalier: 'chevalier-aie',
  apprenti: 'apprenti-aie',
  chauve: 'chauve-aie',
  arbaletrier: 'arbaletrier-aie',
  gargouille: 'gargouille-aie',
  mimic: 'mimic-aie',
  panais: 'panais-epave',
  archer: 'archer-epave',
  cuistot: 'cuistot-epave',
  geolier: 'geolier-epave',
  sorciere: 'sorciere-epave',
  catapulte: 'catapulte-epave',
  romanesco: 'romanesco-epave',
  dragon: 'dragon-epave',
  autotampon: 'autotampon-aie',
  choufleur: 'choufleur-aie',
  echassier: 'echassier-aie',
  diablotin: 'diablotin-aie',
  esprit: 'esprit-aie',
  artificier: 'artificier-aie',
  avocat: 'avocat-epave',
  costaud: 'costaud-epave',
  comte: 'comte-epave',
  patisson: 'patisson-epave',
  clown: 'clown-epave',
  hommecanon: 'hommecanon-epave',
  voyante: 'voyante-epave',
  loyal: 'loyal-epave',
  fourcheur: 'fourcheur-aie',
  botte: 'botte-aie',
  sporeux: 'sporeux-aie',
  mineur: 'mineur-aie',
  fourchette: 'fourchette-aie',
  tasse: 'tasse-aie',
  skieur: 'skieur-aie',
  boulette: 'boulette-aie',
  cowboy: 'cowboy-aie',
  cavalier: 'cavalier-aie',
  tracteur: 'tracteur-epave',
  germe: 'germe-epave',
  essoreuse: 'essoreuse-epave',
  yeti: 'yeti-epave',
  jalapeno: 'jalapeno-epave',
};
const MAX = 420;

/** Tout ce qui vole pour faire joli. Ne change jamais les règles du jeu. */
export class Particules {
  private grains: Grain[] = [];
  private anims: Anim[] = [];

  vider(): void {
    this.grains = [];
    this.anims = [];
  }

  private jet(x: number, y: number, n: number, force: number, couleurs: string[], g = 0.22): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = force * (0.3 + Math.random() * 0.7);
      this.grains.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - force * 0.45,
        g,
        taille: 2 + Math.floor(Math.random() * 3),
        couleur: couleurs[i % couleurs.length]!,
        reste: 28 + Math.random() * 34,
      });
    }
    if (this.grains.length > MAX) this.grains.splice(0, this.grains.length - MAX);
  }

  private anim(genre: Anim['genre'], x: number, y: number, echelle = 1): Anim {
    const a: Anim = { genre, x, y, t: 0, duree: 34, echelle };
    this.anims.push(a);
    return a;
  }

  /** Une braise qui monte dans la nuit. */
  braise(camera: number, largeur: number): void {
    this.grains.push({
      x: camera + Math.random() * (largeur + 100),
      y: SOL + 4,
      vx: -0.3 - Math.random() * 0.4,
      vy: -0.5 - Math.random() * 0.8,
      g: -0.002,
      taille: Math.random() < 0.3 ? 2 : 1,
      couleur: Math.random() < 0.5 ? '#ff8a2e' : '#ffc23e',
      reste: 200 + Math.random() * 120,
    });
  }

  /** Des bulles qui montent du fond. */
  bulle(camera: number, largeur: number): void {
    this.bulles(camera + Math.random() * largeur, SOL - Math.random() * 60, 1);
  }
  private bulles(x: number, y: number, n: number, force = 0): void {
    for (let i = 0; i < n; i++)
      this.grains.push({
        x: x + (Math.random() - 0.5) * force * 6,
        y: y + (Math.random() - 0.5) * force * 3,
        vx: (Math.random() - 0.5) * (0.3 + force),
        vy: -0.6 - Math.random() * (0.8 + force * 0.4),
        g: -0.004,
        taille: 1 + Math.floor(Math.random() * 4),
        couleur: '#c8f2ff',
        reste: 90 + Math.random() * 130,
        bulle: true,
      });
  }

  /** Le sable et les étincelles que le train laisse filer. */
  poussiere(camera: number, largeur: number): void {
    this.grains.push({
      x: camera + Math.random() * (largeur + 260),
      y: 40 + Math.random() * (SOL - 20),
      vx: -7 - Math.random() * 5,
      vy: Math.random() * 0.4 - 0.2,
      g: 0,
      taille: Math.random() < 0.25 ? 2 : 1,
      couleur: Math.random() < 0.7 ? '#ffd9a8' : '#ff9a4a',
      reste: 90,
    });
  }

  /** Un flocon, que le vent emporte. */
  flocon(camera: number, largeur: number, vent: number): void {
    this.grains.push({
      x: camera + Math.random() * (largeur + 200) - 40,
      y: -4,
      vx: -0.5 - Math.random() * 0.6 + vent * 3,
      vy: 0.9 + Math.random() * 0.9,
      g: 0,
      taille: Math.random() < 0.3 ? 3 : 2,
      couleur: Math.random() < 0.6 ? '#e8f8ff' : '#a8d4e8',
      reste: 230,
    });
  }

  /** La terre qui se soulève au-dessus de la foreuse. */
  terre(x: number): void {
    this.jet(x + (Math.random() - 0.5) * 50, SOL - 2, 3, 3.4, ['#8a5a34', '#5e3c26', '#b07a4a']);
  }

  /** Le départ d'un élan : un grand souffle de feu, ou un nuage de neige. */
  elan(x: number, y: number, feu: boolean): void {
    if (feu) this.jet(x, y - 22, 22, 4.4, ['#ffe08a', '#ff8a24', '#ff6a1f', '#fff6dc'], -0.04);
    else this.jet(x, y - 14, 12, 3, ['#ffffff', '#bfe9fb', '#8fd0ee'], 0.1);
  }

  /** Ce que laisse derrière lui un héros lancé : des flammes, ou de la neige au ras du sol. */
  trainee(j: Joueur): void {
    if (j.heros === 'mimou')
      for (const h of [6, 18, 30])
        this.jet(j.x - j.sensElan * 16, j.y - h, 2, 1.6, ['#ffe08a', '#ff8a24', '#ff6a1f'], -0.09);
    else if (j.auSol)
      this.jet(j.x - j.sensElan * 20, j.y - 3, 3, 2, ['#ffffff', '#bfe9fb', '#8fd0ee'], 0.12);
  }

  /** `eau` : on est au fond de la mer, chaque brasse fait des bulles. */
  evenement(e: Evenement, eau = false): void {
    switch (e.type) {
      case 'gele':
        this.jet(e.x, e.y, 14, 3, ['#ffffff', '#bfe9fb', '#8fd0ee']);
        break;
      case 'tir':
        if (e.fusil) this.jet(e.x, e.y, 1, 2, ['#ffe98a'], 0.2);
        else if (e.heros === 'popcorn') this.jet(e.x, e.y, 1, 2, ['#fff6dc'], 0.2);
        else if (e.heros === 'mimou') this.jet(e.x, e.y, 1, 1.6, ['#ffc23e', '#ff8a24'], -0.05);
        else if (e.heros === 'poupi') this.jet(e.x, e.y, 5, 2, ['#ffffff', '#bfe9fb'], 0.05);
        else this.jet(e.x, e.y, 8, 2.4, ['#8a8078', '#ffb84d', '#5e5650'], -0.02);
        break;
      case 'impact':
        this.jet(e.x, e.y, 4, 2, ['#fff6dc', '#ffd35e']);
        break;
      case 'explosion':
        this.anim('explosion', e.x, e.y, e.rayon / 42);
        this.jet(e.x, e.y, 16, 5, ['#ffb84d', '#ff6a1f', '#ffe08a', '#fff6dc']);
        break;
      case 'ecrase': {
        const boss = ENNEMIS[e.quoi].boss !== undefined;
        const reste = RESTES[e.quoi];
        if (reste) {
          const a = this.anim('reste', e.x, SOL + 4);
          a.sprite = reste;
          if (boss) a.duree = Infinity;
          // Brocolosse finit aplati, comme une purée de gratin.
          if (e.quoi === 'brocolosse') a.echelle = 0.62;
        }
        this.anim('explosion', e.x, e.y, boss ? 2.2 : 0.62);
        this.jet(e.x, e.y, boss ? 90 : 20, boss ? 9 : 4.4, PUREE[e.quoi]);
        break;
      }
      case 'casse':
        this.jet(
          e.x,
          e.y,
          16,
          4,
          e.quoi === 'pierre'
            ? ['#b4b0b4', '#7d7a82', '#55515c']
            : ['#a8662e', '#d08a45', '#6e5230'],
        );
        break;
      case 'bouclier':
        this.jet(e.x, e.y, e.casse ? 22 : 3, e.casse ? 5 : 2.4, ['#e6ecf2', '#9aa6b4', '#ffe08a']);
        break;
      case 'frappe':
        this.jet(e.x, e.y - 4, 14, 3.6, ['#c9d39a', '#8b9a6c', '#e8e2c8']);
        break;
      case 'fissure':
        this.jet(e.x, e.y, 5, 1.6, ['#e8ffff', '#9fd6d8']);
        break;
      case 'verre':
        for (let i = 0; i < 5; i++)
          this.jet(e.x + (i - 2) * (e.l / 5), e.y, 7, 2.6, ['#e8ffff', '#9fd6d8', '#5b7f86']);
        break;
      case 'lave':
        this.jet(e.x, e.y - 4, 16, 5, ['#ffe27a', '#ff8a24', '#ff5a1f']);
        break;
      case 'soupe':
        this.jet(e.x, e.y - 4, 16, 5, ['#e4ff7a', '#8ed21c', '#fff6dc']);
        break;
      case 'presse':
        for (const cote of [-34, 34])
          this.jet(e.x + cote, e.y - 4, 6, 3, ['#e6ecf2', '#9aa6b4', '#ffe08a']);
        break;
      case 'nuage':
        this.jet(e.x, e.y, 22, 4, ['#ffffff', '#c8cbe6', '#f2eefa'], 0.04);
        break;
      case 'champ':
        this.jet(e.x, e.y, 22, 4, ['#38e6f7', '#f4ffff', '#b8a8f0'], 0.03);
        break;
      case 'bulles':
        this.bulles(e.x, e.y, 26, 3);
        break;
      case 'decolle':
        if (eau) {
          this.bulles(e.x, e.y, 34, 4);
          break;
        }
        this.jet(e.x, e.y, 24, 4, ['#fff6dc', '#c6d6de', '#ffd35e'], 0.02);
        break;
      case 'tampon':
        this.jet(e.x, e.y, 14, 4.4, ['#fff6dc', '#ffd35e', '#c6d6de']);
        break;
      case 'plouf':
        this.jet(e.x, e.y, 26, 5.6, ['#e8ffff', '#7fd6cc', '#1c7a88']);
        break;
      case 'enSelle':
      case 'ressort':
        this.jet(e.x, e.y, 16, 4, ['#8ae8ff', '#e8ffff', '#4f8af0'], 0.08);
        break;
      case 'saut':
        if (eau) {
          this.bulles(e.x, e.y - 4, 5, 1);
          break;
        }
      // falls through
      case 'atterrit':
        this.jet(e.x, e.y, 5, 1.4, ['#b89a6a', '#8a7048'], 0.05);
        break;
      case 'aie':
        this.jet(e.x, e.y - 26, 10, 3.4, ['#fff6dc', '#ffd35e']);
        break;
      case 'bonus':
        this.jet(e.x, e.y, e.quoi === 'ecrou' ? 3 : 14, 3, ['#ffe27a', '#ffffff', '#ffb84d'], 0.08);
        break;
      case 'armePlus':
        this.anim('onde', e.x, e.y - 28).duree = 18;
        this.jet(e.x, e.y - 28, 30, 5, ['#ffe98a', '#f2a51e', '#fff6dc'], 0.06);
        break;
      case 'solo':
        this.anim('onde', e.x, e.y - 28);
        this.jet(e.x, e.y - 28, 60, 9, ['#ffe27a', '#ff8a2e', '#fff6dc', '#c264f0'], 0.05);
        break;
    }
  }

  avancer(): void {
    for (const a of this.anims) a.t++;
    this.anims = this.anims.filter((a) => a.t < a.duree);
    for (const g of this.grains) {
      g.vy += g.g;
      g.x += g.vx;
      g.y += g.vy;
      g.reste--;
      // La purée s'étale sur la terre.
      if (g.y > SOL && g.vy > 0 && g.g > 0) {
        g.y = SOL;
        g.vx *= 0.5;
        g.vy = 0;
      }
    }
    this.grains = this.grains.filter((g) => g.reste > 0);
  }

  dessiner(
    ctx: CanvasRenderingContext2D,
    p: Planches,
    eclairer: (x: number, y: number, r: number) => void,
  ): void {
    for (const a of this.anims) {
      if (a.genre === 'reste') {
        if (a.duree === Infinity || a.t < 20 || a.t % 4 < 2)
          poser(ctx, p, a.sprite!, a.x, a.y, { retourne: true, echelleY: a.echelle });
      } else if (a.genre === 'explosion') {
        const n = Math.min(6, 1 + Math.floor(a.t / (a.t < 15 ? 4 : 6)));
        if (a.t < 16) eclairer(a.x, a.y, 190 * a.echelle);
        const taille = { echelleX: a.echelle, echelleY: a.echelle };
        poser(ctx, p, `explosion-${n}` as NomSprite, a.x, a.y, taille);
      } else this.onde(ctx, a);
    }
    for (const g of this.grains) {
      if (g.bulle) {
        dessinerBulle(ctx, g.x, g.y, g.taille, Math.min(0.7, g.reste / 40));
        continue;
      }
      ctx.fillStyle = g.couleur;
      const t = g.reste < 8 ? Math.max(1, g.taille - 1) : g.taille;
      ctx.fillRect(Math.round(g.x), Math.round(g.y), t, t);
    }
  }

  /** L'accord de guitare : des anneaux qui s'ouvrent. */
  private onde(ctx: CanvasRenderingContext2D, a: Anim): void {
    ctx.globalAlpha = Math.max(0, 1 - a.t / a.duree);
    ['#fff6dc', '#ffc23e', '#ff6a1f'].forEach((couleur, k) => {
      const r = (a.t - k * 5) * 15;
      if (r <= 0) return;
      ctx.strokeStyle = couleur;
      ctx.lineWidth = 6 - k;
      ctx.beginPath();
      ctx.arc(a.x, a.y, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }
}
