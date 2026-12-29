import { useEffect, useLayoutEffect, useMemo, useRef, type JSX } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  Color,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  type BufferGeometry,
  type Material,
  type Sprite,
} from 'three';
import type { PotId } from '@foliii/content';
import { BarreSante } from './BarreSante';
import { MeubleGardeManger } from './Ameliorations3D';
import { SEUIL_GLISSE } from './CochonPromeneur';
import {
  PETIT_POT,
  cleCultures,
  culturesPosees,
  decorBande,
  poser,
  type CouleurCulture,
  type CulturePosee,
  type FormePiece,
  type Piece,
} from './culturesPlan';
import { textureRecolte } from './iconesCultures';
import { GEO, MAT_INVISIBLE, matLumineux, matOmbreDouce } from './partage';
import type { Palette } from './palettes';
import { usePlan } from './planContexte';
import { ObjetPose } from './Placement3D';
import { cleCase, type DeplacementEnScene, type PlacementEnScene } from './placementScene';
import type { CulturesEnScene } from './marcheScene';
import type { CultureEnPlace, EtatParcelle, PotEnPlace } from '@foliii/game-core';

/*
 * Potager et verger achetés (rendus CULT-A, CULT-B, ARBRE-A et ARBRE-B choisis par Fabio, 15
 * décembre 2026). Dans chaque bande de genre 'potager' : bacs en bois surélevés sur les cases des
 * parcelles (game-core `casesCultures`), légume selon l'étape, caisse de carottes, arrosoir et
 * petit panneau contre la clôture. Dans chaque bande de genre 'verger' : les arbres (trou et
 * monticule, jeune pousse et tuteur, jeune arbre, adulte avec 0 à 3 fruits), un panier de pommes
 * et une échelle. Prêt à récolter (ou à cueillir) : petites étincelles dorées et bulle ronde
 * avec l'icône de la récolte.
 *
 * Briques du monde : rien de ce décor ne porte d'ombre en direct (ombre douce posée au sol).
 * Appels de dessin, pour tout le potager et tout le verger : un maillage instancié par forme
 * (7 au plus, couleur par instance), un pour les ombres douces, un pour les étincelles, puis une
 * bulle par plante prête. Les maillages ne sont refaits que quand une plante change d'étape
 * (`cleCultures`), pas à chaque tic de l'horloge.
 *
 * Toucher : chaque parcelle et chaque arbre a une zone d'appui invisible et généreuse (bulle
 * comprise) ; un glissé de la vue ne compte pas.
 */

/** Matière blanche partagée, colorée instance par instance. */
const MAT_CULTURES: Material = new MeshStandardMaterial({ roughness: 0.93, metalness: 0 });

/** Couleur de la palette d'une pièce. */
function couleur(palette: Palette, c: CouleurCulture): string {
  const p = palette.cultures;
  if (c.startsWith('feuillage.')) return p.feuillage[c.slice(10) as keyof typeof p.feuillage];
  if (c.startsWith('feuillageClair.'))
    return p.feuillageClair[c.slice(15) as keyof typeof p.feuillageClair];
  return p[c as Exclude<keyof typeof p, 'feuillage' | 'feuillageClair'>];
}

/** Un maillage instancié de pièces de même forme (1 appel de dessin), refait quand elles changent. */
function Pieces({
  geometrie,
  pieces,
  palette,
}: {
  geometrie: BufferGeometry;
  pieces: readonly Piece[];
  palette: Palette;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    o.rotation.order = 'YXZ';
    const c = new Color();
    pieces.forEach((q, n) => {
      o.position.set(...q.p);
      o.rotation.set(q.r?.[0] ?? 0, q.r?.[1] ?? 0, q.r?.[2] ?? 0);
      o.scale.set(...q.s);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
      m.setColorAt(n, c.set(couleur(palette, q.c)));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [pieces, palette]);
  if (pieces.length === 0) return null;
  return (
    <instancedMesh
      key={pieces.length}
      ref={ref}
      args={[geometrie, MAT_CULTURES, pieces.length]}
      receiveShadow
      raycast={() => null}
    />
  );
}

/** Ombres douces au sol (un seul maillage instancié). */
function Ombres({
  palette,
  ombres,
}: {
  palette: Palette;
  ombres: ReadonlyArray<readonly [number, number, number, number]>;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    ombres.forEach(([x, z, l, p], n) => {
      // Au-dessus des dalles les plus hautes (comme OmbreDouce).
      o.position.set(x, 0.03, z);
      o.scale.set(l, 1, p);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [ombres]);
  if (ombres.length === 0) return null;
  return (
    <instancedMesh
      key={ombres.length}
      ref={ref}
      args={[GEO.plan, matOmbreDouce(palette.lumiere.ombre, 0.4), ombres.length]}
      renderOrder={-1}
      raycast={() => null}
    />
  );
}

/** Étincelles dorées qui scintillent (immobiles en mouvement réduit). */
function Etincelles({
  palette,
  points,
  mouvementReduit,
}: {
  palette: Palette;
  points: ReadonlyArray<readonly [number, number, number]>;
  mouvementReduit: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  const o = useMemo(() => new Object3D(), []);
  const placer = (t: number) => {
    const m = ref.current;
    if (!m) return;
    points.forEach(([x, y, z], n) => {
      const k = mouvementReduit ? 0.8 : 0.45 + 0.55 * Math.abs(Math.sin(t * 2.4 + n * 1.7));
      o.position.set(x, y + (mouvementReduit ? 0 : 0.04 * Math.sin(t * 1.5 + n)), z);
      o.rotation.set(0, t * 0.8 + n, Math.PI / 4);
      o.scale.set(0.07 * k, 0.07 * k, 0.07 * k);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  };
  useLayoutEffect(() => {
    placer(0);
    ref.current?.computeBoundingSphere();
  });
  useFrame(({ clock }) => {
    if (!mouvementReduit) placer(clock.elapsedTime);
  });
  if (points.length === 0) return null;
  return (
    <instancedMesh
      key={points.length}
      ref={ref}
      args={[GEO.galet, matLumineux(palette.cultures.etincelle), points.length]}
      raycast={() => null}
    />
  );
}

/** Taille de la bulle « prêt » (unités de la scène). */
const TAILLE_BULLE = 0.78;

/** La bulle ronde au-dessus d'une plante prête, qui flotte doucement. */
function Bulle({
  palette,
  culture,
  mouvementReduit,
}: {
  palette: Palette;
  culture: CulturePosee;
  mouvementReduit: boolean;
}) {
  const ref = useRef<Sprite>(null);
  const b = culture.dessin.bulle!;
  const y = b.y + TAILLE_BULLE / 2;
  useFrame(({ clock }) => {
    if (!ref.current || mouvementReduit) return;
    ref.current.position.y = y + 0.05 * Math.sin(clock.elapsedTime * 1.8 + culture.index);
  });
  return (
    <sprite
      ref={ref}
      name={`bulle-${culture.genre}-${culture.index}`}
      position={[culture.x, y, culture.z]}
      scale={[TAILLE_BULLE, TAILLE_BULLE, 1]}
      raycast={() => null}
    >
      <spriteMaterial map={textureRecolte(b.recolte, palette)} transparent toneMapped={false} />
    </sprite>
  );
}

/** Zone d'appui invisible d'une culture, d'un pot ou du garde-manger (doigts d'enfant : bulle comprise). */
function Zone({
  culture,
  onToucher,
  onAutre,
}: {
  culture: CulturePosee;
  onToucher?: (() => void) | undefined;
  onAutre?: (() => void) | undefined;
}) {
  const curseur = useRef(false);
  useEffect(
    () => () => {
      if (curseur.current) document.body.style.cursor = '';
    },
    [],
  );
  const h = culture.dessin.hauteur;
  // Emprise de l'appui : 2 × 2 pour le grand pot d'un arbre, 2 × 1 pour le garde-manger.
  const [l, p] =
    culture.genre === 'gardeManger'
      ? [1.95, 0.98]
      : culture.genre === 'arbre' && culture.objet
        ? [1.9, 1.9]
        : [0.98, 0.98];
  // Un objet déplaçable (grand pot, petit pot, garde-manger) : `objet-<id>` le fait prendre au
  // doigt (GestePlacement), même par son feuillage.
  return (
    <group name={culture.objet ? `objet-${culture.objet}` : ''}>
      <mesh
        name={`${culture.genre}-${culture.index}`}
        userData={{ culture: culture.genre, index: culture.index, objet: culture.objet }}
        geometry={GEO.cube}
        material={MAT_INVISIBLE}
        position={[culture.x, h / 2, culture.z]}
        rotation={[0, culture.angle, 0]}
        scale={[l, h, p]}
        onClick={(ev: ThreeEvent<MouseEvent>) => {
          ev.stopPropagation();
          if (ev.delta > SEUIL_GLISSE) return;
          if (onToucher) onToucher();
          else onAutre?.();
        }}
        onPointerOver={(ev) => {
          if (!onToucher) return;
          ev.stopPropagation();
          document.body.style.cursor = 'pointer';
          curseur.current = true;
        }}
        onPointerOut={() => {
          if (curseur.current) document.body.style.cursor = '';
          curseur.current = false;
        }}
      />
    </group>
  );
}

/** Hauteur (au-dessus du sol) où flotte la barre de pousse : au-dessus de la plante. */
const Y_BARRE = { parcelle: 0.78, pot: PETIT_POT.terre + 0.5 } as const;

/** Barre de pousse au-dessus d'une plante qui pousse (fine, petite pousse à gauche). */
function BarrePousse({
  palette,
  x,
  y,
  z,
  progression,
}: {
  palette: Palette;
  x: number;
  y: number;
  z: number;
  progression: number;
}) {
  return (
    <group position={[x, 0, z]}>
      <BarreSante
        sante={Math.min(1, Math.max(0, progression)) * 100}
        palette={palette}
        tete={y}
        icone="pousse"
        progression
        couleur={palette.cultures.barre}
      />
    </group>
  );
}

/** L'objet qu'on déplace (grand pot, petit pot, garde-manger), dessiné à l'origine de son ObjetPose. */
function ObjetSouleve({ palette, culture }: { palette: Palette; culture: CulturePosee }) {
  const parForme = useMemo(() => {
    const m = new Map<FormePiece, Piece[]>(FORMES.map((f) => [f, []]));
    for (const q of culture.dessin.pieces) m.get(q.g)!.push(q);
    return m;
  }, [culture.dessin]);
  return (
    <>
      {culture.meuble && <MeubleGardeManger allure={culture.meuble} palette={palette} />}
      {FORMES.map((f) => (
        <Pieces key={f} geometrie={GEO[f]} pieces={parForme.get(f)!} palette={palette} />
      ))}
    </>
  );
}

const SANS_POTS: readonly PotEnPlace[] = [];

/** Clé React d'une culture posée : l'objet s'il y en a un (pots, garde-manger), sinon genre et n°. */
const cleDe = (c: CulturePosee): string => c.objet ?? `${c.genre}-${c.index}`;

/** Le toucher d'une culture posée, selon son genre (absent : elle compte comme le décor). */
function toucherDe(
  c: CulturePosee,
  t: {
    onToucherParcelle?: ((n: number) => void) | undefined;
    onToucherArbre?: ((n: number) => void) | undefined;
    onToucherPot?: ((pot: PotId) => void) | undefined;
    onToucherGardeManger?: (() => void) | undefined;
  },
): (() => void) | undefined {
  switch (c.genre) {
    case 'parcelle':
      return t.onToucherParcelle && (() => t.onToucherParcelle?.(c.index));
    case 'arbre':
      return t.onToucherArbre && (() => t.onToucherArbre?.(c.index));
    case 'pot': {
      const pot = c.objet as PotId;
      return t.onToucherPot && (() => t.onToucherPot?.(pot));
    }
    case 'gardeManger':
      return t.onToucherGardeManger;
  }
}

/** Les barres de pousse des parcelles et des petits pots posés dont la plante pousse. */
function barresDePousse(
  posees: readonly CulturePosee[],
  parcelles: readonly CultureEnPlace<EtatParcelle>[],
  pots: readonly PotEnPlace[],
): { cle: string; x: number; y: number; z: number; progression: number }[] {
  return posees.flatMap((c) => {
    const e =
      c.genre === 'parcelle'
        ? parcelles.find((p) => p.index === c.index)?.etat
        : c.genre === 'pot'
          ? pots.find((p) => p.pot === c.objet)?.etat
          : undefined;
    if (!e || e.etat !== 'plante' || e.etape === 'pret') return [];
    const y = c.genre === 'pot' ? Y_BARRE.pot : Y_BARRE.parcelle;
    return [{ cle: cleDe(c), x: c.x, y, z: c.z, progression: e.progression }];
  });
}

const FORMES: readonly FormePiece[] = [
  'galet',
  'boule',
  'bille',
  'capsule',
  'cylindre',
  'pot',
  'tore',
];

/**
 * Le potager et le verger de la ferme affichée : décor de chaque bande de genre 'potager' ou
 * 'verger', parcelles et arbres à leur étape. `caches` : cases prises par un objet ou le chemin
 * (le petit décor s'y efface). `onToucherParcelle(n)` / `onToucherArbre(n)` : appui sur la
 * parcelle ou l'arbre n° n (sans eux, un appui compte comme le décor : `onAutre`).
 *
 * Plantations (19 décembre 2026, rendu PLANT-1) : les petits pots (`cultures.pots`) et le
 * garde-manger (`cultures.gardeManger`) sont dessinés avec le potager, dans les mêmes maillages
 * instanciés (aucun appel de dessin de plus, sauf une barre de pousse par plante qui pousse et
 * une bulle par plante prête). `onToucherPot(pot)` : appui sur le petit pot `pot` ;
 * `onToucherGardeManger()` : appui sur le garde-manger. Tous deux se déplacent comme les objets
 * (appui long : groupe `objet-<id>`, ObjetPose une fois soulevés).
 */
export function Cultures({
  palette,
  cultures,
  caches,
  mouvementReduit = false,
  placement,
  deplacement,
  onToucherParcelle,
  onToucherArbre,
  onToucherPot,
  onToucherGardeManger,
  onAutre,
}: {
  palette: Palette;
  cultures: CulturesEnScene | null | undefined;
  caches: ReadonlySet<string>;
  /** Les poses des objets : le grand pot qu'on déplace se soulève (ObjetPose). */
  placement?: PlacementEnScene | undefined;
  deplacement?: DeplacementEnScene | null | undefined;
  mouvementReduit?: boolean | undefined;
  onToucherParcelle?: ((n: number) => void) | undefined;
  onToucherArbre?: ((n: number) => void) | undefined;
  onToucherPot?: ((pot: PotId) => void) | undefined;
  onToucherGardeManger?: (() => void) | undefined;
  onAutre?: (() => void) | undefined;
}): JSX.Element | null {
  const plan = usePlan();
  const bandes = plan.forme.bandesAchetees;
  const taille = plan.taille;
  const decor = useMemo(() => bandes.flatMap((b) => decorBande(b, taille)), [bandes, taille]);
  const parcelles = cultures?.parcelles ?? [];
  const arbres = cultures?.arbres ?? [];
  const pots = cultures?.pots ?? SANS_POTS;
  const gardeManger = cultures?.gardeManger ?? null;
  const cle = cleCultures(parcelles, arbres, pots, gardeManger);
  // Même dessin tant que rien ne change d'étape (les états changent à chaque tic).
  const souleve = deplacement?.objet;
  const toutes = useMemo(
    () => culturesPosees(parcelles, arbres, pots, gardeManger),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cle],
  );
  // L'arbre qu'on déplace quitte le lot et se soulève dans son ObjetPose.
  const levee = placement && souleve ? toutes.find((c) => c.objet === souleve) : undefined;
  const posees = useMemo(() => toutes.filter((c) => c !== levee), [toutes, levee]);
  const cleCaches = decor.map((d) => (caches.has(cleCase(d.case)) ? '1' : '0')).join('');
  const tout = useMemo(() => {
    const visibles = decor.filter((_, k) => cleCaches[k] !== '1');
    const pieces: Piece[] = [
      ...visibles.flatMap((d) => d.pieces),
      ...posees.flatMap((c) => poser(c.dessin.pieces, c.x, c.z, c.angle)),
    ];
    const parForme = new Map<FormePiece, Piece[]>(FORMES.map((f) => [f, []]));
    for (const q of pieces) parForme.get(q.g)!.push(q);
    const ombres = [
      ...visibles.map((d) => {
        const [x, z] = [d.case.i - 3.5, d.case.j - 3.5];
        return [x, z, d.ombre[0], d.ombre[1]] as const;
      }),
      ...posees.flatMap((c) => {
        const o = c.dessin.ombre;
        if (!o) return [];
        // Un quart de tour : l'ombre (largeur, profondeur) tourne avec l'objet.
        const quart = Math.abs(Math.round(c.angle / (Math.PI / 2))) % 2 === 1;
        return [[c.x, c.z, quart ? o[1] : o[0], quart ? o[0] : o[1]] as const];
      }),
    ];
    const etincelles = posees.flatMap((c) =>
      c.dessin.etincelles.map(([x, y, z]) => [c.x + x, y, c.z + z] as const),
    );
    return { parForme, ombres, etincelles };
  }, [decor, cleCaches, posees]);
  // Barres de pousse : la part poussée se lit à chaque rendu (l'horloge avance), la place vient
  // des cultures posées (l'objet qu'on déplace n'en a pas).
  const barres = barresDePousse(posees, parcelles, pots);
  if (decor.length === 0 && toutes.length === 0) return null;
  return (
    <group name="cultures">
      <Ombres palette={palette} ombres={tout.ombres} />
      {FORMES.map((f) => (
        <Pieces key={f} geometrie={GEO[f]} pieces={tout.parForme.get(f)!} palette={palette} />
      ))}
      {posees.map(
        (c) =>
          c.meuble && (
            <group key={cleDe(c)} position={[c.x, 0, c.z]} rotation={[0, c.angle, 0]}>
              <MeubleGardeManger allure={c.meuble} palette={palette} />
            </group>
          ),
      )}
      <Etincelles palette={palette} points={tout.etincelles} mouvementReduit={mouvementReduit} />
      {posees
        .filter((c) => c.dessin.bulle)
        .map((c) => (
          <Bulle key={cleDe(c)} palette={palette} culture={c} mouvementReduit={mouvementReduit} />
        ))}
      {barres.map((b) => (
        <BarrePousse key={b.cle} palette={palette} {...b} />
      ))}
      {posees.map((c) => (
        <Zone
          key={cleDe(c)}
          culture={c}
          onToucher={toucherDe(c, {
            onToucherParcelle,
            onToucherArbre,
            onToucherPot,
            onToucherGardeManger,
          })}
          onAutre={onAutre}
        />
      ))}
      {levee?.objet && placement && (
        <ObjetPose
          objet={levee.objet}
          ombre={levee.dessin.ombre ?? undefined}
          palette={palette}
          placement={placement}
          deplacement={deplacement}
          mouvementReduit={mouvementReduit}
        >
          <ObjetSouleve palette={palette} culture={levee} />
        </ObjetPose>
      )}
    </group>
  );
}
