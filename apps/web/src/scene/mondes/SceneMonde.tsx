/**
 * La scène d'un monde d'après la Neige (Volcan, puis Jungle et Espace), sur le modèle du Mont
 * Givre : sol en cases sans fin, forêt dans la brume, portail de retour, étendue au milieu, les
 * sauvages qui se promènent et le héros devant son repaire. Ce qui change d'un monde à l'autre est
 * dans apparences.tsx. À poser dans le même `<Canvas>` que la Prairie.
 */
import { useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace, Vector3, type Group, type Mesh } from 'three';
import { MONDES, type MondeAventureId, type TypeId } from '@foliii/content';
import { CameraLibre } from '../CameraLibre';
import { Ciel } from '../Ciel';
import { CochonModele } from '../CochonModele';
import { ECHELLE_COCHON, HAUT_COCHON, poseJoie, type PositionEcran } from '../CochonPromeneur';
import { echelleVolume } from '../etirement';
import { Foret } from '../Foret';
import { PortailMonde, PreSansFin } from '../Horizon';
import { portailSur } from '../horizonPlan';
import { ecartAngle, toucher, usePosition, useSuiviEcran } from '../MontGivre';
import type { Palette } from '../palettes';
import { GEO, MAT_INVISIBLE, OmbreDouce, mat } from '../partage';
import { Soleil } from '../Prairie';
import { GestionQualite } from '../Qualite';
import { RenduMaquette } from '../RenduMaquette';
import { avancerTemps } from '../tempsContinu';
import { tropPres, type Position, type Positions } from '../voisins';
import { APPARENCES, type ApparenceMonde } from './apparences';
import { ILE_MONDE, centreBrique, type Point } from './planMonde';

/** Un sauvage dans la scène : ce qu'elle lit de `VueSauvage` (game-core). */
export interface SauvageEnScene {
  id: string;
  confiance: number;
  max: number;
  /** Jauge pleine : il sautille de joie, prêt à venir. */
  pleine: boolean;
}

export interface SceneMondeProps {
  monde: MondeAventureId;
  sauvages: readonly SauvageEnScene[];
  /** `VueMonde.heros` : repaire fermé, à défier, gagné mais en attente, ou parti. */
  heros: 'ferme' | 'defi' | 'attend' | 'parti';
  /** Ce sauvage (son id) ou le héros (son type) s'arrête et regarde la caméra, qui le centre. */
  immobileId?: string | null | undefined;
  onPositionEcran?: ((id: string, p: PositionEcran) => void) | undefined;
  onToucherSauvage?: ((id: string) => void) | undefined;
  onToucherHeros?: (() => void) | undefined;
  onToucherRepaire?: (() => void) | undefined;
  /** Les portails d'autres mondes posés ici (le Mont Braise est un carrefour). */
  portails?: readonly { id: MondeAventureId; ouvert: boolean; niveau: number }[] | undefined;
  /** Un portail : « Ferme » pour rentrer, ou celui d'un autre monde. */
  onToucherPortail?: ((vers: 'ferme' | MondeAventureId) => void) | undefined;
  onAutre?: (() => void) | undefined;
  recentrer?: number | undefined;
  mouvementReduit?: boolean | undefined;
}

/** Côtés des portails d'autres mondes, dans l'ordre (le fond est pris par « Ferme »). */
const BORDS_PORTAILS = ['gauche', 'droite'] as const;
const SANS_DECALAGE = { x: 0, z: 0 } as const;
const RAYON_APPUI = 0.6 * ECHELLE_COCHON;
const TAILLE_SOL_APPUI = 200;
/** Promenade : vitesse (cases/s) et pauses (s). */
const VITESSE = 0.6;
const PAUSE = [1.4, 3.6] as const;

export function SceneMonde({
  monde,
  sauvages,
  heros,
  immobileId = null,
  onPositionEcran,
  onToucherSauvage,
  onToucherHeros,
  onToucherRepaire,
  portails = [],
  onToucherPortail,
  onAutre,
  recentrer,
  mouvementReduit = false,
}: SceneMondeProps): JSX.Element {
  const apparence = APPARENCES[monde];
  const { palette, plan, Decor, Repaire } = apparence;
  const { typeSauvage, heros: reglageHeros } = MONDES[monde];
  const positions = useRef<Positions>(new Map());
  const repaire = centreBrique(plan.repaire);
  const commun = { palette, onPositionEcran, positions, mouvementReduit };
  return (
    <GestionQualite>
      <CameraLibre
        recul={1}
        recentrer={recentrer}
        mouvementReduit={mouvementReduit}
        suivi={{ id: immobileId, positions }}
        bornes={ILE_MONDE}
        decalage={SANS_DECALAGE}
      />
      <Ciel palette={palette} />
      <RenduMaquette palette={palette} />
      <hemisphereLight args={[palette.lumiere.ciel, palette.lumiere.sol, 1.5]} />
      <Soleil palette={palette} ile={ILE_MONDE} decalage={SANS_DECALAGE} />
      <PreSansFin
        ile={ILE_MONDE}
        teintes={apparence.sol}
        brume={palette.ambiance.brume}
        trou={false}
        joint={apparence.joint}
      />
      <Foret palette={palette} ile={ILE_MONDE} monde={apparence.foret} />
      <Decor palette={palette} immobile={mouvementReduit} />
      <mesh
        geometry={GEO.cube}
        material={MAT_INVISIBLE}
        scale={[TAILLE_SOL_APPUI, 0.01, TAILLE_SOL_APPUI]}
        position={[0, -0.02, 0]}
        onClick={toucher(onAutre)}
      />
      <group
        name="repaire"
        position={[repaire[0], 0, repaire[1]]}
        rotation={[0, plan.repaire.angle, 0]}
        onClick={toucher(onToucherRepaire ?? onAutre)}
      >
        <Repaire palette={palette} ouvert={heros !== 'ferme'} immobile={mouvementReduit} />
        <mesh
          geometry={GEO.cube}
          material={MAT_INVISIBLE}
          scale={[2.1, 1.8, 2]}
          position={[0, 0.9, 0]}
        />
      </group>
      <PortailMonde
        palette={palette}
        p={{ id: 'ferme', bord: 'fond', ...portailSur(ILE_MONDE, 'fond') }}
        ouvert
        niveau={null}
        onToucher={onToucherPortail ? () => onToucherPortail('ferme') : onAutre}
        onAutre={onAutre}
        mouvementReduit={mouvementReduit}
      />
      {portails.map(({ id, ouvert, niveau }, k) => {
        const bord = BORDS_PORTAILS[k % BORDS_PORTAILS.length]!;
        return (
          <PortailMonde
            key={id}
            palette={palette}
            p={{ id, bord, ...portailSur(ILE_MONDE, bord) }}
            ouvert={ouvert}
            niveau={ouvert ? null : niveau}
            onToucher={onToucherPortail && (() => onToucherPortail(id))}
            onAutre={onAutre}
            mouvementReduit={mouvementReduit}
          />
        );
      })}
      {sauvages.map((s, k) => (
        <CochonDuMonde
          key={s.id}
          {...commun}
          id={s.id}
          type={typeSauvage}
          apparence={apparence}
          rang={k}
          depart={plan.places[k % plan.places.length]!}
          angle={0.8 + k * 1.9}
          promene
          joyeux={s.pleine}
          jauge={s}
          immobile={s.id === immobileId}
          onToucher={onToucherSauvage && (() => onToucherSauvage(s.id))}
        />
      ))}
      {(heros === 'defi' || heros === 'attend') && (
        <CochonDuMonde
          {...commun}
          id={reglageHeros.type}
          type={reglageHeros.type}
          apparence={apparence}
          rang={sauvages.length}
          depart={plan.devant}
          angle={plan.repaire.angle}
          joyeux={heros === 'attend'}
          immobile={reglageHeros.type === immobileId}
          onToucher={onToucherHeros}
        />
      )}
    </GestionQualite>
  );
}

const texturesJauge = new Map<string, CanvasTexture>();

/** Jauge de confiance : pilule crème, un dessin par point, les `n` premiers en couleur. */
function textureJauge(palette: Palette, j: ApparenceMonde['jauge'], n: number, max: number) {
  const m = palette.marche;
  const cle = [n, max, j.couleur, m.bulle].join('|');
  const deja = texturesJauge.get(cle);
  if (deja) return deja;
  const pas = 44;
  const l = pas * max + 28;
  const h = 60;
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const ctx = toile.getContext('2d');
  if (ctx) {
    const pilule = (marge: number, couleur: string) => {
      ctx.fillStyle = couleur;
      ctx.beginPath();
      ctx.roundRect(marge, marge, l - 2 * marge, h - 2 * marge, h / 2 - marge);
      ctx.fill();
    };
    pilule(1, m.bulleBord);
    pilule(5, m.bulle);
    for (let k = 0; k < max; k++) {
      ctx.save();
      ctx.translate(14 + pas / 2 + k * pas, h / 2);
      ctx.scale(17, 17);
      ctx.fillStyle = k < n ? j.couleur : '#e2d3bf';
      j.tracer(ctx);
      ctx.restore();
    }
  }
  const t = new CanvasTexture(toile);
  t.colorSpace = SRGBColorSpace;
  texturesJauge.set(cle, t);
  return t;
}

interface PropsCochon {
  id: string;
  type: TypeId;
  palette: Palette;
  apparence: ApparenceMonde;
  rang: number;
  depart: Point;
  angle: number;
  /** Il se promène (un sauvage) ; sinon il reste devant son repaire (le héros). */
  promene?: boolean;
  joyeux: boolean;
  jauge?: SauvageEnScene;
  immobile: boolean;
  onToucher: (() => void) | undefined;
  onPositionEcran: SceneMondeProps['onPositionEcran'];
  positions: { current: Positions };
  mouvementReduit: boolean;
}

/** Un cochon d'Inde du monde : un sauvage qui se promène, ou le héros devant son repaire. */
function CochonDuMonde({
  id,
  type,
  palette,
  apparence,
  rang,
  depart,
  angle,
  promene = false,
  joyeux,
  jauge,
  immobile,
  onToucher,
  onPositionEcran,
  positions,
  mouvementReduit: calme,
}: PropsCochon): JSX.Element {
  const { plan, SousSauvage } = apparence;
  const moi = useRef<Position>({ x: depart[0], z: depart[1], taille: 1 });
  usePosition(id, positions, moi);
  const racine = useRef<Group>(null);
  const modele = useRef<Group>(null);
  const anneau = useRef<Mesh>(null);
  const temps = useRef(0);
  const etat = useRef({ cible: depart, marche: false, attente: 0.5 + rang * 0.7, angle });
  const suivre = useSuiviEcran(id, immobile, onPositionEcran);
  const [regard] = useState(() => new Vector3());
  useEffect(() => {
    // Une nouvelle place de départ (un autre a pris la sienne) : rien à faire, il y naît.
    etat.current.marche = false;
  }, [id]);

  useFrame(({ camera, size }, delta) => {
    temps.current = avancerTemps(temps.current, delta);
    const t = temps.current + rang * 3.1;
    const dt = Math.min(delta, 0.1);
    const e = etat.current;
    const p = moi.current;
    let cap = e.angle;
    if (immobile) {
      e.marche = false;
      e.attente = Math.max(e.attente, 1);
      const d = camera.getWorldDirection(regard);
      cap = Math.atan2(-d.x, -d.z);
    } else if (!promene) {
      cap = angle + (calme ? 0 : Math.sin(t * 0.5) * 0.4);
    } else if (!e.marche) {
      e.attente -= dt;
      if (e.attente <= 0) {
        e.cible = plan.prochaineCible([p.x, p.z], Math.random);
        e.marche = e.cible[0] !== p.x || e.cible[1] !== p.z;
        if (!e.marche) e.attente = 1;
      }
    } else {
      const dx = e.cible[0] - p.x;
      const dz = e.cible[1] - p.z;
      const distance = Math.hypot(dx, dz);
      const nx = p.x + (dx / Math.max(distance, 0.001)) * Math.min(distance, VITESSE * dt);
      const nz = p.z + (dz / Math.max(distance, 0.001)) * Math.min(distance, VITESSE * dt);
      if (distance < 0.05 || tropPres(positions.current, p, nx, nz)) {
        // Arrivé, ou un copain sur le chemin : il s'arrête un moment.
        e.marche = false;
        e.attente = (PAUSE[0] + Math.random() * (PAUSE[1] - PAUSE[0])) * (calme ? 3 : 1);
      } else {
        p.x = nx;
        p.z = nz;
        cap = Math.atan2(dx, dz);
      }
    }
    e.angle += ecartAngle(e.angle, cap) * (calme && immobile ? 1 : Math.min(1, dt * 7));

    let bond = 0;
    let tour = 0;
    let roulis = 0;
    if (!calme && !e.marche && !immobile) {
      if (joyeux) {
        const j = poseJoie((t % 3.2) / 1.3);
        bond = j.hauteur * 0.8;
        tour = j.tour;
      } else {
        // La tête penchée, et un petit bond sur place de temps en temps.
        roulis = Math.sin(t * 1.1) * 0.08;
        const cycle = t % 4.1;
        if (cycle < 0.36) bond = Math.sin((cycle / 0.36) * Math.PI) * 0.13;
      }
    }
    const pas = e.marche && !calme ? Math.abs(Math.sin(t * 11)) : 0;
    const respire = calme ? 1 : 1 + Math.sin(t * 3) * 0.025;
    const ex = echelleVolume(respire);
    racine.current?.position.set(p.x, 0, p.z);
    const m = modele.current;
    if (m) {
      m.position.y = bond * ECHELLE_COCHON + pas * 0.05;
      m.rotation.set(0, e.angle + tour, roulis + (pas > 0 ? Math.sin(t * 11) * 0.04 : 0), 'YXZ');
      m.scale.set(ECHELLE_COCHON * ex, ECHELLE_COCHON * respire, ECHELLE_COCHON * ex);
    }
    anneau.current?.scale.setScalar(calme ? 1 : 1 + Math.sin(t * 4) * 0.06);
    suivre(camera, size, p.x, p.z);
  });

  const map = useMemo(
    () =>
      jauge && jauge.confiance > 0
        ? textureJauge(palette, apparence.jauge, jauge.confiance, jauge.max)
        : null,
    [palette, apparence, jauge],
  );
  return (
    <group
      ref={racine}
      name={`cochon-monde-${id}`}
      position={[depart[0], 0, depart[1]]}
      onClick={toucher(onToucher)}
    >
      <mesh
        geometry={GEO.cylindre}
        material={MAT_INVISIBLE}
        scale={[RAYON_APPUI * 2, HAUT_COCHON + 0.3, RAYON_APPUI * 2]}
        position={[0, (HAUT_COCHON + 0.3) / 2, 0]}
      />
      {immobile && (
        <mesh
          ref={anneau}
          geometry={GEO.anneau}
          material={mat(palette.selection)}
          position={[0, 0.04, 0]}
        />
      )}
      {SousSauvage && <SousSauvage />}
      <OmbreDouce c={palette.lumiere.ombre} s={[1.25 * ECHELLE_COCHON, 1.4 * ECHELLE_COCHON]} />
      <group ref={modele}>
        <CochonModele graine={id} type={type} nom={id} palette={palette} />
      </group>
      {map && jauge && (
        <sprite
          position={[0, HAUT_COCHON + 0.3, 0]}
          scale={[0.27 * jauge.max + 0.17, 0.36, 1]}
          renderOrder={10}
        >
          <spriteMaterial map={map} transparent depthTest={false} toneMapped={false} />
        </sprite>
      )}
    </group>
  );
}
