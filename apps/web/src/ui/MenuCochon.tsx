import type { CSSProperties, Ref } from 'react';
import { CHAMPIGNONS, NOURRITURES, SEXES, TYPES, type Nourriture } from '@foliii/content';
import type { Cochon, Ferme } from '@foliii/game-core';
import { BoutonRond } from './BoutonAction';
import {
  anglesSurArc,
  basDeLaCarte,
  boiteMenu,
  libelleAuDessus,
  piecesMenu,
  placerEnEvitant,
  rayonXPourLargeur,
  pointSurCercle,
  type MesuresMenu,
  type Rect,
} from './geometrie';
import { Illustration } from './Illustrations';
import { Jauge } from './Jauge';
import { remplir, TI } from './textes';

/** Les boutons du menu en cercle. */
export type BoutonMenu = Nourriture['id'] | 'eau' | 'calin' | 'bebes';

/**
 * Mesures du menu (px CSS), à garder d'accord avec style.css (.menu-cochon, .menu-carte) et
 * PLACE_MENU (scene/CameraLibre.tsx).
 */
export const MESURES_MENU: MesuresMenu = {
  rayon: 148,
  bouton: 64,
  largeurLibelle: 124,
  hauteurLibelle: 30,
  carte: { largeur: 208, hauteur: 152 },
  ecart: 22,
};

/**
 * Ordre des boutons sur le cercle, dans le sens des aiguilles d'une montre depuis le haut à
 * droite. « Bébés » (adultes seulement) ouvre le cercle en haut à droite ; les libellés les plus
 * courts (Câlin, Eau) vont là où deux libellés se font face.
 */
export const ORDRE_MENU: readonly BoutonMenu[] = [
  'bebes',
  'foin',
  'granules',
  'champignons-exotiques',
  'calin',
  'eau',
  'legumes',
];

/** Adulte : sept boutons, avec une ouverture en haut pour la fiche (de 54° à 306°). */
export const ANGLES_ADULTE = anglesSurArc(7, 54, 306);
/** Bébé : six boutons de soin (pas encore de « Bébés »), de 60° à 300°. */
export const ANGLES_BEBE = anglesSurArc(6, 60, 300);

/** Les boutons montrés et leurs angles, selon que le cochon d'Inde a l'action « Bébés ». */
export function dispositionMenu(avecBebes: boolean): { bouton: BoutonMenu; angle: number }[] {
  const boutons = avecBebes ? ORDRE_MENU : ORDRE_MENU.filter((b) => b !== 'bebes');
  const angles = avecBebes ? ANGLES_ADULTE : ANGLES_BEBE;
  return boutons.map((bouton, i) => ({ bouton, angle: angles[i] ?? 180 }));
}

/** Le centre du cercle est un peu sous le haut de la tête (au milieu du cochon d'Inde). */
const DECALAGE_CENTRE = 22;
/** Marge minimale entre le menu et les bords de l'écran. */
const MARGE_ECRAN = 8;
/** Le menu ne monte pas sur la ligne du haut (Piquou, titre, réglages). */
export const HAUT_RESERVE = 80;

const ID_STOCK = 'stock-champis';

/** Attribut des contrôles fixes que le menu ne doit jamais recouvrir. */
export const EVITE_MENU = 'data-evite-menu';

/**
 * Le menu est une boîte réelle de la taille de l'anneau : son centre est à un rayon du coin.
 * Le rayon horizontal vit dans la variable CSS `--rayon-x-menu` : `placerMenu` le resserre sur un
 * petit téléphone (de `MESURES_MENU.rayon` jusqu'à `RAYON_X_MIN`) sans rendu React ; l'anneau
 * devient alors une ellipse, les hauteurs ne changent pas.
 */
const VAR_RAYON_X = '--rayon-x-menu';
const RAYON = MESURES_MENU.rayon;
/**
 * Rayon horizontal minimal : il reste 100 px entre le centre et le bord intérieur des disques de
 * côté (le cochon d'Inde tient dans l'anneau), et rien ne se chevauche (vérifié par les tests).
 */
export const RAYON_X_MIN = 132;

/** Position CSS d'un point de l'anneau (angle en degrés, 0 = en haut), qui suit `--rayon-x-menu`. */
function surAnneau(angle: number): { x: string; y: number } {
  const sinus = Math.round(Math.sin((angle * Math.PI) / 180) * 1e4) / 1e4;
  return {
    x: `calc(var(${VAR_RAYON_X}) * ${(1 + sinus).toString()})`,
    y: pointSurCercle(angle, RAYON).y + RAYON,
  };
}

/** Rectangles des contrôles fixes (Piquou, Réglages, cabane, Recentrer, « + »), en px du parent. */
function obstacles(parent: HTMLElement): Rect[] {
  const p = parent.getBoundingClientRect();
  return [...parent.querySelectorAll<HTMLElement>(`[${EVITE_MENU}]`)].flatMap((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return [];
    return [
      {
        gauche: r.left - p.left,
        droite: r.right - p.left,
        haut: r.top - p.top,
        bas: r.bottom - p.top,
      },
    ];
  });
}

/**
 * Pose le menu (directement dans le DOM, sans rendu React : appelé à chaque image où le cochon
 * d'Inde bouge à l'écran) autour du point donné, recalé pour ne jamais sortir de l'écran ni
 * recouvrir un contrôle fixe. Sans point (pas encore de position), le menu est centré.
 * La fiche et les libellés sont mesurés : la place réelle compte, pas la place maximale.
 */
export function placerMenu(el: HTMLElement | null, point: { x: number; y: number } | null) {
  const parent = el?.offsetParent as HTMLElement | null | undefined;
  if (!el || !parent) return;
  const ecran = { largeur: parent.clientWidth, hauteur: parent.clientHeight };
  const carte = el.querySelector<HTMLElement>('.menu-carte');
  const mesures: MesuresMenu = {
    ...MESURES_MENU,
    carte: {
      largeur: carte?.offsetWidth || MESURES_MENU.carte.largeur,
      hauteur: carte?.offsetHeight || MESURES_MENU.carte.hauteur,
    },
  };
  const angles = dispositionMenu(el.dataset.bebes === 'oui').map((d) => d.angle);
  const largeurs = [...el.querySelectorAll<HTMLElement>(':scope > .bouton-rond .rond-texte')].map(
    (t) => Math.max(MESURES_MENU.bouton, t.offsetWidth || MESURES_MENU.largeurLibelle),
  );
  const mesurees = largeurs.length === angles.length ? largeurs : undefined;
  // Petit téléphone : l'anneau se resserre en largeur pour que disques et libellés tiennent.
  const rx = rayonXPourLargeur(angles, mesures, ecran.largeur, RAYON_X_MIN, mesurees, MARGE_ECRAN);
  if (el.style.getPropertyValue(VAR_RAYON_X) !== `${rx}px`) {
    el.style.setProperty(VAR_RAYON_X, `${rx}px`);
  }
  const m: MesuresMenu = { ...mesures, rayonX: rx };
  const voulu = point
    ? { x: point.x, y: point.y + DECALAGE_CENTRE }
    : { x: ecran.largeur / 2, y: ecran.hauteur / 2 };
  // Calcul dans un écran qui commence sous la ligne du haut (HAUT_RESERVE).
  const c = placerEnEvitant(
    { x: voulu.x, y: voulu.y - HAUT_RESERVE },
    boiteMenu(angles, m, mesurees),
    piecesMenu(angles, m, mesurees),
    { largeur: ecran.largeur, hauteur: ecran.hauteur - HAUT_RESERVE },
    obstacles(parent).map((o) => ({
      ...o,
      haut: o.haut - HAUT_RESERVE,
      bas: o.bas - HAUT_RESERVE,
    })),
    MARGE_ECRAN,
  );
  el.style.left = `${Math.round(c.x - rx)}px`;
  el.style.top = `${Math.round(c.y + HAUT_RESERVE - RAYON)}px`;
}

/** L'action « Bébés » : absente (bébé), possible, ou en attente (Piquou dit pourquoi). */
export type EtatBebes = 'absent' | 'possible' | 'attente';

interface Props {
  ref: Ref<HTMLDivElement>;
  cochon: Cochon;
  ferme: Ferme;
  /** Encore un bébé (taille et mention « Bébé » dans la fiche). */
  bebe: boolean;
  /** Ce cochon d'Inde est au nid douillet (naissance en cours). */
  auNid: boolean;
  bebes: EtatBebes;
  conseille: BoutonMenu | null;
  onNourrir: (n: Nourriture) => void;
  onEau: () => void;
  onCalin: () => void;
  onBebes: () => void;
  /** Crayon de la fiche (cochons d'Inde nés à la ferme seulement). */
  onNommer?: (() => void) | undefined;
  /** Avion de la fiche (nés à la ferme, cabane pleine) : ouvre la confirmation. */
  onPerou?: (() => void) | undefined;
}

/** Le stock de champignons en petits champignons pleins ou vides (décoratif : le texte est à part). */
function StockChampis({ n }: { n: number }) {
  return (
    <span className="badge-stock" aria-hidden="true">
      {Array.from({ length: CHAMPIGNONS.stockMax }, (_, i) => (
        <span key={i} className={i < n ? 'champi plein' : 'champi vide'}>
          {i < n && <Illustration emoji={TI.emojis.champiPlein} />}
        </span>
      ))}
    </span>
  );
}

/** La ligne sous le nom : sexe, race (ou « Héros de la ferme »), « Bébé » ou « Au nid douillet ». */
export function identiteCochon(cochon: Cochon, bebe: boolean, auNid: boolean) {
  const sexe = SEXES.find((s) => s.id === cochon.sexe);
  const type = TYPES.find((t) => t.id === cochon.type);
  const race = type?.pageDoree ? TI.pageHeros : (type?.nom ?? '');
  const etat = auNid ? TI.auNid : bebe ? TI.bebe : null;
  return { sexe, race, etat };
}

/** Menu en cercle autour du cochon d'Inde choisi, avec sa fiche compacte au-dessus. */
export function MenuCochon({
  ref,
  cochon,
  ferme,
  bebe,
  auNid,
  bebes,
  conseille,
  onNourrir,
  onEau,
  onCalin,
  onBebes,
  onNommer,
  onPerou,
}: Props) {
  const disposition = dispositionMenu(bebes !== 'absent');
  const angles = disposition.map((d) => d.angle);
  const nom = cochon.nom;
  const { sexe, race, etat } = identiteCochon(cochon, bebe, auNid);

  const bouton = (b: BoutonMenu, angle: number) => {
    const place = { ...surAnneau(angle), dessus: libelleAuDessus(angle) };
    if (b === 'eau') {
      return (
        <BoutonRond
          key={b}
          classe="eau"
          emoji={TI.emojis.eau}
          texte={TI.eau}
          conseille={conseille === 'eau'}
          onClick={onEau}
          {...place}
        />
      );
    }
    if (b === 'calin') {
      return (
        <BoutonRond
          key={b}
          classe="calin"
          emoji={TI.emojis.calin}
          texte={TI.calin}
          conseille={conseille === 'calin'}
          onClick={onCalin}
          {...place}
        />
      );
    }
    if (b === 'bebes') {
      return (
        <BoutonRond
          key={b}
          classe={bebes === 'possible' ? 'bebes' : 'bebes en-attente'}
          emoji={TI.emojis.bebes}
          texte={TI.bebes}
          onClick={onBebes}
          {...place}
        />
      );
    }
    const x = NOURRITURES.find((n) => n.id === b);
    if (!x) return null;
    return (
      <BoutonRond
        key={b}
        classe={x.rare ? 'nourriture rare' : 'nourriture'}
        emoji={x.emoji}
        texte={x.rare ? TI.champis : x.nom}
        nomAccessible={x.rare ? x.nom : undefined}
        decritPar={x.rare ? ID_STOCK : undefined}
        conseille={conseille === x.id}
        onClick={() => onNourrir(x)}
        {...place}
      >
        {x.rare && <StockChampis n={ferme.champignons} />}
      </BoutonRond>
    );
  };

  return (
    <div
      ref={ref}
      className="menu-cochon"
      data-bebes={bebes === 'absent' ? 'non' : 'oui'}
      style={
        {
          // Valeur de départ ; placerMenu la resserre au besoin (React n'y retouche plus).
          [VAR_RAYON_X]: `${RAYON}px`,
          width: `calc(2 * var(${VAR_RAYON_X}))`,
          height: `${2 * RAYON}px`,
        } as CSSProperties
      }
      role="group"
      aria-label={remplir(TI.menuCochon, { nom })}
    >
      <div
        className={etat ? 'menu-carte avec-etiquette' : 'menu-carte'}
        style={{
          left: `var(${VAR_RAYON_X})`,
          top: `${RAYON + basDeLaCarte(angles, MESURES_MENU)}px`,
        }}
      >
        {etat && <span className="carte-etat">{etat}</span>}
        <div className={onNommer ? 'carte-tete avec-crayon' : 'carte-tete'}>
          <p className="carte-nom">{nom}</p>
          <p className="carte-identite">
            {sexe && (
              <span className={`carte-sexe sexe-${sexe.id}`} role="img" aria-label={sexe.libelle}>
                {sexe.symbole}
              </span>
            )}
            <span className="carte-race">{race}</span>
          </p>
          {onNommer && (
            <button
              type="button"
              className="bouton carte-crayon"
              aria-label={TI.donnerNom}
              onClick={onNommer}
            >
              <span className="carte-crayon-disque">
                <Illustration emoji={TI.emojis.crayon} />
              </span>
            </button>
          )}
        </div>
        <Jauge
          nom={remplir(TI.jauges.satiete, { nom })}
          titre={TI.titresJauges.satiete}
          emoji={TI.emojis.satiete}
          valeur={cochon.satiete}
          compacte
          couleur="satiete"
        />
        <Jauge
          nom={remplir(TI.jauges.eau, { nom })}
          titre={TI.titresJauges.eau}
          emoji={TI.emojis.eau}
          valeur={cochon.hydratation}
          compacte
          couleur="eau"
        />
        <Jauge
          nom={remplir(TI.jauges.bonheur, { nom })}
          titre={TI.titresJauges.bonheur}
          emoji={TI.emojis.bonheur}
          valeur={cochon.bonheur}
          compacte
          couleur="bonheur"
        />
        {onPerou && (
          <button
            type="button"
            className="bouton carte-perou"
            aria-label={TI.vacancesPerou}
            onClick={onPerou}
          >
            <Illustration emoji={TI.emojis.perou} classe="carte-perou-emoji" />
            {TI.perou}
          </button>
        )}
      </div>

      {disposition.map((d) => bouton(d.bouton, d.angle))}
      <span id={ID_STOCK} className="masque">
        {remplir(TI.enStock, { n: ferme.champignons })}
      </span>
    </div>
  );
}
