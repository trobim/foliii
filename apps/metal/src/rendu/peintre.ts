import type { NiveauMetal } from '@foliii/protocol';
import type { Bonus, Ennemi, Fusil, Monde, Plateforme } from '../regles';
import {
  ATTAQUES,
  chute,
  COU,
  morsure,
  avantFlamme,
  avantPresse,
  boule,
  sousPresse,
  bouche,
  BARON,
  BRASIER,
  BROCOLOSSE,
  CAPITAINE,
  CHARBON,
  CIME,
  COMMANDANT,
  CHAUFFEUR,
  COULEE,
  DRAISINE,
  ECROUS,
  efface,
  enBoule,
  ENNEMIS,
  FANTOME,
  FLAMME,
  fonce,
  FONCE,
  FRIGO,
  FUSILS,
  GEYSER,
  GLACON,
  HAUTEUR_VUE,
  INVINCIBLE_APRES_COUP,
  LOCO,
  NAVET,
  PINCE,
  PLONGEUR,
  porte,
  PRESSE,
  REINE,
  rayon,
  ROI,
  SOL,
  STALACTITE,
  TANK,
  TENTACULE,
  MONTURE,
  tenue,
  TONNEAU,
  translucide,
  trouverBoss,
  VERRE,
} from '../regles';
import type { Objet, Theme } from './decor';
import { LUEURS, VITESSE_AVANT } from './decor';
import {
  dessinerAccord,
  dessinerBoule,
  dessinerCouvercle,
  dessinerFlocon,
  dessinerFusil,
  dessinerVapeur,
} from './fusils';
import { dessinerMer } from './eau';
import {
  dessinerBouche,
  dessinerCourant,
  dessinerFil,
  dessinerMire,
  dessinerPhare,
  dessinerPluie,
  dessinerReacteurs,
  dessinerTirNeon,
  vaTomber,
} from './neon';
import {
  dessinerBalancier,
  dessinerBande,
  dessinerBloc,
  dessinerBossPyramides,
  dessinerMagie,
  dessinerPuits,
  dessinerTirPyramides,
  dessinerTourbillonSable,
} from './pyramides';
import {
  dessinerBouleDeFer,
  dessinerChampignon,
  dessinerCrouton,
  dessinerDouve,
  dessinerHerse,
  dessinerMousse,
  dessinerOubliette,
  dessinerPassage,
  dessinerRadeau,
  dessinerTirChateau,
} from './chateau';
import {
  dessinerAuvent,
  dessinerCible,
  dessinerFacettes,
  dessinerFilet,
  dessinerGondole,
  dessinerPoids,
  dessinerRails,
  dessinerRoulade,
  dessinerSecousse,
  dessinerTirFete,
  dessinerTrampoline,
} from './fete';
import {
  dessinerCabine,
  dessinerCoussin,
  dessinerCrevasse,
  dessinerPlanche,
  dessinerTirDetour,
} from './detours';
import { dessinerGeyser, dessinerMonture, dessinerTirDino } from './prehistoire';
import {
  dessinerDecharge,
  dessinerFaille,
  ECART_BULLES,
  dessinerRayons,
  dessinerSource,
  dessinerTentacule,
  dessinerTirMer,
  dessinerTourbillon,
} from './fondMarin';
import { dessinerCuve, dessinerPresse, dessinerSoupe, dessinerTapis } from './machines';
import {
  dessinerBarriere,
  dessinerChamp,
  dessinerFeuilles,
  dessinerRayon,
  dessinerToit,
} from './energie';
import {
  dessinerAvion,
  dessinerLigne,
  dessinerNuages,
  dessinerSouffle,
  dessinerVide,
} from './nuages';
import { DessinAmi, type AmiVu } from './ami';
import { Hud } from './hud';
import { Particules } from './particules';
import { assombrir, dessinerMorsure, dessinerTirBoss, dessinerToupie } from './bossEnPlus';
import { POSES, POSES_BOSS } from './poses';
import type { NomSprite, OptionsSprite, Planches, Teinte } from './sprites';
import { chargerFusil, chargerNiveau, morceau, poser, taille } from './sprites';
import { theme } from './themes';

const VOLENT: readonly Ennemi['type'][] = [
  'piment',
  'ail',
  'vampire',
  'follet',
  'batteur',
  'haricot',
  'soucoupe',
  'requin',
  'meduse',
  'ballon',
  'mine',
  'ptero',
  'helico',
  'scarabee',
  'vautour',
  'chauve',
  'choufleur',
  'esprit',
];
/** Une foulée, les jambes sous le corps, l'autre foulée, les jambes sous le corps. */
const COURSE = ['course1', 'repos', 'course3', 'repos'] as const;

/** Dessine un monde sur une toile basse résolution (360 de haut), agrandie par le navigateur. */
export class Peintre {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly lueur: HTMLCanvasElement;
  private readonly spectre: HTMLCanvasElement;
  /** Un trou de lumière dans la nuit noire. */
  private readonly trou = degrade(64, 64, 8, 32, 'rgba(0, 0, 0, 1)', 'rgba(0, 0, 0, 0)');
  private voile: HTMLCanvasElement | null = null;
  private t = 0;
  private readonly brume = nappe();
  private readonly hud: Hud;
  private readonly particules = new Particules();
  private readonly dessinAmi: DessinAmi;
  /** Pendant un défi, l'ami qui a joué ce niveau avant nous. */
  ami: AmiVu | null = null;
  private vignette: HTMLCanvasElement | null = null;
  private secousse = 0;
  private flash = 0;
  /** Ni secousse ni flash si l'appareil demande moins de mouvement. */
  calme = false;

  constructor(
    private readonly toile: HTMLCanvasElement,
    private readonly p: Planches,
  ) {
    this.ctx = toile.getContext('2d', { alpha: false })!;
    this.lueur = degrade(64, 64, 0, 32, 'rgba(255, 170, 60, 0.5)', 'rgba(255, 120, 20, 0)');
    this.spectre = degrade(64, 64, 0, 32, 'rgba(70, 220, 200, 0.4)', 'rgba(30, 160, 170, 0)');
    this.dessinAmi = new DessinAmi(p);
    this.hud = new Hud(this.ctx, p, (x, y, r) => this.eclairer(x, y, r));
  }

  taille(largeur: number): void {
    this.toile.width = largeur;
    this.toile.height = HAUTEUR_VUE;
    this.ctx.imageSmoothingEnabled = false;
    const [dedans, dehors] = ['rgba(10, 6, 20, 0)', 'rgba(10, 6, 20, 0.5)'];
    this.vignette = degrade(largeur, HAUTEUR_VUE, 170, largeur * 0.68, dedans, dehors);
  }

  /** À attendre avant de jouer un niveau : ses dessins. */
  /** `fusil` : l'arme d'une caisse, dont les tirs viennent peut-être d'un autre niveau. */
  async preparer(niveau: NiveauMetal, fusil: Fusil | null = null): Promise<void> {
    await Promise.all([chargerNiveau(this.p, niveau), chargerFusil(this.p, fusil)]);
  }

  vider(): void {
    this.particules.vider();
    this.hud.vider();
    this.secousse = this.flash = 0;
  }

  /** À appeler après chaque pas du monde. */
  avancer(m: Monde): void {
    this.secousse = this.secousse < 0.3 ? 0 : this.secousse * 0.88;
    if (this.flash > 0) this.flash--;
    this.particules.avancer();
    if (m.joueur.elan > 0) this.particules.trainee(m.joueur);
    this.hud.avancer(m);
    for (const e of m.evenements) {
      this.particules.evenement(e, m.niveau.nage);
      if (e.type === 'explosion') this.secouer(e.rayon / 14);
      else if (e.type === 'elan') this.particules.elan(e.x, e.y, e.heros === 'mimou');
      else if (e.type === 'tir' && e.heros === 'chocolat' && !e.fusil) this.secouer(1.4);
      else if (e.type === 'aie') this.secouer(4);
      else if (e.type === 'frappe') this.secouer(e.y === SOL ? 6 : 3);
      else if (e.type === 'coulee') this.secouer(9);
      else if (e.type === 'solo' || e.type === 'victoire') {
        this.secouer(10);
        this.flash = 12;
      }
    }
    const boss = trouverBoss(m);
    const roule = boss?.etat === 'charge' && boss.t > TANK.visee;
    const rugit = boss?.etat === 'aspire' || (boss?.etat === 'rugit' && boss.t < BROCOLOSSE.visee);
    const creuse = boss?.type === 'baron' && boss.y > SOL + 60;
    if (boss?.etat === 'arrive' || roule || rugit || creuse) this.secouer(1.5);
    if (creuse && m.t % 3 === 0) this.particules.terre(boss.x);
    if (m.coulee !== null && m.coulee < m.niveau.coulee!.a && m.coulee > m.camera - 60)
      this.secouer(1.2);
    if (m.niveau.nage) {
      if (m.t % 7 === 0) this.particules.bulle(m.camera, m.largeurVue);
    } else if (theme(m.niveau.id).file) {
      if (!this.calme) this.particules.poussiere(m.camera, m.largeurVue);
    } else if (theme(m.niveau.id).neige) {
      if (m.t % (m.vent !== 0 ? 1 : 4) === 0)
        this.particules.flocon(m.camera, m.largeurVue, m.vent);
    } else if (m.t % 9 === 0) this.particules.braise(m.camera, m.largeurVue);
  }

  private secouer(force: number): void {
    if (!this.calme) this.secousse = Math.max(this.secousse, force);
  }

  dessiner(m: Monde, avecHud = true): void {
    const { ctx, p } = this;
    this.t = m.t;
    const l = this.toile.width;
    const sx = Math.round((Math.random() - 0.5) * this.secousse);
    const sy = Math.round((Math.random() - 0.5) * this.secousse);
    const cam = Math.round(m.camera);
    const decor = theme(m.niveau.id);
    const ciel = p.ciels[m.niveau.id];

    // 1. Le ciel, presque immobile.
    if (ciel) ctx.drawImage(ciel, -Math.round(Math.min(ciel.width - l, cam * 0.009)), -70);
    // 2. Les lointains.
    // Sur le train, tout le paysage file ; bien plus doucement si l'appareil demande du calme.
    const roule = m.t * (this.calme ? 0.15 : 1);
    for (const o of decor.lointains)
      this.repeter(o.nom, cam * o.vitesse + o.decalage + roule * (o.file ?? 0), o.y, true);
    if (decor.toit) dessinerToit(ctx, l, decor.toit, cam * 0.2);
    if (decor.chauvesSouris) this.chauvesSouris(m.t, cam);
    this.nappes(m.t * 0.12 + cam * 0.4, SOL - 74);
    // 3. Le plan du milieu, dans la brume.
    if (decor.file) {
      const { milieu, boucle } = decor.file;
      this.desert(cam * 0.5 + roule * milieu);
      for (const o of decor.milieu)
        this.decor(o, tourner(o.x - cam * 0.5 - roule * milieu, boucle), 'loin', m.t);
    } else {
      if (decor.fond === 'mer') dessinerMer(ctx, 0, l, SOL - 34, m.t, cam * 0.5);
      else if (decor.fond) dessinerNuages(ctx, 0, l, SOL - 52, m.t, cam * 0.5);
      else this.repeter(decor.sol.nom, cam * 0.5 + 90, SOL - 25 - decor.sol.dessus, false, 'loin');
      for (const o of decor.milieu) this.decor(o, o.x - cam * 0.5, 'loin', m.t);
    }
    this.nappes(m.t * -0.2 + cam * 0.7, SOL - 46);
    this.ambiance(decor, m.camera + l / 2);
    if (decor.eau) dessinerRayons(ctx, l, cam, m.t, decor.eau);
    this.tunnel(decor, m.camera + l / 2, decor.file ? cam + roule * 11 : cam * 0.8);
    // 4. L'action.
    // Les wagons décrochés sont partis avec ce qu'ils portaient.
    const parti = m.niveau.trou && m.coulee !== null ? m.coulee : -Infinity;
    for (const o of decor.proche) if (o.x > parti) this.decor(o, o.x - cam + sx, 'proche', m.t, sy);
    ctx.save();
    ctx.translate(sx - cam, sy);
    this.plateformes(m, cam, decor);
    ctx.restore();
    this.repeter(decor.sol.nom, cam - sx, SOL - decor.sol.dessus + sy, false);
    ctx.save();
    ctx.translate(sx - cam, sy);
    if (decor.fete === 'rails') dessinerRails(ctx, m.niveau, cam, l);
    if (decor.chateau === 'foret') dessinerMousse(ctx, cam, l);
    this.glace(m, cam);
    if (m.niveau.trou === 'wagons') this.trous(m, cam, roule);
    else if (m.niveau.trou === 'mer') this.bras(m, cam);
    else if (m.niveau.trou === 'ciel') this.vide(m, cam);
    else if (m.niveau.trou === 'espace') this.champ(m, cam);
    else if (m.niveau.trou === 'faille') this.failles(m, cam);
    else this.boue(m, cam, decor.flaque);
    if (decor.prehistoire)
      for (const x of m.niveau.souffles ?? [])
        if (visible(x, cam, l)) {
          this.eclairer(x, SOL - 40, 110, this.spectre);
          dessinerGeyser(ctx, p, x, m.t);
        }
    if (decor.neon)
      for (const x of m.niveau.souffles ?? [])
        if (visible(x, cam, l)) {
          this.eclairer(x, SOL - 40, 110, this.spectre);
          dessinerBouche(ctx, p, x, m.t);
        }
    if (decor.desert)
      for (const x of m.niveau.souffles ?? [])
        if (visible(x, cam, l)) dessinerTourbillonSable(ctx, x, m.t);
    this.tapis(m, cam);
    this.ressorts(m, cam);
    this.flammes(m, cam);
    this.barrieres(m, cam);
    this.stalactites(m, cam, decor.pendu);
    for (const b of m.niveau.balanciers ?? [])
      if (visible(b.x, cam, l + 200)) {
        if (decor.chateau) dessinerBouleDeFer(ctx, b, m.t);
        else if (decor.fete) dessinerFacettes(ctx, b, m.t);
        else dessinerBalancier(ctx, p, b, m.t);
      }
    this.action(m, cam, decor);
    ctx.restore();
    if (!m.niveau.trou) this.coulee(m, cam, sx);
    this.nuit(m, cam, decor);
    if (decor.neon === 'pluie') dessinerPluie(ctx, m, l);
    this.vent(m);
    // 5. Les silhouettes toutes proches.
    // En plein ciel, il n'y a rien pour les porter : elles s'effacent.
    const { vol } = m.niveau;
    const milieu = cam + l / 2;
    ctx.globalAlpha = vol
      ? Math.max(0, Math.min(1, Math.max(vol.de - 100 - milieu, milieu - vol.a) / 160))
      : 1;
    for (const o of decor.avant)
      this.objet(
        o.nom,
        decor.file
          ? tourner(o.x - cam * VITESSE_AVANT - roule * decor.file.avant, decor.file.boucle)
          : o.x - cam * VITESSE_AVANT,
        HAUTEUR_VUE + taille(o.nom).h - 58,
      );
    ctx.globalAlpha = 1;
    if (this.vignette) ctx.drawImage(this.vignette, 0, 0);
    if (this.flash > 0 && !this.calme) {
      ctx.fillStyle = `rgba(255, 236, 190, ${this.flash * 0.035})`;
      ctx.fillRect(0, 0, l, HAUTEUR_VUE);
    }
    if (avecHud) this.hud.dessiner(m, l, this.calme);
    if (avecHud && this.ami) this.hud.ami(this.ami, l, cam);
  }

  /** Chaque partie du niveau a sa lumière ; on passe de l'une à l'autre en marchant. */
  private ambiance({ ambiances }: Theme, x: number): void {
    const i = ambiances.findLastIndex((a) => a.x <= x);
    const [a, b] = [ambiances[i], ambiances[i + 1]];
    if (!a) return;
    const part = b ? (x - a.x) / (b.x - a.x) : 0;
    const [r, v, bleu, force] = a.c.map((n, k) => n + ((b?.c[k] ?? n) - n) * part);
    this.ctx.fillStyle = `rgba(${r}, ${v}, ${bleu}, ${force})`;
    this.ctx.fillRect(0, 0, this.toile.width, HAUTEUR_VUE);
  }

  /** La terre du désert au bord de la voie, striée par la vitesse. */
  private desert(decalage: number): void {
    const { ctx } = this;
    const l = this.toile.width + 200;
    ctx.fillStyle = '#5a3038';
    ctx.fillRect(0, SOL - 24, this.toile.width, HAUTEUR_VUE);
    for (let i = 0; i < 34; i++) {
      const y = SOL - 22 + ((i * 7) % 26);
      const x = Math.round(tourner(i * 211 - decalage, l));
      ctx.fillStyle = i % 3 ? '#6e3d40' : '#44242e';
      ctx.fillRect(x, y, 30 + ((i * 17) % 50), 2);
    }
  }

  /** Sous la montagne : on y entre et on en sort en fondu, et les lampes filent. */
  private tunnel({ tunnels }: Theme, x: number, decalage: number): void {
    const zone = tunnels?.find((t) => x > t.x && x < t.x + t.l);
    if (!zone) return;
    const { ctx } = this;
    const l = this.toile.width;
    ctx.globalAlpha = Math.min(1, (x - zone.x) / 90, (zone.x + zone.l - x) / 90);
    ctx.fillStyle = '#17101a';
    ctx.fillRect(0, 0, l, HAUTEUR_VUE);
    // De grosses pierres, étirées par la vitesse.
    for (let i = 0; i < 60; i++) {
      const px = Math.round(tourner(i * 157 - decalage, l + 240));
      ctx.fillStyle = i % 4 ? '#221826' : '#2e2130';
      ctx.fillRect(px, 6 + ((i * 53) % 270), 60 + ((i * 29) % 90), 5 + (i % 3) * 3);
    }
    // Un arc de briques et sa lampe, à intervalles réguliers.
    for (let i = 0; i < 4; i++) {
      const px = Math.round(tourner(i * 330 - decalage, 1320));
      ctx.fillStyle = '#3a2a34';
      ctx.fillRect(px - 16, 0, 32, SOL);
      ctx.fillStyle = '#4c3840';
      for (let y = (i * 5) % 14; y < SOL; y += 14) ctx.fillRect(px - 14, y, 28, 9);
      ctx.fillStyle = '#ffd98a';
      ctx.fillRect(px - 24, 92, 48, 5);
      this.eclairer(px, 94, 210);
    }
    ctx.globalAlpha = 1;
  }

  /** Un élément du décor et la lumière qu'il donne, qui vacille doucement. */
  private decor(o: Objet, x: number, teinte: Teinte, t: number, dy = 0): void {
    if (x < -160 || x > this.toile.width + 160) return;
    const { nom, y, retourne = false } = o;
    poser(this.ctx, this.p, nom, x, y + dy, { teinte, retourne });
    const lueur = LUEURS[nom];
    if (!lueur) return;
    const r = lueur.r * (1 + Math.sin(t / 13 + o.x) * 0.05 + Math.sin(t / 5 + o.x) * 0.025);
    const cx = x + (retourne ? -lueur.dx : lueur.dx);
    this.eclairer(cx, y + dy - lueur.dy, r, lueur.c === 'spectre' ? this.spectre : this.lueur);
  }

  /** La nuit noire, percée par tout ce qui éclaire : le héros, les lampes, les tirs, les légumes. */
  private nuit(m: Monde, cam: number, { nuits, proche }: Theme): void {
    const l = this.toile.width;
    const x = m.camera + l / 2;
    const zone = nuits?.find((n) => x > n.x && x < n.x + n.l);
    if (!zone) return;
    // Au quart de la taille : c'est du flou, et c'est bien plus léger.
    const voile = (this.voile ??= document.createElement('canvas'));
    [voile.width, voile.height] = [Math.ceil(l / 4), HAUTEUR_VUE / 4];
    const v = voile.getContext('2d')!;
    v.fillStyle = 'rgba(3, 8, 20, 0.86)';
    v.fillRect(0, 0, voile.width, voile.height);
    v.globalCompositeOperation = 'destination-out';
    const trouer = (px: number, y: number, r: number): void => {
      v.drawImage(this.trou, (px - cam - r) / 4, (y - r) / 4, r / 2, r / 2);
    };
    trouer(m.joueur.x + m.joueur.dir * 40, m.joueur.y - 30, 170);
    for (const o of proche) {
      const lueur = LUEURS[o.nom];
      if (lueur && visible(o.x, cam, l))
        trouer(o.x + (o.retourne ? -lueur.dx : lueur.dx), o.y - lueur.dy, lueur.r * 0.8);
    }
    for (const r of m.ressorts) trouer(r.x, SOL - 30, 70);
    for (const f of m.plateformes) if (f.wagon) trouer(f.x + f.l / 2, f.y, 90);
    for (const e of m.ennemis) if (e.etat !== 'enterre') trouer(e.x, e.y - 26, 62);
    for (const t of m.tirs) trouer(t.x, t.y, 48);
    // Un piège qui frappe ne se cache jamais dans le noir.
    for (const b of m.niveau.balanciers ?? []) {
      const { x: px, y } = boule(b, m.t);
      trouer(px, y, 58);
    }
    for (const f of m.niveau.flammes ?? []) trouer(f.x, SOL - 40, 62);
    for (const b of m.niveau.presses ?? [])
      trouer(b.x, SOL - sousPresse(avantPresse(m, b)) - 24, 66);
    // Un rayon et sa ligne d'avertissement se voient sur toute leur longueur.
    for (const e of m.ennemis) {
      const r = rayon(e);
      if (!r) continue;
      const bout = e.dir > 0 ? cam + l : cam;
      const [px, large] = [Math.min(r.x, bout), Math.abs(bout - r.x)];
      if (r.vertical) v.fillRect((r.x - cam - 12) / 4, r.y / 4, 6, (SOL - r.y) / 4);
      else v.fillRect((px - cam) / 4, (r.y - 10) / 4, large / 4, 5);
    }
    for (const b of m.bonus) trouer(b.x, b.y - 12, 50);
    this.ctx.globalAlpha = Math.min(1, (x - zone.x) / 160, (zone.x + zone.l - x) / 160);
    this.ctx.drawImage(voile, 0, 0, voile.width * 4, HAUTEUR_VUE);
    this.ctx.globalAlpha = 1;
  }

  /** Les tapis roulants et, au plafond, les presses qui attendent leur tour. */
  private tapis(m: Monde, cam: number): void {
    const l = this.toile.width;
    for (const t of m.niveau.tapis ?? [])
      if (t.x < cam + l && t.x + t.l > cam) dessinerTapis(this.ctx, this.p, t, m.t);
    for (const { x, decalage } of m.niveau.presses ?? [])
      if (visible(x, cam, l)) this.presse(x, avantPresse(m, { decalage }), 0, theme(m.niveau.id));
  }

  private presse(x: number, avant: number, descend = 0, decor?: Theme): void {
    if (decor?.desert) dessinerBloc(this.ctx, this.p, x, avant);
    else if (decor?.chateau) dessinerHerse(this.ctx, this.p, x, avant);
    else if (decor?.fete) dessinerPoids(this.ctx, x, avant, this.t);
    else dessinerPresse(this.ctx, this.p, x, avant, descend);
    if (avant > PRESSE.alerte || avant < 0) return;
    this.repere(x, avant);
    this.eclairer(x, SOL - 90, 90);
  }

  /** Les champignons ressorts : ils s'écrasent quand on retombe dessus. */
  private ressorts(m: Monde, cam: number): void {
    for (const r of m.ressorts) {
      if (!visible(r.x, cam, this.toile.width)) continue;
      const plat = r.t < 7;
      if (theme(m.niveau.id).chateau) {
        this.eclairer(r.x, SOL - 26, 100);
        dessinerChampignon(this.ctx, r.x, r.t);
        continue;
      }
      if (theme(m.niveau.id).fete) {
        this.eclairer(r.x, SOL - 26, 100);
        dessinerTrampoline(this.ctx, this.p, r.x, r.t);
        continue;
      }
      if (theme(m.niveau.id).detour) {
        dessinerCoussin(this.ctx, r.x, r.t);
        continue;
      }
      if (theme(m.niveau.id).prehistoire) {
        this.eclairer(r.x, SOL - 26, 100);
        const saute = Math.sin(r.t / 2.4) * 0.22 * Math.max(0, 1 - r.t / 30);
        poser(this.ctx, this.p, 'champi-bond', r.x, SOL + 3, {
          echelleY: plat ? 0.6 : 1 + saute,
          echelleX: plat ? 1.25 : 1,
        });
        continue;
      }
      this.eclairer(r.x, SOL - 26, 110 + Math.sin(m.t / 15 + r.x) * 8, this.spectre);
      poser(this.ctx, this.p, plat ? 'rebond-ecrase' : 'rebond-champi', r.x, SOL + 3, {
        echelleY: plat ? 1 : 1 + Math.sin(r.t / 2.4) * 0.22 * Math.max(0, 1 - r.t / 30),
      });
    }
  }

  /** Une nappe de brume qui dérive. */
  private nappes(decalage: number, y: number): void {
    const l = this.brume.width;
    let x = -Math.round(((decalage % l) + l) % l);
    for (; x < this.toile.width; x += l) this.ctx.drawImage(this.brume, x, y);
  }

  /** Quelques chauves-souris devant la lune. */
  private chauvesSouris(t: number, cam: number): void {
    const { ctx } = this;
    const tour = this.toile.width + 260;
    ctx.fillStyle = '#1a1626';
    for (let i = 0; i < 7; i++) {
      const vitesse = 0.55 + (i % 3) * 0.17;
      const avance = t * vitesse + i * 173 + cam * 0.1;
      const x = Math.round(tour - 130 - (avance % tour));
      const y = Math.round(92 + ((i * 37) % 64) + Math.sin(t / 26 + i * 2) * 9);
      const aile = Math.round(Math.sin(t / 5 + i) * 3);
      ctx.fillRect(x - 1, y - 1, 3, 4);
      ctx.fillRect(x - 4, y - aile, 3, 2);
      ctx.fillRect(x + 2, y - aile, 3, 2);
      ctx.fillRect(x - 7, y - aile * 2 + 1, 3, 2);
      ctx.fillRect(x + 5, y - aile * 2 + 1, 3, 2);
    }
  }

  private objet(nom: NomSprite, x: number, y: number, teinte: Teinte = 'normal'): void {
    if (x > -160 && x < this.toile.width + 160) poser(this.ctx, this.p, nom, x, y, { teinte });
  }

  private repeter(
    nom: NomSprite,
    decalage: number,
    y: number,
    miroir: boolean,
    teinte: Teinte = 'normal',
  ): void {
    const { l, h } = taille(nom);
    for (let i = Math.floor(decalage / l); i * l - decalage < this.toile.width; i++) {
      const x = Math.round(i * l - decalage);
      // Les lointains se répètent en miroir : leurs bords tombent toujours juste.
      if (miroir && i % 2 !== 0) poser(this.ctx, this.p, nom, x + l, y, { retourne: true, teinte });
      else morceau(this.ctx, this.p, nom, { x: 0, y: 0, l, h }, x, y, teinte);
    }
  }

  private plateformes(
    m: Monde,
    cam: number,
    { passerelle, desert, chateau, fete, detour }: Theme,
  ): void {
    const parti = m.niveau.trou && m.coulee !== null ? m.coulee : -Infinity;
    const { ctx, p } = this;
    const { nom, dessus, coupe, suspendue = false, pieds = false, flotte = false } = passerelle;
    const { l } = taille(nom);
    // Une tranche droite des poteaux, entre le plateau et les pieds.
    const pied = 8;
    const tranche = { x: 0, y: coupe, l, h: pied };
    for (const f of m.plateformes) {
      if (f.x + f.l < parti || f.wagon || !visible(f.x + f.l / 2, cam, this.toile.width)) continue;
      if (f.reste !== undefined) {
        dessinerCrouton(ctx, f, m.t);
        continue;
      }
      if (chateau) {
        dessinerPassage(ctx, p, f, chateau === 'dedans');
        continue;
      }
      if (detour) {
        dessinerPlanche(ctx, p, f, detour);
        continue;
      }
      if (fete) {
        dessinerAuvent(ctx, p, f, fete, m.t);
        continue;
      }
      if (f.verre && !suspendue) {
        this.vitre(f);
        continue;
      }
      if (pieds) {
        this.caisse(f, passerelle);
        continue;
      }
      if (suspendue) {
        if (porte(f)) this.dalle(f, passerelle);
        continue;
      }
      const x = f.x + (f.l - l) / 2;
      const haut = f.y - dessus;
      if (flotte) {
        const bas = haut + taille(nom).h - 3;
        if (desert) dessinerMagie(ctx, x, bas, l, m.t);
        else dessinerReacteurs(ctx, x, bas, l, m.t);
        morceau(ctx, p, nom, { x: 0, y: 0, l, h: taille(nom).h }, x, haut);
        continue;
      }
      // Les poteaux descendent jusqu'au sol, quelle que soit la hauteur.
      for (let y = haut + coupe; y < SOL; y += pied) morceau(ctx, p, nom, tranche, x, y);
      morceau(ctx, p, nom, { x: 0, y: 0, l, h: coupe }, x, haut);
    }
  }

  /** Une grande caisse sur ses pieds d'acier croisés, boulonnés au toit. */
  private caisse(f: Plateforme, { nom, dessus, coupe }: Theme['passerelle']): void {
    const { ctx, p } = this;
    const { l, h } = taille(nom);
    const x = Math.round(f.x + (f.l - l) / 2);
    const bas = f.y - dessus + h - 3;
    const haut = SOL - bas;
    const [gauche, droite] = [x + 16, x + l - 22];
    for (const [couleur, large] of [
      ['#17121a', 8],
      ['#5c5663', 4],
    ] as const) {
      ctx.fillStyle = couleur;
      const bord = (8 - large) / 2;
      for (const px of [gauche, droite]) ctx.fillRect(px + bord, bas, large, haut);
      for (let i = 0; i <= droite - gauche; i += 3) {
        const y = bas + ((haut - 8) * i) / (droite - gauche);
        ctx.fillRect(gauche + i + bord, Math.round(y) + bord, 4, large);
        ctx.fillRect(droite - i + bord, Math.round(y) + bord, 4, large);
      }
    }
    morceau(ctx, p, nom, { x: 0, y: coupe, l, h: h - coupe }, x, f.y - dessus + coupe);
  }

  /** Une dalle pendue à ses chaînes. Fendue de lave, elle tremble sous les pattes et tombera. */
  private dalle(f: Plateforme, { nom, dessus, coupe }: Theme['passerelle']): void {
    const { ctx, p } = this;
    const { l, h } = taille(nom);
    const maillon = 20;
    const x = f.x + (f.l - l) / 2 + (f.casse > 0 ? (f.casse % 4 < 2 ? 1 : -1) : 0);
    const haut = f.y - dessus;
    for (let y = haut - maillon; y > -maillon; y -= maillon)
      morceau(ctx, p, nom, { x: 0, y: 0, l, h: maillon }, x, y);
    morceau(ctx, p, nom, { x: 0, y: 0, l, h }, x, haut);
    if (!f.verre) return;
    const chaud = f.casse > 0 ? 1 : 0.5;
    this.eclairer(f.x + f.l / 2, f.y + 6, 130 * chaud + 40);
    const milieu = haut + coupe + (h - coupe) / 2;
    for (let i = 0; i < 9; i++) {
      const fx = Math.round(x + 14 + i * ((l - 28) / 9));
      ctx.fillStyle = f.casse > VERRE.tient / 2 && f.casse % 8 < 4 ? '#fff6dc' : '#ff8a24';
      ctx.fillRect(fx, Math.round(milieu - 4 + ((i * 5) % 7)), 7, 2);
      ctx.fillRect(fx + 5, Math.round(milieu - 6 + ((i * 5) % 7)), 2, 6);
    }
  }

  /** Une plaque de verglas : lisse, brillante, on voit de loin où ça va glisser. */
  private glace(m: Monde, cam: number): void {
    const { ctx } = this;
    for (const g of m.niveau.glace ?? []) {
      if (g.x > cam + this.toile.width || g.x + g.l < cam) continue;
      for (let i = 0; i < g.l; i += 4) {
        const h = Math.round(4 + Math.min(1, Math.min(i, g.l - 4 - i) / 20) * 12);
        ctx.fillStyle = '#2f7fae';
        ctx.fillRect(g.x + i, SOL - 4, 4, h + 2);
        ctx.fillStyle = '#7fd8f4';
        ctx.fillRect(g.x + i, SOL - 3, 4, h - 2);
      }
      ctx.fillStyle = '#e8fbff';
      ctx.fillRect(g.x + 4, SOL - 4, g.l - 8, 2);
      for (let i = 16; i < g.l - 30; i += 46)
        for (let k = 0; k < 4; k++)
          ctx.fillRect(g.x + i + ((i * 7) % 13) - k * 3, SOL + k * 2, 8, 2);
    }
  }

  /** Le blizzard : des traits blancs qui filent dans le sens où il pousse. */
  private vent(m: Monde): void {
    if (m.vent === 0) return;
    const { ctx } = this;
    const l = this.toile.width + 120;
    ctx.fillStyle = `rgba(232, 248, 255, ${Math.min(0.6, Math.abs(m.vent) * 0.45)})`;
    for (let i = 0; i < 26; i++) {
      const avance = m.t * (9 + (i % 4) * 2) * Math.sign(m.vent) + i * 211;
      const x = ((avance % l) + l) % l;
      ctx.fillRect(Math.round(x) - 60, 30 + ((i * 73) % 250), 26 + (i % 5) * 9, i % 3 ? 1 : 2);
    }
  }

  private boue(m: Monde, cam: number, [fond, matiere, reflet]: Theme['flaque']): void {
    const { ctx } = this;
    for (const b of m.niveau.boue) {
      if (b.x > cam + this.toile.width || b.x + b.l < cam) continue;
      if (m.niveau.lave === 'soupe') {
        dessinerCuve(ctx, b, m.t);
        continue;
      }
      for (let i = 0; i < b.l; i += 4) {
        const epais = Math.min(1, Math.min(i, b.l - 4 - i) / 26);
        const h = Math.round(3 + epais * 9);
        const x = b.x + i;
        const y = SOL - 3 + Math.round(Math.sin(x / 13 + m.t / 34));
        ctx.fillStyle = fond;
        ctx.fillRect(x, y, 4, h + 3);
        ctx.fillStyle = matiere;
        ctx.fillRect(x, y, 4, h);
        ctx.fillStyle = reflet;
        ctx.fillRect(x, y, 4, 1);
      }
      for (let k = 0; k * 60 < b.l - 30; k++) {
        const t = (m.t + k * 37) % 90;
        const r = 1 + Math.floor(t / 14);
        if (t < 50) ctx.fillRect(b.x + 30 + k * 60, SOL - 1 - r, r * 2, r * 2);
      }
    }
  }

  /** Ce qu'on voit sous le train : le ballast et les rails, qui défilent. */
  private voie(x0: number, x1: number, roule: number): void {
    const { ctx } = this;
    const l = x1 - x0;
    if (l <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, SOL - 5, l, HAUTEUR_VUE);
    ctx.clip();
    ctx.fillStyle = '#1a1016';
    ctx.fillRect(x0, SOL - 5, l, HAUTEUR_VUE);
    ctx.fillStyle = '#2c1c22';
    ctx.fillRect(x0, SOL + 34, l, 40);
    // Les traverses vont trop vite pour l'œil : on les étire.
    const pas = 34;
    const decalage = (roule * 11) % pas;
    for (let x = Math.floor(x0 / pas) * pas - decalage; x < x1 + pas; x += pas) {
      ctx.fillStyle = '#4a3230';
      ctx.fillRect(Math.round(x), SOL + 46, 20, 5);
      ctx.fillStyle = '#5e4038';
      ctx.fillRect(Math.round(x) + 6, SOL + 58, 22, 6);
    }
    for (const [y, e] of [
      [SOL + 42, 3],
      [SOL + 53, 4],
    ] as const) {
      ctx.fillStyle = '#8f8a94';
      ctx.fillRect(x0, y, l, e);
      ctx.fillStyle = '#e6dcd2';
      ctx.fillRect(x0, y, l, 1);
    }
    ctx.restore();
  }

  /** Les trous entre deux wagons, avec leur attelage ; et le bout du train qui s'en va. */
  private trous(m: Monde, cam: number, roule: number): void {
    const { ctx, p } = this;
    for (const b of m.niveau.boue) {
      if (b.x > cam + this.toile.width + 20 || b.x + b.l < cam - 20) continue;
      this.voie(b.x, b.x + b.l, roule);
      const { l } = taille('attelage');
      for (let x = b.x + b.l / 2 - Math.floor(b.l / l / 2) * l; x < b.x + b.l; x += l)
        if (b.l < 180) poser(ctx, p, 'attelage', x, SOL + 40 + (m.t % 14 < 7 ? 1 : 0));
      // La tranche des deux wagons, et leur bord jaune : on voit de loin où sauter.
      for (const [x, sens] of [
        [b.x, 1],
        [b.x + b.l, -1],
      ] as const) {
        ctx.fillStyle = '#17121a';
        ctx.fillRect(sens > 0 ? x - 3 : x - 5, SOL - 5, 8, HAUTEUR_VUE);
        ctx.fillStyle = '#6e6874';
        ctx.fillRect(sens > 0 ? x - 1 : x - 3, SOL - 4, 4, HAUTEUR_VUE);
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = i % 2 ? '#17121a' : '#ffc23e';
          ctx.fillRect(x - (sens > 0 ? 6 * (i + 1) : -6 * i), SOL - 4, 6, 4);
        }
      }
    }
    if (m.coulee === null || m.coulee < cam - 30) return;
    // Le toit est arraché derrière le héros : des planches et des étincelles volent.
    const front = Math.round(m.coulee);
    this.voie(cam - 20, front, roule);
    this.eclairer(front, SOL + 6, 190);
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = i % 2 ? '#8a4a34' : '#17121a';
      ctx.fillRect(front - 3, SOL - 4 + i * 8, 4 + ((i * 7 + (m.t >> 2)) % 11), 7);
    }
    for (let i = 0; i < 7; i++) {
      const t = (m.t * 1.6 + i * 23) % 90;
      const [x, y] = [front - 6 - t * (2 + (i % 3)), SOL - 10 - t * 1.9 + (t * t) / 34 - i * 3];
      const nom = (['roue', 'caisse', 'baches', 'charbon'] as const)[i % 4]!;
      const e = nom === 'baches' ? 0.7 : 0.9;
      poser(ctx, p, nom, x, y, { angle: -t / 9 - i, echelleX: e, echelleY: e });
      ctx.fillStyle = i % 2 ? '#ffd75e' : '#fff6dc';
      ctx.fillRect(Math.round(front - t * 3.2), Math.round(SOL - 2 - ((i * 13 + t) % 34)), 5, 2);
    }
  }

  /** Le vide entre les ponts, et les bouches d'air qui aident à le passer. */
  private vide(m: Monde, cam: number): void {
    const l = this.toile.width;
    for (const b of m.niveau.boue) {
      if (b.x > cam + l + 20 || b.x + b.l < cam - 20) continue;
      // Sous l'avion, le vide est bien plus large que l'écran.
      const x = Math.max(b.x, cam - 60);
      if (theme(m.niveau.id).chateau) {
        dessinerOubliette(this.ctx, { x, l: Math.min(b.x + b.l, cam + l + 60) - x }, m.t);
        continue;
      }
      if (theme(m.niveau.id).detour) {
        dessinerCrevasse(this.ctx, { x, l: Math.min(b.x + b.l, cam + l + 60) - x }, m.t);
        continue;
      }
      if (theme(m.niveau.id).fete) {
        dessinerFilet(this.ctx, { x, l: Math.min(b.x + b.l, cam + l + 60) - x }, m.t);
        continue;
      }
      if (theme(m.niveau.id).desert) {
        dessinerPuits(this.ctx, { x, l: Math.min(b.x + b.l, cam + l + 60) - x }, m.t);
        continue;
      }
      dessinerVide(
        this.ctx,
        { x, l: Math.min(b.x + b.l, cam + l + 60) - x },
        m.t,
        theme(m.niveau.id).prehistoire,
      );
    }
    for (const x of m.niveau.souffles ?? [])
      if (
        visible(x, cam, l) &&
        !['prehistoire', 'neon', 'desert'].some((k) => k in theme(m.niveau.id))
      )
        dessinerSouffle(this.ctx, this.p, x, m.t);
  }

  /** Les failles, et les sources de bulles qui aident à les passer. */
  private failles(m: Monde, cam: number): void {
    const l = this.toile.width;
    for (const b of m.niveau.boue) {
      if (b.x > cam + l + 20 || b.x + b.l < cam - 20) continue;
      const premiere = Math.max(0, Math.floor((cam - 60 - b.x) / ECART_BULLES));
      const x = b.x + premiere * ECART_BULLES;
      dessinerFaille(this.ctx, { x, premiere, l: Math.min(b.x + b.l, cam + l + 60) - x }, m.t);
    }
    for (const x of m.niveau.souffles ?? [])
      if (visible(x, cam, l)) {
        this.eclairer(x, SOL - 40, 110, this.spectre);
        dessinerSource(this.ctx, this.p, x, m.t);
      }
  }

  /** Le vide sous la station. */
  private champ(m: Monde, cam: number): void {
    for (const b of m.niveau.boue)
      if (b.x < cam + this.toile.width + 20 && b.x + b.l > cam - 20)
        dessinerChamp(this.ctx, b, m.t);
  }

  private barrieres(m: Monde, cam: number): void {
    for (const b of m.niveau.barrieres ?? []) {
      if (!visible(b.x, cam, this.toile.width)) continue;
      const avant = avantFlamme(m, b);
      if (theme(m.niveau.id).neon) dessinerCourant(this.ctx, this.p, b.x, avant, m.t);
      else dessinerBarriere(this.ctx, this.p, b.x, avant, m.t);
      if (avant > 0) continue;
      for (const y of [60, 170, SOL - 20]) this.eclairer(b.x, y, 110, this.spectre);
    }
  }

  /** Les rayons des soucoupes, des robots et de l'Empereur. */
  private rayon(e: Ennemi, cam: number): void {
    const r = rayon(e);
    if (!r || e.vie <= 0) return;
    dessinerRayon(this.ctx, r, e.dir > 0 ? cam + this.toile.width : cam, this.t);
    this.eclairer(r.x, r.y, r.avant > 0 ? 80 - r.avant : 130, this.spectre);
  }

  /** Un bras de mer entre deux navires : leurs flancs plongent dans l'eau. */
  private bras(m: Monde, cam: number): void {
    const { ctx } = this;
    const [ombre, corps, bord] = theme(m.niveau.id).prehistoire
      ? ['#4a4438', '#7a7058', '#7cb83c']
      : theme(m.niveau.id).desert
        ? ['#6a3c1c', '#b87838', '#ffd890']
        : ['#5e3a24', '#8a5a34', '#c98a4a'];
    for (const b of m.niveau.boue) {
      if (b.x > cam + this.toile.width + 20 || b.x + b.l < cam - 20) continue;
      if (theme(m.niveau.id).chateau) {
        dessinerDouve(ctx, b, m.t);
        continue;
      }
      dessinerMer(ctx, b.x, b.x + b.l, SOL + 12, m.t);
      for (const [x, clair] of [
        [b.x - 5, false],
        [b.x + b.l - 5, true],
      ] as const) {
        ctx.fillStyle = '#1c100e';
        ctx.fillRect(x, SOL - 6, 10, HAUTEUR_VUE);
        ctx.fillStyle = clair ? corps! : ombre!;
        ctx.fillRect(x + 2, SOL - 4, 6, HAUTEUR_VUE);
        ctx.fillStyle = bord!;
        ctx.fillRect(x + 1, SOL - 5, 8, 3);
      }
    }
  }

  /** Le chariot qui va et vient au fond d'un trou, chargé de caisses jusqu'à hauteur de toit. */
  private chariot(f: Plateforme, nom: NomSprite): void {
    const { ctx, p } = this;
    const [x, y, l] = [Math.round(f.x), Math.round(f.y), f.l];
    poser(ctx, p, nom, x + l / 2, SOL + 58);
    const h = SOL + 30 - y;
    ctx.fillStyle = '#17121a';
    ctx.fillRect(x - 1, y - 1, l + 2, h + 2);
    ctx.fillStyle = '#8a5a3a';
    ctx.fillRect(x + 1, y + 1, l - 2, h - 2);
    ctx.fillStyle = '#a8724a';
    ctx.fillRect(x + 1, y + 1, l - 2, 5);
    ctx.fillStyle = '#5e3a2a';
    for (let k = 14; k < h - 4; k += 11) ctx.fillRect(x + 1, y + k, l - 2, 2);
    ctx.fillStyle = '#5c5663';
    for (const px of [x + 1, x + l / 2 - 3, x + l - 7]) ctx.fillRect(px, y + 6, 6, h - 8);
  }

  /** Une poutre de signal : le feu rouge prévient au bord, puis elle passe. */
  private poutre(x: number, y: number, attend: number, bord: number, t: number): void {
    const { ctx } = this;
    if (attend <= 0) {
      poser(ctx, this.p, 'poutre', x, y);
      this.eclairer(x - 60, y + 10, 70);
      this.eclairer(x + 60, y + 10, 70);
      return;
    }
    // Toute la hauteur où il ne faut pas être, en pointillés.
    ctx.fillStyle = t % 12 < 6 ? 'rgba(255, 194, 62, 0.75)' : 'rgba(255, 90, 31, 0.55)';
    for (let k = 0; k < 40; k++) ctx.fillRect(bord - k * 26 - ((t * 2) % 26), y - 1, 12, 3);
    this.eclairer(bord - 14, y, 110);
    ctx.fillStyle = '#17121a';
    ctx.fillRect(bord - 26, y - 12, 22, 24);
    ctx.fillStyle = t % 12 < 6 ? '#ff5a3a' : '#ffc23e';
    ctx.fillRect(bord - 22, y - 8, 14, 16);
    ctx.fillStyle = '#fff6dc';
    ctx.fillRect(bord - 20, y - 6, 4, 4);
  }

  /** Le hurlement du fantôme : des arcs de son qui filent au-dessus des oreilles. */
  private cri(x: number, y: number, t: number): void {
    const { ctx } = this;
    this.eclairer(x, y, 90, this.spectre);
    for (let k = 0; k < 3; k++) {
      const h = 11 + ((t + k * 5) % 8) - k * 2;
      ctx.fillStyle = k ? '#8ae8ff' : '#f4ffff';
      for (let i = -h; i <= h; i += 3)
        ctx.fillRect(Math.round(x + k * 9 + (i * i) / 26 - 4), Math.round(y + i), 4, 3);
    }
  }

  /** Le crochet du capitaine et sa chaîne, jusqu'à sa manche. */
  private crochet(x: number, y: number, boss: Ennemi | undefined): void {
    const { ctx } = this;
    const [bx, by] = [boss ? boss.x - 46 : x, boss ? boss.y - 64 : y];
    for (let i = 0; i < 1; i += 8 / Math.max(8, Math.hypot(bx - x, by - y))) {
      const [cx, cy] = [Math.round(x + 10 + (bx - x - 10) * i), Math.round(y + (by - y) * i ** 3)];
      ctx.fillStyle = '#17121a';
      ctx.fillRect(cx - 3, cy - 2, 6, 5);
      ctx.fillStyle = '#c3cad6';
      ctx.fillRect(cx - 2, cy - 1, 4, 3);
    }
    this.eclairer(x, y, 44);
    poser(ctx, this.p, 'crochet', x, y, { retourne: true });
  }

  /** Un charbon : il tourne en l'air, puis reste à brûler sur le toit. */
  private charbon(x: number, y: number, pose: boolean, reste: number): void {
    const { ctx } = this;
    this.eclairer(x, y, 50);
    if (pose) {
      const force = Math.min(1, reste / 20);
      for (const [couleur, l, h] of [
        ['#ff6a1f', 8, 20],
        ['#ffb52e', 6, 14],
        ['#fff0a8', 3, 8],
      ] as const) {
        ctx.fillStyle = couleur;
        for (let i = -l; i <= l; i += 2) {
          const haut = h * force * (1 - Math.abs(i) / (l + 2)) + Math.sin(i + reste * 0.5) * 2;
          if (haut > 0) ctx.fillRect(Math.round(x) + i, Math.round(SOL - 2 - haut), 2, haut);
        }
      }
    }
    poser(ctx, this.p, 'charbon', x, pose ? SOL - 6 : y, { angle: pose ? 0 : reste * 0.2 });
  }

  /** Le mur de lave : une vague épaisse qui bouillonne au bord gauche. */
  private coulee(m: Monde, cam: number, sx: number): void {
    if (m.coulee === null) return;
    const { ctx } = this;
    const front = m.coulee - cam + sx;
    if (front < -30) return;
    this.eclairer(front, SOL - 60, 340);
    for (let y = SOL - COULEE.h; y < HAUTEUR_VUE; y += 4) {
      // Ventrue en bas, elle déferle en haut.
      const part = (y - SOL + COULEE.h) / COULEE.h;
      const vague = Math.sin(y / 11 + m.t / 6) * 5 + Math.sin(y / 5 - m.t / 9) * 3;
      const bord = Math.round(front + vague + (part < 0.18 ? 16 * (1 - part / 0.18) - 14 : 0));
      for (const [couleur, recul] of [
        ['#fff0a8', 0],
        ['#ffb52e', 5],
        ['#ff6a1f', 13],
        ['#d83c14', 32],
      ] as const) {
        ctx.fillStyle = couleur;
        ctx.fillRect(0, y, Math.max(0, bord - recul), 4);
      }
    }
    // Sa surface ondule.
    const haut = SOL - COULEE.h;
    for (let x = 0; x < front - 8; x += 4) {
      const y = Math.round(
        haut - 3 + Math.sin(x / 17 + m.t / 13) * 4 + Math.sin(x / 7 - m.t / 8) * 2,
      );
      for (const [couleur, d, h] of [
        ['#ff6a1f', 6, 14],
        ['#ffb52e', 2, 6],
        ['#fff0a8', 0, 3],
      ] as const) {
        ctx.fillStyle = couleur;
        ctx.fillRect(x, y + d, 4, h);
      }
    }
    // Des courants plus clairs, et des croûtes noires, poussés vers l'avant.
    for (let i = 0; i < 22; i++) {
      const l = 26 + ((i * 13) % 34);
      const x = Math.round(front - 24 - l - ((((i * 97 + m.t * -0.6) % 420) + 420) % 420));
      const y = haut + 26 + ((i * 41) % (HAUTEUR_VUE - haut - 34));
      const croute = i % 4 === 0;
      for (let k = 0; k < l; k += 4) {
        const dy = Math.round(Math.sin((x + k) / 10 + m.t / 20 + i) * 3);
        const bout = k === 0 || k >= l - 4;
        ctx.fillStyle = croute ? '#4a1812' : i % 3 ? '#ff7a1c' : '#ffb52e';
        if (x + k < front - 14) ctx.fillRect(x + k, y + dy, 4, croute ? (bout ? 4 : 8) : 3);
        if (!croute) continue;
        ctx.fillStyle = '#ff8a24';
        if (x + k < front - 14) ctx.fillRect(x + k, y + dy + (bout ? 4 : 8), 4, 2);
      }
    }
  }

  /** Le geyser : ça bout, puis une colonne de lave. */
  private geyser(x: number, reste: number, t: number): void {
    const { ctx } = this;
    const pousse = Math.min(1, (GEYSER.duree - reste) / 5 + 0.15, reste / 6);
    if (reste > GEYSER.duree) {
      this.eclairer(x, SOL - 4, 50 + (GEYSER.alerte + GEYSER.duree - reste) * 1.5);
      this.repere(x, t);
      ctx.fillStyle = t % 6 < 3 ? '#ffd75e' : '#ff8a24';
      for (let i = 0; i < 5; i++) {
        const h = (t + i * 9) % 18;
        ctx.fillRect(Math.round(x - 11 + i * 5), SOL - 2 - h, 3, 3);
      }
      return;
    }
    this.eclairer(x, SOL - 60, 210);
    const nom = 'geyser';
    poser(ctx, this.p, nom, x + (t % 4 < 2 ? 1 : -1), SOL + 4, {
      echelleY: (pousse * (GEYSER.h + 8)) / taille(nom).h,
    });
  }

  /** Celles qui guettent encore, accrochées au plafond. */
  private stalactites(m: Monde, cam: number, nom: NomSprite): void {
    const { ctx } = this;
    for (const s of m.stalactites) {
      if (s.t > STALACTITE.tremble || !visible(s.x, cam, this.toile.width)) continue;
      const x = s.x + (s.t > 0 ? (s.t % 4 < 2 ? 2 : -2) : 0);
      poser(ctx, this.p, nom, x, STALACTITE.pointe);
      if (s.t > 0) this.repere(s.x, s.t);
    }
  }

  private action(m: Monde, cam: number, decor: Theme): void {
    const { ctx, p } = this;
    const l = this.toile.width;
    assombrir(ctx, m, HAUTEUR_VUE);
    for (const f of m.plateformes)
      if (f.wagon && visible(f.x, cam, l)) {
        if (decor.chateau) dessinerRadeau(ctx, p, f, decor.chateau === 'dedans', m.t);
        else if (decor.detour) dessinerCabine(ctx, f, m.t);
        else if (decor.fete) dessinerGondole(ctx, p, f, m.t);
        else if (decor.prehistoire || decor.neon || decor.desert)
          poser(
            ctx,
            p,
            decor.wagon,
            f.x + f.l / 2,
            f.y + taille(decor.wagon).h - 6 + Math.sin(m.t / 22),
          );
        else if (m.niveau.trou === 'mer')
          poser(ctx, p, decor.wagon, f.x + f.l / 2, f.y + 41 + Math.sin(m.t / 22) * 1.5);
        else if (m.niveau.trou === 'ciel') poser(ctx, p, decor.wagon, f.x + f.l / 2, f.y + 28);
        else if (m.niveau.trou === 'faille')
          poser(ctx, p, decor.wagon, f.x + f.l / 2, f.y + 57 + Math.sin(m.t / 24) * 1.5);
        else if (m.niveau.trou === 'espace')
          poser(ctx, p, decor.wagon, f.x + f.l / 2, f.y + 28 + (m.t % 20 < 10 ? 1 : 0));
        else if (m.niveau.trou) this.chariot(f, decor.wagon);
        else poser(ctx, p, decor.wagon, f.x + f.l / 2, SOL + 5);
      }
    for (const o of m.obstacles)
      if (visible(o.x, cam, l))
        poser(ctx, p, o.type === 'sacs' ? decor.barricade : o.type, o.x, SOL + 3, {
          teinte: o.touche > 3 ? 'blanc' : 'normal',
        });
    for (const b of m.bonus) {
      if (b.type === 'ecrou') {
        this.ecrou(b);
        continue;
      }
      if (b.type !== 'carotte' && b.type !== 'mais') {
        this.eclairer(b.x, b.y - 14, 70);
        dessinerFusil(ctx, p, b.type, b.x, b.y - 14 + Math.sin(b.t / 9) * 2);
        continue;
      }
      this.eclairer(b.x, b.y - 12, 46);
      const y = b.y - 3 + Math.sin(b.t / 9) * 2;
      poser(ctx, p, b.type === 'carotte' ? 'carotte' : 'mais-dore', b.x, y);
    }
    for (const e of m.ennemis) {
      if (e.type === 'haricot' && e.etat === 'elan')
        dessinerLigne(ctx, e.x + e.dir * 40, e.dir > 0 ? cam + l : cam, e.y - 14, e.t);
      // Le harpon et la charge du Commandant suivent une ligne, montrée d'avance.
      if (e.type === 'plongeur' && e.etat === 'lance' && e.t < PLONGEUR.visee)
        dessinerLigne(ctx, e.x + e.dir * 30, e.dir > 0 ? cam + l : cam, e.y - PLONGEUR.canon, e.t);
      if (e.type === 'requin' && e.etat === 'elan')
        dessinerLigne(ctx, e.x + e.dir * 40, e.dir > 0 ? cam + l : cam, e.y - 14, e.t);
      if (e.type === 'commandant' && e.etat === 'charge' && e.t > COMMANDANT.suit)
        dessinerLigne(ctx, cam, e.x - 64, e.y - 22, e.t);
      if (e.type === 'reine' && e.etat === 'charge' && e.t > REINE.suit)
        dessinerLigne(ctx, cam, e.x - 52, e.y - 26, e.t);
      if (e.type === 'baudroie' && e.etat === 'charge' && e.t > ATTAQUES.suit)
        dessinerLigne(ctx, cam, e.x - 60, e.y - 26, e.t);
      if (e.type === 'helichou' && e.etat === 'charge' && e.t > ATTAQUES.suit)
        dessinerLigne(ctx, cam, e.x - 50, e.y - 34, e.t);
      dessinerMire(ctx, e, l);
      dessinerPhare(ctx, e);
      dessinerFil(ctx, e);
      dessinerBande(ctx, m, e);
      // Là où le vautour ou la gargouille va se planter.
      if (
        ['vautour', 'gargouille'].includes(e.type) &&
        e.ancre &&
        ['elan', 'bond'].includes(e.etat)
      )
        this.repere(e.ancre, e.t);
      if (e.type === 'comte' && e.ancre !== undefined) this.repere(e.ancre, e.t);
      dessinerCible(ctx, e, m.t);
      const vise = morsure(m, e);
      if (vise?.bout === null) dessinerLigne(ctx, cam, e.x - 50, vise.y, e.t);
      if (dessinerMorsure(ctx, p, m, e)) continue;
      if (visible(e.x, cam, l)) this.ennemi(e, elanAuTrou(m, e));
      if (e.type === 'meduse') {
        dessinerDecharge(ctx, e);
        this.eclairer(e.x, e.y - 26, e.etat === 'frappe' ? 190 : 70);
      }
      this.rayon(e, cam);
    }
    if (this.ami) this.dessinAmi.dessiner(ctx, this.ami, m.niveau, m.t);
    this.heros(m);
    if (m.niveau.monture) dessinerMonture(ctx, p, m.niveau.monture, m.joueur, m.t);
    if (m.niveau.vol) dessinerAvion(ctx, p, m.niveau.vol, m.joueur, m.t);
    for (const t of m.tirs) {
      if (t.type === 'mais') {
        const e = t.gros ? 1.9 : 1;
        if (t.gros) this.eclairer(t.x, t.y, 52);
        const o = { angle: t.reste * 0.5, echelleX: e, echelleY: e };
        poser(ctx, p, t.id % 2 ? 'mais-1' : 'mais-2', t.x, t.y, o);
      } else if (t.type === 'roquette') {
        const e = t.gros ? 1.8 : 1;
        this.eclairer(t.x, t.y, 40 * e);
        const o = { angle: Math.atan2(t.vy, t.vx), echelleX: e, echelleY: e };
        poser(ctx, p, 'roquette', t.x, t.y, o);
      } else if (t.type === 'brasier') {
        const k = t.gros ? 1.9 : 1.15;
        // Trois langues par tir : le jet reste d'un seul tenant.
        for (const d of [4, 2, 0])
          this.langue(
            t.x - t.vx * d,
            t.y - t.vy * d,
            Math.min(1, (t.reste + d) / BRASIER.duree),
            k,
          );
      } else if (t.type === 'boule') {
        this.eclairer(t.x, t.y, t.gros ? 70 : 34, this.spectre);
        dessinerBoule(ctx, t.x, t.y, t.gros ? 13 : 6, t.x / 9);
      } else if (t.type === 'pois') {
        this.eclairer(t.x, t.y, 28);
        // Les nôtres sont blancs, comme le popcorn : on ne les confond pas avec ceux des légumes.
        poser(ctx, p, 'petit-pois', t.x, t.y, { teinte: t.ami ? 'blanc' : 'normal' });
      } else if (t.type === 'givre') {
        this.eclairer(t.x, t.y, 40, this.spectre);
        dessinerFlocon(ctx, t.x, t.y, 5 + (t.reste % 8 < 4 ? 1 : 0));
      } else if (t.type === 'neige') {
        const e = 1.35;
        poser(ctx, p, 'boule-neige', t.x, t.y, { angle: t.x / 9, echelleX: e, echelleY: e });
      } else if (t.type === 'cube') {
        this.eclairer(t.x, t.y, 44, this.spectre);
        poser(ctx, p, 'cube', t.x, t.y, { angle: t.reste * 0.1 });
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (dessinerTirDetour(ctx, p, t, m.t, { ou: decor.detour, boss: trouverBoss(m) })) {
        if (['spore', 'moisi', 'goutte', 'sauce', 'balle'].includes(t.type))
          this.eclairer(t.x, t.y, t.attend ? 70 : 40);
        if (t.type === 'tentacule') this.eclairer(t.x, SOL - 20, 70);
        if (
          (t.type === 'geyser' && t.reste > GEYSER.duree) ||
          (t.type === 'tentacule' && t.reste > TENTACULE.duree)
        )
          this.repere(t.x, m.t);
        else if (t.cible !== undefined && t.type !== 'tentacule' && t.type !== 'geyser')
          this.repere(t.cible, m.t);
      } else if (t.type === 'tentacule') {
        this.eclairer(t.x, SOL - 30, 120, this.spectre);
        if (t.reste > TENTACULE.duree) this.repere(t.x, m.t);
        dessinerTentacule(ctx, t.x, t.reste, m.t);
      } else if (
        dessinerTirFete(ctx, p, t, m.t, {
          fete: decor.fete !== undefined,
          heros: m.joueur.heros,
        })
      ) {
        if (!['auto', 'noyau', 'haltere', 'tarte', 'nacelle', 'petard', 'jongle'].includes(t.type))
          this.eclairer(t.x, Math.min(t.y, SOL - 14), t.type === 'cerceau' ? 130 : 44);
        if (t.type === 'geyser' && t.reste > GEYSER.duree) this.repere(t.x, m.t);
        else if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (dessinerTirChateau(ctx, p, t, m.t, decor.chateau !== undefined)) {
        if (!['herse', 'cage', 'maree', 'mur', 'trait'].includes(t.type))
          this.eclairer(t.x, t.y, 40);
        else if (t.type === 'mur') for (const h of [30, 90, 150]) this.eclairer(t.x, SOL - h, 90);
        if (t.type === 'geyser' && t.reste > GEYSER.duree) this.repere(t.x, m.t);
        else if (t.cible !== undefined && t.type !== 'herse' && t.type !== 'cage')
          this.repere(t.cible, m.t);
      } else if (
        dessinerTirPyramides(ctx, p, t, m.t, {
          desert: decor.desert === true,
          boss: trouverBoss(m),
        })
      ) {
        if (t.type !== 'rune' && t.type !== 'larme') this.eclairer(t.x, t.y, 36);
        if (t.cible !== undefined && t.type !== 'rune') this.repere(t.cible, m.t);
      } else if (dessinerTirNeon(ctx, p, t, m.t, decor.neon !== undefined)) {
        // Un pneu noir reste noir.
        if (t.type !== 'pneu' && t.type !== 'petit-roulant')
          this.eclairer(t.x, t.y, t.type === 'faisceau' ? 120 : 40, this.spectre);
        if (t.cible !== undefined && t.type !== 'faisceau') this.repere(t.cible, m.t);
      } else if (
        dessinerTirBoss(ctx, p, t, m.t, {
          mer: m.niveau.nage === true,
          boss: trouverBoss(m),
        })
      ) {
        this.eclairer(t.x, t.y, 44);
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (dessinerTirMer(ctx, p, t, m.t)) {
        this.eclairer(t.x, t.y, 40, this.spectre);
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (dessinerTirDino(ctx, p, t, m.t)) {
        this.eclairer(t.x, t.y, 30);
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (t.type === 'onde') {
        if (t.attend) dessinerSecousse(ctx, t, m.t);
        else this.onde(t.x, m.t);
      } else if (t.type === 'geyser') this.geyser(t.x, t.reste, m.t);
      else if (t.type === 'guitare') {
        this.eclairer(t.x, t.y, 60);
        const r = 10 + (1 - t.reste / FUSILS.guitare.reste) * 14;
        dessinerAccord(ctx, t.x, t.y, r, Math.atan2(t.vy, t.vx));
      } else if (t.type === 'braise') {
        this.eclairer(t.x, t.y, 36);
        poser(ctx, p, 'mais-1', t.x, t.y, { angle: t.reste * 0.4 });
        ctx.fillStyle = t.reste % 4 < 2 ? '#ff8a24' : '#ffd75e';
        for (let k = 1; k < 4; k++)
          ctx.fillRect(
            Math.round(t.x - t.vx * k * 2) - 2,
            Math.round(t.y - t.vy * k * 2) - 2,
            5 - k,
            5 - k,
          );
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (t.type === 'feu') {
        this.eclairer(t.x, t.y, 74);
        const e = 0.8;
        poser(ctx, p, 'meteore', t.x, t.y, { angle: t.reste * 0.15, echelleX: e, echelleY: e });
      } else if (t.type === 'echalote') {
        this.eclairer(t.x, t.y, 60);
        poser(ctx, p, 'echalote-gonfle', t.x, t.y + 18, { retourne: t.vx < 0 });
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (t.type === 'meteore') {
        this.eclairer(t.x, t.y, 80);
        this.trainee(t.x, t.y, t.vx, t.vy, t.reste);
        const pierre = decor.prehistoire ? 'etoile-feu' : 'meteore';
        poser(ctx, p, pierre, t.x, t.y, { angle: t.reste * 0.1 });
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (t.type === 'charbon') {
        this.charbon(t.x, t.y, t.vx === 0 && t.y >= SOL - CHARBON.h, t.reste);
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (t.type === 'soupe') {
        this.eclairer(t.x, t.y, 50, this.spectre);
        dessinerSoupe(ctx, p, t, CHARBON.h);
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (t.type === 'fouet') {
        this.eclairer(t.x, t.y, 34);
        poser(ctx, p, 'fouet', t.x, t.y, { angle: t.reste * 0.35 });
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (t.type === 'fusees') {
        this.eclairer(t.x, t.y, 34);
        const o = { angle: Math.atan2(t.vy, t.vx), echelleX: 0.75, echelleY: 0.75 };
        poser(ctx, p, 'roquette', t.x, t.y, { ...o, teinte: 'blanc' });
      } else if (t.type === 'laser') {
        this.eclairer(t.x, t.y, 50, this.spectre);
        for (const [couleur, e] of [
          ['#38e6f7', 3],
          ['#f4ffff', 1],
        ] as const) {
          ctx.fillStyle = couleur;
          for (let k = 0; k < 9; k++)
            ctx.fillRect(
              Math.round(t.x - (t.vx * k) / 4) - e,
              Math.round(t.y - (t.vy * k) / 4) - e,
              e * 2,
              e * 2,
            );
        }
      } else if (t.type === 'orbe') {
        this.eclairer(t.x, t.y, 60, this.spectre);
        const e = 0.95 + Math.sin(t.reste / 4) * 0.12;
        poser(ctx, p, 'orbe', t.x, t.y, { echelleX: e, echelleY: e });
      } else if (t.type === 'meteorite') {
        this.eclairer(t.x, t.y, 60, this.spectre);
        for (let k = 9; k > 0; k--) {
          ctx.fillStyle = k < 4 ? '#ffc8f2' : k < 7 ? '#ff5ad8' : '#8a2aa8';
          const c = 15 - k;
          ctx.fillRect(
            Math.round(t.x - t.vx * k * 2 - c / 2),
            Math.round(t.y - t.vy * k * 2 - c / 2),
            c,
            c,
          );
        }
        poser(ctx, p, 'meteorite', t.x, t.y, { angle: t.reste * 0.1 });
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (t.type === 'cle') {
        this.eclairer(t.x, t.y, 30);
        poser(ctx, p, 'cle', t.x, t.y, { angle: t.reste * 0.35 });
      } else if (t.type === 'bombe') {
        this.eclairer(t.x, t.y, 34);
        const angle = t.roule ? t.x / 11 : Math.sin(t.reste / 5) * 0.4;
        poser(ctx, p, 'bombe-artichaut', t.x, t.y, { angle });
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (t.type === 'presse') {
        const avant = t.reste - PRESSE.pose - PRESSE.monte;
        // Elle arrive de tout en haut, et y retourne.
        const debut = Math.max(0, avant - PRESSE.chute - PRESSE.alerte + 24) * 8;
        this.presse(t.x, avant, debut + Math.max(0, 20 - t.reste) * 8);
      } else if (t.type === 'conserve') {
        this.eclairer(t.x, t.y, 34);
        // Autour de son milieu, et blanche comme tous nos tirs.
        const angle = t.reste * 0.3;
        const [dx, dy] = [-Math.sin(angle) * 10, Math.cos(angle) * 10];
        const o = { angle, echelleX: 0.5, echelleY: 0.5, teinte: 'blanc' as const };
        poser(ctx, p, 'soldat-ferme', t.x + dx, t.y + dy, o);
      } else if (t.type === 'tonneau')
        poser(ctx, p, 'tonneau', t.x, t.y, { angle: t.x / TONNEAU.r, teinte: 'normal' });
      else if (t.type === 'crochet') this.crochet(t.x, t.y, trouverBoss(m));
      else if (t.type === 'canon') {
        this.eclairer(t.x, t.y, 34);
        // Blanc, comme tous nos tirs : on ne le confond pas avec ceux des canonniers.
        poser(ctx, p, 'boulet-fer', t.x, t.y - 2, { angle: t.x / 10, teinte: 'blanc' });
      } else if (t.type === 'boulet-fer') {
        if (!t.roule) this.eclairer(t.x, t.y, 30);
        poser(ctx, p, 'boulet-fer', t.x, t.y, { angle: t.x / 10 });
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (t.type === 'gousse') {
        this.eclairer(t.x, t.y, 34, this.spectre);
        poser(ctx, p, 'gousse', t.x, t.y, { angle: t.reste * 0.22 });
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (t.type === 'flammeche' || t.type === 'follets') {
        // Les nôtres sont blancs ; ceux des légumes, bleus, s'éteignent d'un tir.
        this.eclairer(t.x, t.y, 60, this.spectre);
        const e = 1 + Math.sin(t.reste / 3) * 0.12;
        const o = { echelleX: t.ami ? 0.8 : e, echelleY: t.ami ? 0.8 : 1 / e };
        const angle = Math.atan2(t.vy, t.vx) + Math.PI / 2;
        poser(ctx, p, 'flammeche', t.x, t.y, { ...o, angle, teinte: t.ami ? 'blanc' : 'normal' });
      } else if (t.type === 'cri') this.cri(t.x, t.y, t.reste);
      else if (t.type === 'poutre') this.poutre(t.x, t.y, t.reste, cam + this.toile.width, m.t);
      else if (t.type === 'vapeur')
        dessinerVapeur(ctx, t.x, t.y, 5 + (1 - t.reste / FUSILS.vapeur.reste) * 13, t.reste);
      else if (t.type === 'flammes') this.langue(t.x, t.y, t.reste / FUSILS.flammes.reste);
      else if (t.type === 'couvercle') {
        this.eclairer(t.x, t.y, 44);
        dessinerCouvercle(ctx, t.x, t.y, 9, t.reste);
      } else if (t.type === 'pioche') {
        this.eclairer(t.x, t.y, 34);
        const angle = t.reste * 0.4;
        poser(ctx, p, 'pioche', t.x, t.y, { angle, teinte: t.ami ? 'blanc' : 'normal' });
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (t.type === 'stalactite') {
        poser(ctx, p, decor.pendu, t.x, t.y + 6);
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else if (t.type === 'fleuron' || t.type === 'bulbe') {
        this.eclairer(t.x, t.y, 40);
        const petit = t.type === 'bulbe';
        const e = petit ? 0.42 : 1;
        const nom = petit ? 'oignon-a' : 'fleuron';
        poser(ctx, p, nom, t.x, t.y + (petit ? 10 : 0), {
          teinte: t.ami ? 'blanc' : 'normal',
          angle: petit ? 0 : t.reste * 0.12,
          echelleX: e,
          echelleY: e,
        });
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      } else {
        this.eclairer(t.x, t.y, 60);
        // Le dessin traîne ses flammes en haut à gauche.
        poser(ctx, p, 'boulet', t.x, t.y, { angle: Math.atan2(t.vy, t.vx) - Math.PI / 4 });
        if (t.cible !== undefined) this.repere(t.cible, m.t);
      }
    }
    this.particules.dessiner(ctx, p, (x, y, r) => this.eclairer(x, y, r));
  }

  /** La queue de feu d'une pierre : large et claire contre elle, fine et rouge au bout. */
  private trainee(x: number, y: number, vx: number, vy: number, t: number): void {
    const { ctx } = this;
    const v = Math.hypot(vx, vy) || 1;
    for (let k = 14; k > 0; k--) {
      const d = 6 + k * 4;
      const tremble = Math.sin(k * 2.1 + t * 0.9) * (1 + k * 0.22);
      const c = Math.max(2, Math.round(17 - k * 1.1));
      ctx.fillStyle = k < 4 ? '#fff0a8' : k < 8 ? '#ffb52e' : k < 12 ? '#ff7a1c' : '#c8421c';
      const [px, py] = [x - (vx / v) * d + tremble, y - (vy / v) * d];
      ctx.fillRect(Math.round(px - c / 2), Math.round(py - c / 2), c, c);
    }
  }

  /** Une bouffée de lance-flammes : blanche au canon, rouge et large au bout. */
  private langue(x: number, y: number, reste: number, taille = 1): void {
    const { ctx } = this;
    const r = Math.round((3 + (1 - reste) * 8) * taille);
    this.eclairer(x, y, 30 + r * 4);
    ctx.fillStyle = reste > 0.7 ? '#fff6dc' : reste > 0.45 ? '#ffd75e' : '#ff8a24';
    ctx.fillRect(Math.round(x - r), Math.round(y - r / 2), r * 2, r);
    ctx.fillRect(Math.round(x - r / 2), Math.round(y - r), r, r * 2);
  }

  /** Un écrou d'or qui tourne ; il clignote avant de disparaître. */
  private ecrou(b: Bonus): void {
    if (b.t > ECROUS.duree - 120 && b.t % 10 < 4) return;
    const { ctx } = this;
    const demi = [6, 5, 3, 1, 3, 5][Math.floor((b.t + b.id * 7) / 5) % 6]!;
    const [x, y] = [Math.round(b.x), Math.round(b.y) - 9];
    this.eclairer(x, y, 34);
    // Six côtés : les coins du haut et du bas sont coupés.
    for (const [couleur, d, h] of [
      ['#3a2208', demi + 1, 7],
      ['#f2a51e', demi, 6],
    ] as const) {
      ctx.fillStyle = couleur;
      ctx.fillRect(x - d, y - h + 2, d * 2, h * 2 - 4);
      ctx.fillRect(x - Math.ceil(d / 2), y - h, Math.ceil(d / 2) * 2, h * 2);
    }
    ctx.fillStyle = '#ffe98a';
    ctx.fillRect(x - demi, y - 4, Math.max(1, demi - 1), 5);
    if (demi < 3) return;
    ctx.fillStyle = '#5a3408';
    ctx.fillRect(x - demi + 3, y - 2, demi * 2 - 6 || 1, 4);
  }

  /** Onde de choc : une gerbe de dalles qui court au ras du sol. */
  private onde(x: number, t: number): void {
    const { ctx } = this;
    for (let i = -3; i <= 3; i++) {
      const h = Math.max(3, 21 - Math.abs(i) * 5 + Math.round(Math.sin(t * 0.9 + i * 2) * 3));
      const px = Math.round(x + i * 5) - 2;
      ctx.fillStyle = '#3a4632';
      ctx.fillRect(px - 1, SOL - h - 1, 7, h + 3);
      ctx.fillStyle = i % 2 ? '#8b9a6c' : '#c9d39a';
      ctx.fillRect(px, SOL - h, 5, h);
      ctx.fillStyle = '#fff6c8';
      ctx.fillRect(px, SOL - h, 5, 2);
    }
  }

  /** Jets de gaz : une grille au sol, des étincelles d'avertissement, puis la flamme. */
  private flammes(m: Monde, cam: number): void {
    const { ctx } = this;
    for (const f of m.niveau.flammes ?? []) {
      if (!visible(f.x, cam, this.toile.width)) continue;
      if (theme(m.niveau.id).prehistoire) poser(ctx, this.p, 'geyser-roche', f.x, SOL + 6);
      else this.grille(f.x);
      const reste = avantFlamme(m, f);
      if (reste > FLAMME.alerte) continue;
      if (reste > 0) {
        // Ça crachote de plus en plus fort.
        this.eclairer(f.x, SOL - 6, 40 + (FLAMME.alerte - reste));
        ctx.fillStyle = m.t % 6 < 3 ? '#ffd75e' : '#ff8a24';
        for (let i = 0; i < 4; i++) {
          const h = (m.t * 2 + i * 9) % 22;
          ctx.fillRect(f.x - 9 + i * 6 + (h % 3), SOL - 4 - h, 2, 3);
        }
        continue;
      }
      const brule = FLAMME.periode - ((m.t + f.decalage) % FLAMME.periode);
      const pousse = Math.min(1, (FLAMME.duree - brule) / 6 + 0.2, brule / 8);
      this.eclairer(f.x, SOL - 44, 190);
      for (const [couleur, part, large] of [
        ['#c8321a', 1, 14],
        ['#ff8a24', 0.86, 11],
        ['#ffd75e', 0.64, 7],
        ['#fff6dc', 0.36, 4],
      ] as const) {
        ctx.fillStyle = couleur;
        for (let i = -large; i < large; i += 2) {
          const bord = 1 - (Math.abs(i) / large) ** 2;
          const vague = Math.sin(i * 0.7 + m.t * 0.6) + Math.sin(i * 0.31 - m.t * 0.43);
          const h = Math.round((FLAMME.h * part * bord + vague * 6) * pousse);
          if (h > 0) ctx.fillRect(f.x + i, SOL - 2 - h, 2, h);
        }
      }
    }
  }

  private grille(x: number): void {
    const { ctx } = this;
    ctx.fillStyle = '#140d14';
    ctx.fillRect(x - 15, SOL - 3, 30, 7);
    ctx.fillStyle = '#b06a3a';
    ctx.fillRect(x - 14, SOL - 2, 28, 5);
    ctx.fillStyle = '#2a1a1a';
    for (let i = 0; i < 4; i++) ctx.fillRect(x - 11 + i * 6, SOL - 1, 4, 3);
  }

  /** Une vitre de la verrière : elle se fend, clignote, puis tombe. */
  private vitre(f: Plateforme): void {
    if (!porte(f)) return;
    const { ctx } = this;
    const [x, y] = [f.x, f.y - 2 + (f.casse > 0 ? Math.round(Math.sin(f.casse)) : 0)];
    // Deux câbles la suspendent à la verrière.
    ctx.fillStyle = '#1c2a2c';
    for (const cx of [x + 5, x + f.l - 7]) ctx.fillRect(cx, 0, 2, y);
    ctx.fillStyle = '#10181c';
    ctx.fillRect(x - 1, y - 1, f.l + 2, 9);
    ctx.fillStyle = '#5b7f86';
    ctx.fillRect(x, y, f.l, 7);
    ctx.fillStyle = f.casse > VERRE.tient / 2 && f.casse % 8 < 4 ? '#ffe9b8' : '#9fd6d8';
    ctx.fillRect(x + 2, y + 1, f.l - 4, 4);
    ctx.fillStyle = '#e8ffff';
    for (let i = 8; i < f.l - 12; i += 26) ctx.fillRect(x + i, y + 1, 9, 1);
    ctx.fillStyle = '#17343a';
    const fentes = Math.ceil((f.casse / VERRE.tient) * 9);
    for (let i = 0; i < fentes; i++) {
      const fx = x + 6 + ((i * 47) % (f.l - 14));
      ctx.fillRect(fx, y + 1, 1, 3);
      ctx.fillRect(fx + 1, y + 3, 3, 1);
    }
  }

  /** Là où un tir en cloche va tomber. */
  private repere(x: number, t: number): void {
    const { ctx } = this;
    const clair = t % 12 < 6;
    const e = clair ? 16 : 14;
    ctx.fillStyle = clair ? '#ffdf5e' : '#ff5a1f';
    ctx.fillRect(Math.round(x - e), SOL - 1, 9, 2);
    ctx.fillRect(Math.round(x + e - 9), SOL - 1, 9, 2);
    ctx.fillRect(Math.round(x - 1), SOL - 3, 3, 5);
  }

  private ombre(x: number, l: number, y: number = SOL): void {
    this.ctx.fillStyle = 'rgba(12, 6, 10, 0.4)';
    this.ctx.fillRect(Math.round(x - l / 2), Math.round(y), l, 3);
    this.ctx.fillRect(Math.round(x - l / 2 + 3), Math.round(y) - 1, l - 6, 5);
  }

  private eclairer(x: number, y: number, r: number, lueur = this.lueur): void {
    const { ctx } = this;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(lueur, x - r / 2, y - r / 2, r, r);
    ctx.globalCompositeOperation = 'source-over';
  }

  private heros(m: Monde): void {
    const { ctx, p } = this;
    const j = m.joueur;
    const retourne = j.dir < 0;
    const nom = (pose: string): NomSprite => `${j.heros}-${pose}` as NomSprite;
    const assis = j.selle ? MONTURE.selle : 0;
    if (j.avion !== 1) this.ombre(j.x, 34, j.auSol ? j.y : SOL);
    if (j.ko) {
      poser(ctx, p, nom('ko'), j.x, j.y + 3, { retourne, angle: j.auSol ? 0 : -0.4 * j.dir });
      return;
    }
    const blesse = INVINCIBLE_APRES_COUP - j.invincible;
    if (blesse > 8 && j.invincible > 0 && m.t % 6 < 2) return;
    if (j.bonus > 0) this.eclairer(j.x, j.y - 26, 90 + Math.sin(m.t / 6) * 10);
    if (fonce(j)) this.eclairer(j.x, j.y - 22, 130);
    const court = j.auSol && !j.selle && Math.abs(j.vx) > 0.4;
    const pas = Math.floor(m.t / 5) % 4;
    const lance = j.elan > 0 && !(j.heros === 'mimou' && j.elan < FONCE.reste);
    const pose = lance ? 'elan' : !j.auSol ? 'saut' : court ? COURSE[pas]! : 'repos';
    const respire = !court && j.auSol && m.t % 60 < 30;
    const teinte = blesse >= 0 && blesse <= 8 ? 'blanc' : 'normal';
    const rebond = court && pas % 2 === 1 ? 2 : 0;
    poser(ctx, p, nom(pose), j.x, j.y + 3 - rebond - assis, {
      retourne,
      echelleY: respire ? 0.985 : j.vy < -2 ? 1.05 : 1,
      teinte,
    });
    // L'arme tourne autour de l'épaule, à l'angle exact du stick, et recule dans son axe.
    const tire = j.depuisTir < 3;
    const recul = tire ? (j.heros === 'chocolat' ? 5 : 2) : 0;
    const { x, y } = tenue(j);
    const angle = retourne ? -j.visee : j.visee;
    const epaule = {
      x: j.x + (x - Math.cos(j.visee) * recul) * j.dir,
      y: j.y + y - Math.sin(j.visee) * recul - rebond,
    };
    poser(ctx, p, nom('arme'), epaule.x, epaule.y, { retourne, angle, teinte });
    if (!tire) return;
    const canon = bouche(j);
    if (j.heros === 'poupi' && !j.fusil) return this.eclairer(canon.x, canon.y, 80, this.spectre);
    this.eclairer(canon.x, canon.y, 80);
    poser(ctx, p, 'flamme', canon.x, canon.y, { angle, retourne });
  }

  /** `saut` : à quelle hauteur il passe au-dessus d'un trou. */
  private ennemi(e: Ennemi, saut = 0): void {
    if (e.type === 'tank') return this.tank(e);
    if (e.type === 'brocolosse') return this.brocolosse(e);
    if (e.type === 'baron') return this.baron(e);
    if (e.type === 'frigo') return this.frigo(e);
    if (e.type === 'roi') return this.roi(e);
    if (e.type === 'loco') return this.loco(e);
    if (e.etat === 'enterre') {
      // Rien ne dépasse, sauf un petit tas de terre qui frémit.
      this.ctx.fillStyle = '#2c1a14';
      this.ctx.fillRect(Math.round(e.x) - 14 + (e.t % 40 < 4 ? 1 : 0), SOL - 4, 28, 5);
      this.ctx.fillStyle = '#5a3a26';
      this.ctx.fillRect(Math.round(e.x) - 10 + (e.t % 40 < 4 ? 1 : 0), SOL - 6, 20, 3);
      return;
    }
    if (e.type === 'fantome') return this.fantome(e);
    if (e.type === 'reine' && e.etat === 'charge') return this.pique(e);
    if (e.type === 'ankylo' && ['elan', 'charge'].includes(e.etat)) {
      const angle = e.etat === 'elan' ? e.t * 0.3 * e.dir : e.x / 20;
      const o = { angle, teinte: e.touche > 3 ? ('blanc' as const) : ('normal' as const) };
      this.ombre(e.x, 34);
      poser(this.ctx, this.p, 'ankylo-boule', e.x, e.y - 22, o);
      this.gel(e);
      return;
    }
    if (POSES_BOSS[e.type]) return this.boss(e, POSES_BOSS[e.type]!);
    const vole = VOLENT.includes(e.type) || ['balance', 'parachute'].includes(e.etat);
    this.ombre(e.x, vole ? 18 : 28, !vole && e.y >= CIME && e.vy === 0 ? e.y : SOL);
    let pose = Math.floor(e.t / (e.type === 'tomate' ? 5 : 8)) % 2 ? 'b' : 'a';
    const o: OptionsSprite = { retourne: e.dir < 0, teinte: e.touche > 3 ? 'blanc' : 'normal' };
    let x = e.x;
    const monde2 = POSES[e.type]?.(e, o);
    if (monde2) {
      pose = monde2.pose;
      x += monde2.dx ?? 0;
      saut -= monde2.dy ?? 0;
      if (e.type === 'vampire' && e.etat === 'dort') {
        // Pendue à une liane.
        this.ctx.fillStyle = '#24381c';
        this.ctx.fillRect(Math.round(e.x) - 1, 0, 3, e.y - ENNEMIS.vampire.h);
      }
      if (e.etat === 'balance') this.corde(e);
    } else if (e.type === 'pois') pose = e.etat !== 'canon' ? 'a' : e.t > 26 ? 'attaque' : 'b';
    else if (e.type === 'oignon') pose = e.etat !== 'lance' ? 'a' : e.t > 32 ? 'attaque' : 'b';
    else if (e.type === 'radis')
      pose = e.etat === 'lance' && e.t > 30 ? 'attaque' : e.vx === 0 ? 'b' : pose;
    else if (e.type === 'ail') {
      if (e.etat === 'dort') {
        // Pendu à une racine.
        this.ctx.fillStyle = '#2a1c18';
        this.ctx.fillRect(Math.round(e.x) - 1, 0, 3, e.y - 38);
        pose = 'dort';
      } else if (e.etat === 'elan') x += e.t % 4 < 2 ? 2 : -2;
    } else if (e.type === 'chourave') {
      const boule = e.etat === 'elan' || e.etat === 'charge';
      if (boule) {
        const angle = e.etat === 'elan' ? e.t * 0.3 * e.dir : e.x / 17;
        poser(this.ctx, this.p, 'chourave-boule', x, e.y - 15, { angle, teinte: o.teinte! });
        this.gel(e);
        return;
      }
      pose = e.etat === 'attente' ? 'aie' : 'a';
      if (e.etat === 'marche' && e.t % 16 < 8) o.echelleY = 0.94;
    } else if (e.type === 'epi') {
      pose = e.etat === 'lance' && e.t > 18 ? 'attaque' : e.vx === 0 ? 'a' : pose;
      this.eclairer(e.x, e.y - 46, 54);
    } else if (e.type === 'navet') {
      const frappe = (e.t - NAVET.visee + NAVET.ecart) % NAVET.ecart;
      if (e.etat === 'lance') pose = e.t >= NAVET.visee && frappe < 16 ? 'frappe' : 'leve';
      else pose = 'a';
      if (e.etat !== 'lance' && e.vx !== 0 && e.t % 16 < 8) o.echelleY = 0.95;
    } else if (e.type === 'echalote') {
      if (e.etat === 'elan') {
        pose = 'gonfle';
        x += e.t % 4 < 2 ? 1 : -1;
        this.eclairer(e.x, e.y - 18, 50 + e.t);
      }
    } else if (e.type === 'bandit') {
      pose = e.etat === 'bond' ? 'attaque' : e.etat === 'marche' ? pose : 'a';
      if (e.etat === 'elan') {
        o.echelleY = 0.86;
        x += e.t % 4 < 2 ? 1 : -1;
      }
    } else if (e.type === 'draisine') {
      if (e.etat === 'pose') pose = 'freine';
      else pose = Math.floor(e.t / (e.etat === 'charge' ? 4 : 9)) % 2 ? 'b' : 'a';
      if (e.etat === 'elan') x += e.t % 4 < 2 ? 2 : -2;
      if (e.etat === 'pose' && e.t < DRAISINE.freine / 2) this.eclairer(e.x, e.y - 4, 70);
    } else if (e.type === 'chauffeur') {
      if (e.etat === 'lance') pose = e.t > CHAUFFEUR.visee ? 'attaque' : 'b';
      else pose = 'a';
      if (e.etat !== 'lance' && e.vx !== 0 && e.t % 16 < 8) o.echelleY = 0.95;
      if (pose === 'b') this.eclairer(e.x + e.dir * 26, e.y - 24, 60);
    } else if (e.type === 'poireau')
      pose = e.etat === 'canon' && e.t > 26 ? 'attaque' : e.vx === 0 ? 'b' : pose;
    else if (e.type === 'celeri') {
      pose = e.etat === 'elan' || e.etat === 'charge' ? 'b' : e.etat === 'bond' ? 'attaque' : 'a';
      if (e.etat === 'elan') x += e.t % 4 < 2 ? 1 : -1;
      // Il tourne sur lui-même en l'air.
      if (e.etat === 'bond') o.echelleX = Math.cos(e.y / 9) || 0.1;
    } else if (e.type === 'glacon') {
      pose = e.bouclier <= 0 ? 'libre' : e.bouclier < GLACON.glace * 0.6 ? 'b' : 'a';
      if (e.etat === 'elan') {
        x += e.t % 4 < 2 ? 2 : -2;
        if (e.bouclier <= 0) o.echelleY = 0.86;
      }
    } else if (e.type === 'piment') {
      this.eclairer(e.x - e.dir * 12, e.y - 12, 44);
      if (e.etat === 'bond') pose = 'attaque';
      else if (e.etat === 'elan') x += e.t % 4 < 2 ? 2 : -2;
    } else if (e.type === 'aubergine') {
      if (e.etat === 'frappe') pose = 'attaque';
      else if (e.bouclier <= 0) pose = 'aie';
      else if (e.etat === 'elan') {
        o.echelleY = 1.08;
        x += e.t % 4 < 2 ? 1 : -1;
      }
    } else if (e.etat === 'elan') {
      // Se tasse avant de bondir : le signal pour sauter.
      pose = 'a';
      o.echelleX = 1.1;
      o.echelleY = 0.88;
    } else if (e.etat === 'gonfle') {
      pose = 'attaque';
      o.echelleX = o.echelleY = 1 + e.t / 130 + (e.t % 6 < 3 ? 0.05 : 0);
      this.eclairer(e.x, e.y - 18, 60 + e.t);
    } else if (e.etat === 'bond' || e.vy > 0) pose = 'attaque';
    // Tant qu'on voit à travers le fantôme, rien ne le touche.
    if (translucide(e)) this.ctx.globalAlpha = 0.42 + Math.sin(this.t / 12) * 0.08;
    poser(this.ctx, this.p, `${e.type}-${pose}` as NomSprite, x, e.y + 3 - saut, o);
    this.ctx.globalAlpha = 1;
    this.gel(e);
  }

  /** La corde du matelot, jusqu'en haut de l'écran. */
  private corde(e: Ennemi): void {
    const { ctx } = this;
    const haut = e.ancre ?? e.x;
    for (let y = -4; y < e.y - 44; y += 4) {
      const x = Math.round(haut + ((e.x - haut) * (y + 4)) / (e.y - 40));
      ctx.fillStyle = '#2a1a12';
      ctx.fillRect(x - 2, y, 5, 4);
      ctx.fillStyle = y % 8 ? '#c99a5a' : '#8a6234';
      ctx.fillRect(x - 1, y, 3, 4);
    }
  }

  /** Les boss du monde 2 : même façon de respirer, de trembler et de s'énerver pour tous. */
  private boss(e: Ennemi, poseDe: (e: Ennemi, visee: boolean) => string): void {
    const attaque = !['attente', 'arrive'].includes(e.etat);
    const visee = attaque && e.t < CAPITAINE.visee;
    const pose = poseDe(e, visee);
    this.ombre(e.x, ENNEMIS[e.type].l);
    if (e.type === 'artichaut' && ['charge', 'tombe'].includes(e.etat) && e.ancre)
      this.repere(e.ancre, e.t);
    if (e.type === 'empereur' && enBoule(e)) {
      // Il tourne sur lui-même, et une flèche de poussière montre qu'il va partir.
      const angle = visee ? Math.sin(e.t * 0.7) * 0.12 : e.x / 44;
      const [dx, dy] = [-Math.sin(angle) * 50, Math.cos(angle) * 50];
      const y = e.y - 46;
      this.eclairer(e.x, y, 150, this.spectre);
      const o = { angle, teinte: e.touche > 3 ? ('pale' as const) : ('normal' as const) };
      poser(this.ctx, this.p, 'empereur-boule', e.x + dx, y + dy, o);
      return;
    }
    if (e.type === 'tortue' && e.etat === 'charge') return dessinerToupie(this.ctx, this.p, e);
    if (dessinerBossPyramides(this.ctx, this.p, e)) return;
    if (dessinerRoulade(this.ctx, this.p, e, visee)) return;
    if (vaTomber(e)) this.repere(e.x, e.t);
    if (['rhubarbe', 'baleine', 'sumo', 'robochou'].includes(e.type) && e.etat === 'bond')
      this.repere(chute(e), e.t);
    // Là où le long cou va s'abattre.
    if (e.type === 'diplo' && e.etat === 'frappe' && pose === 'pret')
      for (const d of [COU.pres + 16, (COU.pres + COU.loin) / 2, COU.loin - 10])
        this.repere(e.x - d, e.t);
    if (e.type === 'pince' && e.etat === 'bond') this.repere(e.x + e.vx * (PINCE.vol - e.t), e.t);
    if (e.type === 'kraken' && e.etat === 'aspire')
      dessinerTourbillon(this.ctx, e.x - 26, e.y - 62, e.t);
    if (e.type === 'empereur' && e.vie < e.vieMax / 2)
      dessinerFeuilles(this.ctx, this.p, e.x, e.y - 56, e.t);
    const marche = e.etat === 'arrive' ? Math.abs(Math.sin(e.t / 9)) * 4 : 0;
    if (e.vie < e.vieMax / 2) this.eclairer(e.x, e.y - 60, 190 + Math.sin(e.t / 6) * 20);
    const x = e.x + (visee ? (e.t % 4 < 2 ? 1 : -1) : 0);
    // Le tonneau qu'il va pousser se voit d'avance : on sait qu'il faudra sauter.
    if (e.type === 'capitaine' && e.etat === 'canon' && visee)
      poser(this.ctx, this.p, 'tonneau', x - 44, SOL - TONNEAU.r);
    // Le maître ninja s'efface dans sa fumée ; le métro est déjà dessiné tourné vers nous.
    this.ctx.globalAlpha = 1 - efface(e);
    poser(this.ctx, this.p, `${e.type}-${pose}` as NomSprite, x, e.y + 4 - marche, {
      retourne: e.type === 'metro' ? false : e.type !== 'sensei' || e.dir < 0,
      // Le tournis de l'Empereur : il se balance.
      angle: e.type === 'empereur' && e.etat === 'pose' ? Math.sin(e.t / 7) * 0.16 : 0,
      echelleY: e.etat === 'attente' ? 1 + Math.sin(e.t / 11) * 0.014 : 1,
      teinte: e.touche > 3 ? 'pale' : 'normal',
    });
    this.ctx.globalAlpha = 1;
  }

  /** La Reine replie ses ailes et tourne son bec vers le héros, puis file tout droit. */
  private pique(e: Ennemi): void {
    const tourne = Math.min(1, e.t / REINE.suit);
    const attend = e.t < REINE.suit + REINE.signal;
    this.ombre(e.x, ENNEMIS.reine.l);
    this.eclairer(e.x, e.y - 26, 150);
    poser(this.ctx, this.p, 'reine-pique', e.x + (attend ? (e.t % 4 < 2 ? 1 : -1) : 0), e.y - 26, {
      retourne: true,
      angle: tourne * 1.05,
      teinte: e.touche > 3 ? 'pale' : 'normal',
    });
  }

  /** Il flotte, se voit au travers, et s'efface avant de tomber en boule. */
  private fantome(e: Ennemi): void {
    const { efface, suit } = FANTOME;
    if (e.y < 0) {
      // Son ombre suit le héros, puis se fige : c'est là qu'il va tomber.
      const fige = e.etat === 'tombe' || e.t > efface + suit;
      this.ombre(e.x, fige ? 96 : 50);
      if (fige) this.repere(e.x, e.t);
      return;
    }
    const visee = ['lance', 'rugit'].includes(e.etat) && e.t < FANTOME.visee;
    const boule = e.etat === 'tombe' || e.etat === 'pose';
    const flotte = boule ? 0 : Math.sin(this.t / 25) * 5 - 6;
    let alpha = 0.92;
    if (e.etat === 'saute') alpha *= 1 - e.t / efface;
    if (e.etat === 'remonte') alpha *= Math.abs(e.t - FANTOME.revient / 2) / (FANTOME.revient / 2);
    this.ombre(e.x, 84);
    this.eclairer(e.x, e.y - 60, 230 * alpha, this.spectre);
    this.ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const nom = `fantome-${POSES_BOSS.fantome!(e, visee)}` as NomSprite;
    const x = e.x + (visee ? (e.t % 4 < 2 ? 1 : -1) : 0);
    poser(this.ctx, this.p, nom, x, e.y + 4 + flotte, {
      retourne: true,
      echelleY: e.etat === 'pose' && e.t < 10 ? 0.8 : 1,
      teinte: e.touche > 3 ? 'pale' : 'normal',
    });
    this.ctx.globalAlpha = 1;
  }

  /** Des flammèches dansent sur un légume qui brûle encore. */
  private feu(e: Ennemi): void {
    const { ctx } = this;
    const { l, h } = ENNEMIS[e.type];
    this.eclairer(e.x, e.y - h / 2, 40 + l);
    for (let i = 0; i < 4; i++) {
      const haut = 5 + ((e.feu + i * 7) % 12) / 2;
      const x = Math.round(e.x + (i - 1.5) * (l / 4));
      const y = Math.round(e.y - h * (0.45 + (i % 2) * 0.4));
      for (const [couleur, k] of [
        ['#ff6a1f', 1],
        ['#ffc23e', 0.6],
        ['#fff6dc', 0.3],
      ] as const) {
        ctx.fillStyle = couleur;
        const c = Math.max(1, Math.round(4 * k));
        ctx.fillRect(x - c, y - Math.round(haut * k), c * 2, Math.round(haut * k));
      }
    }
  }

  /** Un légume givré est pris dans un bloc, qui tremble avant de céder. */
  private gel(e: Ennemi): void {
    if (e.feu > 0) this.feu(e);
    if (e.gele <= 0) return;
    const { ctx } = this;
    const { l, h } = ENNEMIS[e.type];
    const x = Math.round(e.x - l / 2 - 5) + (e.gele < 30 && e.gele % 4 < 2 ? 1 : 0);
    const y = Math.round(e.y - h - 5);
    ctx.fillStyle = 'rgba(150, 226, 250, 0.42)';
    ctx.fillRect(x, y, l + 10, h + 7);
    ctx.fillStyle = '#e8fbff';
    ctx.fillRect(x, y, l + 10, 2);
    ctx.fillRect(x, y, 2, h + 7);
    for (let k = 0; k < 4; k++) ctx.fillRect(x + 6 + k * 2, y + 14 - k * 2, 3, 2);
    ctx.fillStyle = '#4fa8cc';
    ctx.fillRect(x + l + 8, y, 2, h + 7);
  }

  /** Dessiné tourné vers la droite, comme les autres boss : sa porte s'ouvre sur le héros. */
  private frigo(e: Ennemi): void {
    const visee = e.t < FRIGO.visee;
    let pose = 'repos';
    if (e.etat === 'aspire' || (e.etat === 'lance' && e.t > FRIGO.visee / 2)) pose = 'ouvert';
    else if (e.etat === 'pose' || (e.etat === 'saute' && e.y === SOL)) pose = 'accroupi';
    // Ombre et repère montrent où il va retomber.
    if (e.y < SOL && e.coups > 0) {
      this.ombre(e.x, 110);
      if (e.etat === 'tombe' || e.t > FRIGO.accroupi + FRIGO.suit) this.repere(e.x, e.t);
    } else if (e.y === SOL) this.ombre(e.x, 120);
    const prepare = e.etat === 'aspire' || (visee && (e.etat === 'lance' || e.etat === 'canon'));
    const tremble = prepare ? (e.t % 4 < 2 ? 1 : -1) : 0;
    poser(this.ctx, this.p, `frigo-${pose}` as NomSprite, e.x + tremble, e.y + 4, {
      retourne: true,
      echelleY: e.etat === 'attente' ? 1 + Math.sin(e.t / 11) * 0.012 : 1,
      teinte: e.touche > 3 ? 'pale' : 'normal',
    });
    if (pose === 'ouvert') this.eclairer(e.x - 14, e.y - 66, 150, this.spectre);
  }

  private roi(e: Ennemi): void {
    const colere = e.vie < e.vieMax / 2;
    const enLair = e.etat === 'bond' || e.etat === 'saute';
    let pose = colere ? 'furieux' : 'repos';
    if (e.etat === 'lance' || e.etat === 'frappe') pose = 'leve';
    else if (e.etat === 'canon') pose = 'crache';
    else if (e.etat === 'elan' || e.etat === 'pose' || enLair) pose = 'accroupi';
    this.ombre(e.x, enLair ? 80 : 110);
    if (e.etat === 'bond') this.repere(e.x + e.vx * (ROI.vol - e.t), e.t);
    const prepare = e.t < ROI.visee && ['lance', 'frappe', 'canon', 'elan'].includes(e.etat);
    const tremble = prepare ? (e.t % 4 < 2 ? 1 : -1) : 0;
    const marche = e.etat === 'arrive' ? Math.abs(Math.sin(e.t / 9)) * 4 : 0;
    if (colere) this.eclairer(e.x, e.y - 60, 210 + Math.sin(e.t / 6) * 20);
    poser(this.ctx, this.p, `roi-${pose}` as NomSprite, e.x + tremble, e.y + 4 - marche, {
      retourne: true,
      echelleY: e.etat === 'attente' ? 1 + Math.sin(e.t / 11) * 0.014 : 1,
      teinte: e.touche > 3 ? 'pale' : 'normal',
    });
    if (e.etat === 'canon')
      this.eclairer(e.x - ROI.bouche[0], e.y - ROI.bouche[1], 40 + Math.min(60, e.t * 1.5));
  }

  private loco(e: Ennemi): void {
    let pose = e.vie < e.vieMax / 2 ? 'furieux' : 'repos';
    if (e.etat === 'lance' || e.etat === 'rugit') pose = 'siffle';
    else if (e.etat === 'frappe') pose = 'crache';
    else if (e.etat === 'charge' && e.t < LOCO.visee) pose = 'recule';
    this.ombre(e.x, 100);
    const prepare = e.t < LOCO.visee && ['lance', 'frappe', 'charge', 'rugit'].includes(e.etat);
    const tremble = prepare ? (e.t % 4 < 2 ? 1 : -1) : 0;
    const roule = e.etat === 'arrive' || e.etat === 'charge' ? (e.t % 6 < 3 ? 1 : 0) : 0;
    if (pose === 'furieux') this.eclairer(e.x, e.y - 60, 190 + Math.sin(e.t / 6) * 20);
    poser(this.ctx, this.p, `loco-${pose}` as NomSprite, e.x + tremble, e.y + 4 - roule, {
      retourne: true,
      echelleY: e.etat === 'attente' ? 1 + Math.sin(e.t / 9) * 0.012 : 1,
      teinte: e.touche > 3 ? 'pale' : 'normal',
    });
    if (pose === 'crache') this.eclairer(e.x - 16, e.y - 40, 60 + Math.min(80, e.t * 2));
    // Sa fumée file en arrière.
    for (let i = 0; i < 5; i++) {
      const t = (e.t * 1.5 + i * 18) % 90;
      dessinerVapeur(this.ctx, e.x + 10 + t * 1.1, e.y - 140 - t * 0.35, 4 + t / 9, i);
    }
  }

  private brocolosse(e: Ennemi): void {
    const pas = e.t - BROCOLOSSE.visee;
    let pose = 'repos';
    if (e.etat === 'lance') pose = 'lance';
    else if (e.etat === 'frappe')
      pose = pas >= 0 && pas % BROCOLOSSE.ecartOndes < 34 ? 'frappe' : 'leve';
    this.ombre(e.x, 104);
    const prepare = pas < 0 && (e.etat === 'frappe' || e.etat === 'rugit' || e.etat === 'lance');
    const tremble = prepare ? (e.t % 4 < 2 ? 1 : -1) : 0;
    // Il marche en se dandinant, et souffle quand il se repose.
    const marche = e.etat === 'arrive' ? Math.abs(Math.sin(e.t / 9)) * 4 : 0;
    poser(this.ctx, this.p, `brocolosse-${pose}` as NomSprite, e.x + tremble, e.y + 4 - marche, {
      retourne: e.dir < 0,
      echelleY: e.etat === 'attente' ? 1 + Math.sin(e.t / 12) * 0.012 : 1,
      teinte: e.touche > 3 ? 'pale' : 'normal',
    });
    if (e.etat === 'lance') this.eclairer(e.x + 40, e.y - 104, 60);
  }

  private baron(e: Ennemi): void {
    const { ctx, p } = this;
    const teinte = e.touche > 3 ? 'pale' : 'normal';
    if (e.etat === 'creuse' && e.y >= SOL + BARON.fond) {
      this.monticule(e.x, e.t);
      // Il s'est arrêté : c'est ici que ça va percer.
      if (e.t > BARON.enfonce + BARON.suit) this.repere(e.x, e.t);
      return;
    }
    if (e.etat === 'perce') {
      // Seule la foreuse sort, tournée vers le ciel.
      const sort = Math.min(1, e.t / 5, (BARON.perce - e.t) / 8);
      const { l, h } = BARON.foret;
      ctx.save();
      ctx.beginPath();
      ctx.rect(e.x - l * 2, SOL - h - 40, l * 4, h + 42);
      ctx.clip();
      const y = SOL + 84 - h * sort + (e.t % 4 < 2 ? 1 : 0);
      poser(ctx, p, 'baron-repos', e.x + 50, y, { angle: -Math.PI / 2, teinte });
      ctx.restore();
      return this.monticule(e.x, e.t);
    }
    const prepare = e.t < BARON.visee && (e.etat === 'charge' || e.etat === 'rugit');
    const x = e.x + (prepare ? (e.t % 4 < 2 ? 1 : -1) : 0);
    const dessous = e.y > SOL;
    if (!dessous) this.ombre(e.x, 130);
    ctx.save();
    if (dessous) {
      ctx.beginPath();
      ctx.rect(e.x - 120, 0, 240, SOL + 2);
      ctx.clip();
    }
    const leve = e.etat === 'rugit' ? 'baron-leve' : 'baron-repos';
    const nom = e.vie < e.vieMax / 2 && e.etat !== 'rugit' ? 'baron-abime' : leve;
    poser(ctx, p, nom, x, e.y + 4, { retourne: e.dir < 0, teinte });
    ctx.restore();
    if (dessous) this.monticule(e.x, e.t);
  }

  /** La bosse de terre qui trahit la foreuse. */
  private monticule(x: number, t: number): void {
    const { ctx } = this;
    for (let i = -30; i <= 30; i += 4) {
      const h = Math.round((1 - (i / 32) ** 2) * 13 + Math.sin(t * 0.8 + i) * 2);
      ctx.fillStyle = '#2c1a16';
      ctx.fillRect(Math.round(x + i) - 1, SOL - h - 1, 6, h + 5);
      ctx.fillStyle = i % 8 ? '#7a4c30' : '#94623c';
      ctx.fillRect(Math.round(x + i), SOL - h, 4, h + 3);
    }
  }

  private tank(e: Ennemi): void {
    const attaque = e.etat === 'canon' || e.etat === 'mortier' || e.etat === 'charge';
    const prepare = attaque && e.t < TANK.visee;
    let nom: NomSprite = 'tank-canon';
    if (e.etat === 'mortier') nom = 'tank-mortier';
    else if (e.vie < e.vieMax / 2) nom = 'tank-abime';
    this.ombre(e.x, 110);
    const tremble = prepare ? (e.t % 4 < 2 ? 1 : -1) : 0;
    poser(this.ctx, this.p, nom, e.x + tremble, e.y + 4, {
      retourne: e.dir < 0,
      teinte: e.touche > 3 ? 'pale' : 'normal',
    });
    if (!prepare || e.etat === 'charge') return;
    const [dx, dy] = e.etat === 'canon' ? TANK.bouche : TANK.boucheMortier;
    this.eclairer(e.x - dx, e.y - dy, 20 + e.t * 1.6);
  }
}

/** La place d'un objet qui revient en boucle, un peu avant le bord gauche au plus tôt. */
const tourner = (x: number, boucle: number): number =>
  ((((x + 200) % boucle) + boucle) % boucle) - 200;

/** Un légume qui court passe d'un wagon à l'autre d'un petit bond. */
function elanAuTrou(m: Monde, e: Ennemi): number {
  if (!m.niveau.trou || e.y < SOL || ENNEMIS[e.type].boss) return 0;
  // Arrêté sur l'attelage, il ne reste pas en l'air.
  if (m.niveau.trou === 'wagons' && ['pose', 'canon', 'lance', 'elan', 'attente'].includes(e.etat))
    return 0;
  const trou = m.niveau.boue.find((b) => e.x > b.x - 10 && e.x < b.x + b.l + 10);
  if (!trou) return 0;
  return Math.sin((Math.PI * (e.x - trou.x + 10)) / (trou.l + 20)) * Math.min(34, trou.l * 0.3);
}

function visible(x: number, cam: number, l: number): boolean {
  return x > cam - 100 && x < cam + l + 100;
}

/** Un rond de lumière (ou de nuit) préparé une fois pour toutes. */
function degrade(
  l: number,
  h: number,
  r0: number,
  r1: number,
  a: string,
  b: string,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = l;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(l / 2, h / 2, r0, l / 2, h / 2, r1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, l, h);
  return c;
}

/** Une bande de brume qui se répète sans couture. */
function nappe(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 56;
  const ctx = c.getContext('2d')!;
  const bouffee = degrade(128, 128, 0, 64, 'rgba(158, 186, 196, 0.2)', 'rgba(140, 170, 184, 0)');
  for (let i = 0; i < 14; i++) {
    const [x, y, l] = [(i * 211) % 640, 6 + ((i * 17) % 22), 150 + ((i * 53) % 130)];
    for (const tour of [-640, 0]) ctx.drawImage(bouffee, x + tour, y, l, 26);
  }
  return c;
}
