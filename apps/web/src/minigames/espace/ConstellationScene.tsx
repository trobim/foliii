/**
 * La constellation (rendu ESPACE-2) : le dessin se trace dans le ciel, étoile par étoile, puis
 * s'efface ; on relie les mêmes étoiles, d'une touche ou d'un seul trait du doigt. En bas, Popcorn
 * et la Comète regardent. Règles dans logique.ts.
 */
import { useEffect, useMemo, useRef, type JSX, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshBasicMaterial, Vector3, type Group, type Mesh } from 'three';
import { CONSTELLATION as C } from '@foliii/content';
import { GEO_ETOILE } from '../../scene/DecorEspace';
import { matLueur } from '../../scene/liquide';
import { TEINTES_ESPACE as T } from '../../scene/palettes';
import { GEO, MAT_INVISIBLE, matLumineux } from '../../scene/partage';
import { GestionQualite } from '../../scene/Qualite';
import { CameraJeu, CochonJeu, type Cadre } from '../scene';
import { DecorSol, Flottants, FondEspace, PALETTE, type ElementSol } from './Fond';
import { boucle, dureesMontre, type EtatConstellation, type Point2 } from './logique';

/** Le dessin dans la scène : son milieu, sa taille, et le plan du ciel où il brille. */
const MILIEU = [0, 4.75, -1.5] as const;
const ECHELLE = 2.4;
/** Rayon d'une étoile au toucher : le plus large sans que deux voisines se chevauchent. */
const TOUCHE = (C.ecart * ECHELLE) / 2;

const SOL: readonly ElementSol[] = [
  ['arbre', -3.3, -2.6, 1.1],
  ['arbre', 3.4, -2.8, 1.15],
  ['cristal', -3.1, -0.9, 1],
  ['astre', 3, -1, 0.5],
  ['cratere', -1.5, -2.7, 1.1],
  ['cratere', 1.9, -3.4, 1.3],
  ['cratere', 2.1, 1.3, 0.8],
  ['arbre', -5.2, -3.6, 1.3],
  ['etoile', 5.1, -2.2, 1.1],
  ['arbre', 7, -3.2, 1.3],
  ['etoile', -6.8, -1.8, 1.1],
  ['cristal', 6, 0, 1.2],
  ['cristal', -5.4, 0.4, 1.1],
  ['arbre', -8.8, -3, 1.3],
  ['arbre', 9.2, -2.4, 1.2],
];
const CIEL = [
  [-5.6, 9.4, -9, 0.6, 2],
  [5.4, 10.4, -9, 0.7, 1],
  [-8.6, 6, -8, 0.8, 4],
  [8.6, 6.4, -8, 0.8, 3],
] as const;

const matTrait = matLumineux(T.orClair);
const matFaux = new MeshBasicMaterial({ color: '#ff9a9a', toneMapped: false });
const placer = (p: Point2): [number, number, number] => [p.x * ECHELLE, p.y * ECHELLE, 0];

export function ConstellationScene({
  etat,
  pas,
  sauvage,
  gagne,
  onRelier,
  mouvementReduit: reduit,
}: {
  etat: RefObject<EtatConstellation>;
  pas: (dt: number) => void;
  sauvage: string;
  gagne: boolean;
  onRelier: (k: number) => void;
  mouvementReduit: boolean;
}): JSX.Element {
  // Un nouveau dessin remonte toute la scène (la clé est posée par Espace.tsx).
  const { etoiles } = etat.current;
  const tour = boucle(etat.current);
  const cadre = useRef<Cadre>({ vise: new Vector3(0, 3.75, 0), angle: 0.02, l: 7.3, h: 14.4 });
  const astres = useRef<Group>(null);
  const traits = useRef<Group>(null);
  const popcorn = useRef<Group>(null);
  const corps = useRef<Group>(null);
  const comete = useRef<Group>(null);
  const corpsComete = useRef<Group>(null);
  /** Le doigt posé, l'étoile sous lui et depuis combien de temps. */
  const doigt = useRef<{ id: number; sur: number | null; depuis: number } | null>(null);
  const vus = useMemo(() => new Float32Array(etoiles.length), [etoiles]);
  const a = useMemo(() => new Vector3(), []);
  const b = useMemo(() => new Vector3(), []);

  useEffect(() => {
    const fin = (ev: PointerEvent) => {
      if (doigt.current?.id === ev.pointerId) doigt.current = null;
    };
    window.addEventListener('pointerup', fin);
    window.addEventListener('pointercancel', fin);
    return () => {
      window.removeEventListener('pointerup', fin);
      window.removeEventListener('pointercancel', fin);
    };
  }, []);

  useFrame(({ clock }, dt) => {
    pas(dt);
    const d = doigt.current;
    if (d && d.sur !== null) {
      d.depuis += dt;
      if (d.depuis >= C.accroche) {
        const k = d.sur;
        d.sur = null;
        onRelier(k);
      }
    }
    const e = etat.current;
    const t = clock.elapsedTime;
    const { trace } = dureesMontre(e);
    // Jusqu'où le trait est dessiné (en étoiles) : la démonstration avance, le nôtre suit le doigt.
    const montre = e.phase === 'montre';
    const suite = montre ? tour : e.trait;
    const avance = montre ? e.t / trace : e.trait.length;
    const allumees = Math.floor(avance + 0.001);
    const fete = e.phase === 'pause' && e.dernier === 'reussi';
    astres.current?.children.forEach((g, k) => {
      const rang = suite.indexOf(k);
      const allume = rang >= 0 && rang < allumees;
      const but = allume ? 1 : 0;
      vus[k]! += (but - vus[k]!) * Math.min(1, dt * 12);
      const v = vus[k]!;
      const souffle = reduit ? 1 : 1 + Math.sin(t * 2 + k * 1.7) * 0.05;
      g.scale.setScalar((0.2 + v * 0.16 + (fete && allume ? 0.05 : 0)) * souffle);
      g.rotation.z = reduit ? 0 : Math.sin(t * 0.8 + k) * 0.12 + v * 0.5;
      g.children[1]!.visible = v > 0.05;
      g.children[1]!.scale.setScalar(v * 7);
    });
    traits.current?.children.forEach((m, k) => {
      const [i, j] = [suite[k], suite[k + 1]];
      const u = Math.min(1, Math.max(0, avance - k - 1));
      const visible = i !== undefined && j !== undefined && (montre ? u > 0 : true);
      m.visible = visible;
      if (!visible) return;
      a.set(etoiles[i]!.x * ECHELLE, etoiles[i]!.y * ECHELLE, 0);
      b.set(etoiles[j]!.x * ECHELLE, etoiles[j]!.y * ECHELLE, 0);
      if (montre) b.lerpVectors(a, b, u);
      const l = a.distanceTo(b);
      m.position.addVectors(a, b).multiplyScalar(0.5);
      m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2;
      m.scale.set(fete ? 0.15 : 0.11, Math.max(0.001, l), 0.06);
      (m as Mesh).material = e.dernier === 'erreur' && e.phase === 'pause' ? matFaux : matTrait;
    });
    const joie = fete || gagne;
    for (const [c, k] of [
      [corps.current, 0],
      [corpsComete.current, 1],
    ] as const) {
      if (!c) continue;
      c.position.y = reduit
        ? 0
        : Math.max(0, Math.sin(t * (joie ? 9 : 2.4) + k)) * (joie ? 0.4 : 0.05);
      // Ils lèvent le nez vers le ciel.
      c.rotation.x = -0.16;
    }
  });

  return (
    <GestionQualite>
      <CameraJeu cadre={() => cadre.current} sansMouvement={reduit} />
      <FondEspace immobile={reduit} />
      <DecorSol elements={SOL} />
      <Flottants liste={CIEL} immobile={reduit} />
      <group position={MILIEU}>
        <group ref={traits}>
          {tour.map((_, k) => (
            <mesh key={k} geometry={GEO.cylindre} material={matTrait} visible={false} />
          ))}
        </group>
        <group ref={astres}>
          {etoiles.map((p, k) => (
            <group key={k} position={placer(p)} scale={0.2}>
              <mesh geometry={GEO_ETOILE} material={matLumineux(T.orClair)} />
              <mesh
                geometry={GEO.plan}
                material={matLueur(T.or, 0.7)}
                rotation={[Math.PI / 2, 0, 0]}
                position={[0, 0, -0.3]}
                visible={false}
              />
            </group>
          ))}
        </group>
        {etoiles.map((p, k) => (
          <mesh
            key={k}
            name={`etoile-${k}`}
            geometry={GEO.cylindre}
            material={MAT_INVISIBLE}
            position={placer(p)}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[TOUCHE * 2, 0.1, TOUCHE * 2]}
            onPointerDown={(ev) => {
              ev.stopPropagation();
              if (doigt.current) return;
              // Une touche nette compte tout de suite ; le trait continue en glissant.
              doigt.current = { id: ev.pointerId, sur: null, depuis: 0 };
              onRelier(k);
            }}
            onPointerEnter={(ev) => {
              if (doigt.current?.id === ev.pointerId)
                doigt.current = { id: ev.pointerId, sur: k, depuis: 0 };
            }}
            onPointerLeave={() => {
              if (doigt.current?.sur === k) doigt.current.sur = null;
            }}
          />
        ))}
        {/* Le doigt peut aussi partir d'à côté d'une étoile. */}
        <mesh
          geometry={GEO.cube}
          material={MAT_INVISIBLE}
          position={[0, 0, -0.2]}
          scale={[60, 40, 0.01]}
          onPointerDown={(ev) => {
            doigt.current ??= { id: ev.pointerId, sur: null, depuis: 0 };
          }}
        />
      </group>
      <group position={[-0.95, 0, 0.4]}>
        <CochonJeu
          racine={popcorn}
          corps={corps}
          type="popcorn"
          graine="popcorn"
          palette={PALETTE}
          taille={0.95}
          tour={0.75}
        />
      </group>
      <group position={[0.95, 0, 0.4]}>
        <CochonJeu
          racine={comete}
          corps={corpsComete}
          type="comete"
          graine={sauvage}
          palette={PALETTE}
          taille={0.95}
          tour={-0.75}
        />
      </group>
    </GestionQualite>
  );
}
