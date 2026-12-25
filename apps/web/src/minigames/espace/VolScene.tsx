/**
 * Popcorn s'envole (rendu ESPACE-3) : on le voit de dos, sa cape au vent ; les anneaux dorés et les
 * cailloux viennent vers lui, la grande comète file devant. Règles dans logique.ts.
 */
import { useMemo, useRef, type JSX, type RefObject } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { TorusGeometry, Vector3, type Group, type Mesh } from 'three';
import { VOL } from '@foliii/content';
import {
  ArbreBoule,
  Caillou,
  Cape,
  Cratere,
  Cristaux,
  GrandeComete,
  Planete,
  Trainee,
} from '../../scene/DecorEspace';
import { Fige } from '../../scene/Fige';
import { TEINTES_ESPACE as T } from '../../scene/palettes';
import { GEO, MAT_INVISIBLE, matLumineux, matPelage } from '../../scene/partage';
import { GestionQualite } from '../../scene/Qualite';
import { CameraJeu, CochonJeu, type Cadre } from '../scene';
import { FondEspace, PALETTE } from './Fond';
import type { EtatVol } from './logique';

/** Hauteur du milieu du cadre au-dessus du sol. */
const Y0 = 4.4;
const MILIEU = 0.42;
/** Les choses grandissent en sortant de la brume, entre ces deux distances. */
const LOIN = [34, 52] as const;
/** Bord du chemin : un élément tous les `PAS_BORD`, repris devant une fois passé. */
const NB_BORD = 18;
const PAS_BORD = 4;
/** Le doigt cacherait Popcorn : il vole un peu au-dessus. */
const AU_DESSUS_DU_DOIGT = 0.7;

const GEO_CERCEAU = new TorusGeometry(1, 0.13, 14, 44);

const apparait = (devant: number) => {
  const u = Math.min(1, Math.max(0, (LOIN[1] - devant) / (LOIN[1] - LOIN[0])));
  return u * u * (3 - 2 * u);
};

export function VolScene({
  etat,
  pas,
  enJeu,
  onGuider,
  mouvementReduit: reduit,
}: {
  etat: RefObject<EtatVol>;
  pas: (dt: number) => void;
  enJeu: boolean;
  onGuider: (x: number, y: number) => void;
  mouvementReduit: boolean;
}): JSX.Element {
  // Un nouveau départ remonte toute la scène (la clé est posée par Vol.tsx).
  const { anneaux, cailloux } = etat.current;
  const cadre = useRef<Cadre>({ vise: new Vector3(0, Y0 + 0.5, 0), angle: 0.13, l: 6.9, h: 9.6 });
  const [matOr, matOrVif, matTerne] = useMemo(
    () => [matPelage(T.or, T.orClair), matLumineux(T.or), matPelage(T.lune, T.luneClaire)],
    [],
  );
  const centre = useRef(new Vector3());
  const avec = useRef<Group>(null);
  const popcorn = useRef<Group>(null);
  const corps = useRef<Group>(null);
  const comete = useRef<Group>(null);
  const cerceaux = useRef<Group>(null);
  const pierres = useRef<Group>(null);
  const bord = useRef<Group>(null);
  const penche = useRef({ x: 0, y: 0, roulis: 0, tangage: 0 });
  /** Quand chaque anneau a été passé (il éclate de joie), en secondes. */
  const passes = useRef(new Map<number, number>());
  const loinComete = useRef(etat.current.retard);

  useFrame(({ clock }, dtBrut) => {
    pas(dtBrut);
    const dt = Math.min(dtBrut, 0.1);
    const e = etat.current;
    const t = clock.elapsedTime;
    const gagne = e.fin === 'gagne';
    avec.current?.position.set(0, 0, -e.z);
    centre.current.set(0, 0, -e.z);
    cadre.current.vise.set(e.x * 0.12, Y0 + 0.5 + e.y * 0.12, -e.z);

    const p = penche.current;
    const [vx, vy] = [(e.x - p.x) / Math.max(dt, 0.001), (e.y - p.y) / Math.max(dt, 0.001)];
    [p.x, p.y] = [e.x, e.y];
    p.roulis += (Math.max(-0.7, Math.min(0.7, -vx * 0.13)) - p.roulis) * Math.min(1, dt * 8);
    p.tangage += (Math.max(-0.5, Math.min(0.5, vy * 0.09)) - p.tangage) * Math.min(1, dt * 8);
    const flotte = reduit ? 0 : Math.sin(t * 2.6) * 0.07;
    popcorn.current?.position.set(e.x, Y0 + e.y - MILIEU + flotte, 0);
    if (corps.current) {
      const vrille = gagne || e.tourne > 0;
      corps.current.rotation.set(-p.tangage, 0, -p.roulis + (vrille && !reduit ? t * 11 : 0));
    }

    // La grande comète : devant, de plus en plus près ; gagné, il vole à côté d'elle.
    loinComete.current += (e.retard - loinComete.current) * Math.min(1, dt * 2.5);
    const l = loinComete.current / VOL.retard;
    comete.current?.position.set(
      gagne ? e.x + 1.15 : 0.9 + Math.sin(t * 0.7) * 0.5,
      Y0 + (gagne ? e.y + 0.5 : 2.5 + Math.sin(t * 0.9) * 0.2),
      -2.5 - l * 34,
    );

    cerceaux.current?.children.forEach((g, k) => {
      const a = e.anneaux[k]!;
      const devant = a.z - e.z;
      if (a.passe && !passes.current.has(k)) passes.current.set(k, t);
      const depuis = passes.current.has(k) ? t - passes.current.get(k)! : 0;
      g.visible = devant < LOIN[1] && devant > -5 && depuis < 0.35;
      if (!g.visible) return;
      g.position.z = -a.z + (a.passe ? -(e.z - a.z) : 0);
      g.scale.setScalar(apparait(devant) * (1 + depuis * 2.2));
      g.rotation.z = reduit ? 0 : t * 0.5 + k;
      const m = g.children[0] as Mesh;
      // Le prochain brille ; un raté s'éteint.
      const prochain = a.passe === null && (k === 0 || e.anneaux[k - 1]!.passe !== null);
      m.material = a.passe === false ? matTerne : prochain || a.passe ? matOrVif : matOr;
    });
    pierres.current?.children.forEach((g, k) => {
      const c = e.cailloux[k]!;
      const devant = c.z - e.z;
      g.visible = devant < LOIN[1] && devant > -6;
      if (!g.visible) return;
      g.scale.setScalar(apparait(devant) * VOL.rayonCaillou * 0.8);
      if (!reduit) g.rotation.set(t * 0.6 + k, t * 0.4, 0);
    });
    // Le bord du chemin revient devant une fois passé.
    const premier = Math.floor(e.z / PAS_BORD) - 1;
    bord.current?.children.forEach((g, k) => {
      const rang = premier + ((((k - premier) % NB_BORD) + NB_BORD) % NB_BORD);
      g.position.z = -rang * PAS_BORD;
      g.scale.setScalar(Math.max(0.001, apparait(rang * PAS_BORD - e.z)));
    });
  });

  /** Le doigt suivi : le dernier posé (la souris, elle, guide sans cliquer). */
  const doigt = useRef<number | null>(null);
  const guider = (ev: ThreeEvent<PointerEvent>) => {
    if (ev.type === 'pointerdown' || ev.pointerType === 'mouse') doigt.current = ev.pointerId;
    if (!enJeu || doigt.current !== ev.pointerId) return;
    const haut = ev.pointerType === 'mouse' ? 0 : AU_DESSUS_DU_DOIGT;
    onGuider(ev.point.x, ev.point.y - Y0 + haut);
  };
  const bords = useMemo(
    () =>
      Array.from({ length: NB_BORD }, (_, k) => {
        const f = (g: number) => {
          const v = Math.sin(k * 12.9898 + g * 78.233) * 43758.5453;
          return v - Math.floor(v);
        };
        return {
          x: (k % 2 ? 1 : -1) * (2.7 + f(1) * 3.6),
          y: 1.6 + f(2) * 2,
          s: 0.9 + f(3) * 0.5,
        };
      }),
    [],
  );
  return (
    <GestionQualite>
      <CameraJeu cadre={() => cadre.current} sansMouvement vitesse={12} />
      <FondEspace immobile={reduit} centre={centre} />
      <group ref={bord}>
        {bords.map(({ x, y, s }, k) => (
          <group key={k} position={[x, 0, 0]}>
            <Fige>
              {k % 6 === 4 ? (
                <group position={[Math.sign(x) * 1.6, y, 0]}>
                  <Planete variante={k} taille={0.55 * s} />
                </group>
              ) : k % 6 === 3 ? (
                <Cristaux couleur={T.cristaux[k % T.cristaux.length]!} taille={1.5 * s} />
              ) : k % 6 === 0 ? (
                <Cratere taille={1.5 * s} />
              ) : (
                <ArbreBoule palette={PALETTE} taille={1.15 * s} variante={k} etoile={k % 6 === 2} />
              )}
            </Fige>
          </group>
        ))}
      </group>
      <group ref={cerceaux}>
        {anneaux.map((a, k) => (
          <group key={k} position={[a.x, Y0 + a.y, -a.z]}>
            <mesh geometry={GEO_CERCEAU} material={matOr} />
          </group>
        ))}
      </group>
      <group ref={pierres}>
        {cailloux.map((c, k) => (
          <group key={k} position={[c.x, Y0 + c.y, -c.z]}>
            <Caillou />
          </group>
        ))}
      </group>
      <group ref={avec}>
        <mesh
          name="cadre-de-vol"
          geometry={GEO.cube}
          material={MAT_INVISIBLE}
          position={[0, Y0, 0]}
          scale={[80, 60, 0.01]}
          onPointerDown={guider}
          onPointerMove={guider}
        />
        <group ref={comete}>
          <GrandeComete sens={TRAINE} taille={0.8} immobile={reduit} />
        </group>
        <CochonJeu
          racine={popcorn}
          corps={corps}
          type="popcorn"
          graine="popcorn"
          palette={PALETTE}
          taille={0.95}
          tour={Math.PI}
          ombre={false}
        >
          <Cape />
          <group position={[0, 0.35, -0.6]}>
            <Trainee
              sens={SILLAGE}
              largeur={0.45}
              nombre={34}
              taille={0.1}
              vitesse={3}
              immobile={reduit}
            />
          </group>
        </CochonJeu>
      </group>
    </GestionQualite>
  );
}
/** La comète laisse sa traîne en haut à droite, devant nous ; le sillage de Popcorn, derrière. */
const TRAINE = [3.2, 1.6, -1.5] as const;
const SILLAGE = [0, -0.5, -1.9] as const;
