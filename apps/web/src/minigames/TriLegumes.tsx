import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { MINI_DEFIS } from '@foliii/content';
import { Illustration } from '../ui/Illustrations';
import { DessinCarotte, DessinPanier, DessinRetour, DessinSalade } from './Dessins';
import { JaugeTemps } from './JaugeTemps';
import { A_AJOUTER_AU_CONTENU as AJ, remplir } from './textes';
import {
  avancerTri,
  demarrerTri,
  legumeCourant,
  trierLegume,
  type Cote,
  type Legume,
} from './logique';
import { useBoucle } from './useBoucle';

const R = MINI_DEFIS.tri;
/** Distance (px) à partir de laquelle un glissé compte comme un geste vers un bac. */
const SEUIL_GLISSE = 36;

function DessinLegume({ legume, classe }: { legume: Legume; classe?: string }) {
  return legume === 'carotte' ? (
    <DessinCarotte classe={classe} />
  ) : (
    <DessinSalade classe={classe} />
  );
}

/** Démonstration : une carotte file à gauche, puis une salade à droite, la main suit. */
export function DemoTri() {
  return (
    <div className="md-demo md-demo-tri">
      <span className="md-demo-bac gauche">
        <DessinPanier />
      </span>
      <span className="md-demo-bac droite">
        <DessinPanier />
      </span>
      <DessinCarotte classe="md-demo-legume carotte" />
      <DessinSalade classe="md-demo-legume salade" />
      <span className="md-main md-main-tri">
        <Illustration emoji="👆" />
      </span>
    </div>
  );
}

function Bac({
  cote,
  legume,
  retour,
  actif,
  onTrier,
}: {
  cote: Cote;
  legume: Legume;
  retour: { bon: boolean; cle: number } | null;
  actif: boolean;
  onTrier: (c: Cote) => void;
}) {
  return (
    <button
      type="button"
      className={`bouton md-bac ${cote}`}
      disabled={!actif}
      onClick={() => onTrier(cote)}
    >
      <span
        className={`md-bac-dessin${retour ? (retour.bon ? ' bon' : ' oups') : ''}`}
        key={`dessin-${retour?.cle ?? 'repos'}`}
      >
        <DessinLegume legume={legume} classe="md-bac-legume" />
        <DessinPanier classe="md-bac-panier" />
      </span>
      <span className="md-bac-texte">{cote === 'gauche' ? AJ.gauche : AJ.droite}</span>
      {retour && (
        <span className="md-retour" key={`retour-${retour.cle}`} aria-hidden="true">
          <DessinRetour bon={retour.bon} />
        </span>
      )}
    </button>
  );
}

interface Props {
  graine: number;
  actif: boolean;
  onResultat: (reussi: boolean) => void;
}

/** Les légumes arrivent un par un : on les glisse ou on touche le bon bac. */
export function TriLegumes({ graine, actif, onResultat }: Props) {
  const [etat, setEtat] = useState(() => demarrerTri(graine));
  const depart = useRef<number | null>(null);

  useBoucle(actif && !etat.fini, (dt) => setEtat((e) => avancerTri(e, dt)));

  const signale = useRef(false);
  useEffect(() => {
    if (etat.fini && !signale.current) {
      signale.current = true;
      onResultat(etat.reussi);
    }
  }, [etat, onResultat]);

  const trier = (cote: Cote) => {
    if (actif) setEtat((e) => trierLegume(e, cote));
  };

  useEffect(() => {
    if (!actif) return;
    const clavier = (ev: globalThis.KeyboardEvent) => {
      if (ev.key === 'ArrowLeft') trierClavier('gauche');
      if (ev.key === 'ArrowRight') trierClavier('droite');
    };
    const trierClavier = (cote: Cote) => setEtat((e) => trierLegume(e, cote));
    window.addEventListener('keydown', clavier);
    return () => window.removeEventListener('keydown', clavier);
  }, [actif]);

  const surAppui = (ev: PointerEvent<HTMLDivElement>) => {
    depart.current = ev.clientX;
    ev.currentTarget.setPointerCapture?.(ev.pointerId);
  };
  const surLacher = (ev: PointerEvent<HTMLDivElement>) => {
    if (depart.current === null) return;
    const dx = ev.clientX - depart.current;
    depart.current = null;
    if (Math.abs(dx) >= SEUIL_GLISSE) trier(dx < 0 ? 'gauche' : 'droite');
    else {
      // Un simple toucher sur le légume : le côté de l'écran où l'on a touché.
      const r = ev.currentTarget.getBoundingClientRect();
      trier(ev.clientX < r.left + r.width / 2 ? 'gauche' : 'droite');
    }
  };

  const legume = legumeCourant(etat);
  const d = etat.dernier;
  const retourDe = (c: Cote) => (d && d.cote === c ? { bon: d.bon, cle: etat.index } : null);

  return (
    <div className="md-jeu md-jeu-tri">
      <JaugeTemps temps={etat.temps} duree={R.dureeSecondes} />
      <ol className="md-progression" aria-label={remplir(AJ.progression, { n: etat.index })}>
        {etat.sequence.map((l, i) => (
          <li key={i} className={i < etat.index ? 'fait' : i === etat.index ? 'courant' : ''}>
            {i < etat.index && <DessinLegume legume={l} />}
          </li>
        ))}
      </ol>
      <div
        className="md-tapis"
        role="img"
        aria-label={legume ? remplir(AJ.legume, { nom: AJ[legume] }) : undefined}
        onPointerDown={surAppui}
        onPointerUp={surLacher}
        onPointerCancel={() => {
          depart.current = null;
        }}
      >
        {legume && (
          <span className={`md-legume ${legume}`} key={etat.index}>
            <DessinLegume legume={legume} />
          </span>
        )}
        {d && (
          <span
            className={`md-legume-part ${d.cote}`}
            key={`part-${etat.index}`}
            aria-hidden="true"
          >
            <DessinLegume legume={etat.sequence[etat.index - 1] ?? 'carotte'} />
          </span>
        )}
      </div>
      <div className="md-bacs">
        <Bac
          cote="gauche"
          legume="carotte"
          retour={retourDe('gauche')}
          actif={actif && !!legume}
          onTrier={trier}
        />
        <Bac
          cote="droite"
          legume="salade"
          retour={retourDe('droite')}
          actif={actif && !!legume}
          onTrier={trier}
        />
      </div>
    </div>
  );
}
