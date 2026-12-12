import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { MINI_DEFIS } from '@foliii/content';
import { Illustration } from '../ui/Illustrations';
import { DessinBiberon } from './Dessins';
import { JaugeTemps } from './JaugeTemps';
import { TME as AJ, remplir } from './textes';
import {
  appuyerBiberon,
  avancerBiberon,
  biberonReussi,
  demarrerBiberon,
  relacherBiberon,
} from './logique';
import { useBoucle } from './useBoucle';

const R = MINI_DEFIS.biberon;

/**
 * Démonstration : la main appuie, le lait monte de plus en plus vite (comme en partie) et
 * s'arrête pile au trait, la main se lève. Le trait de la démo est fixe (R.trait).
 */
export function DemoBiberon() {
  return (
    <div className="md-demo md-demo-biberon">
      <DessinBiberon niveau={R.trait} trait={R.trait} classe="demo" />
      <span className="md-main md-main-biberon">
        <Illustration emoji="👆" />
      </span>
    </div>
  );
}

interface Props {
  /** Graine de la partie : place le trait (entre traitMin et traitMax). */
  graine: number;
  actif: boolean;
  /** Met le focus sur le gros bouton (partie lancée au clavier : Espace pour remplir). */
  focusAuto?: boolean;
  onResultat: (reussi: boolean) => void;
}

/** On garde le doigt appuyé pour remplir (le lait accélère), on lâche au trait. Un seul essai. */
export function Biberon({ graine, actif, focusAuto = false, onResultat }: Props) {
  const [etat, setEtat] = useState(() => demarrerBiberon(graine));
  const bouton = useRef<HTMLButtonElement>(null);

  useBoucle(actif && etat.verdict === null, (dt) => setEtat((e) => avancerBiberon(e, dt)));

  const signale = useRef(false);
  useEffect(() => {
    if (etat.verdict && !signale.current) {
      signale.current = true;
      onResultat(biberonReussi(etat));
    }
  }, [etat, onResultat]);

  useEffect(() => {
    if (actif && focusAuto) bouton.current?.focus();
  }, [actif, focusAuto]);

  const appuyer = () => {
    if (actif) setEtat(appuyerBiberon);
  };
  const relacher = () => setEtat((e) => relacherBiberon(e));

  const surAppui = (ev: PointerEvent<HTMLButtonElement>) => {
    ev.currentTarget.setPointerCapture?.(ev.pointerId);
    appuyer();
  };
  const touche = (ev: KeyboardEvent, bas: boolean) => {
    if (ev.key !== ' ' && ev.key !== 'Enter') return;
    ev.preventDefault();
    if (bas && !ev.repeat) appuyer();
    if (!bas) relacher();
  };

  const pourcent = Math.round(etat.niveau * 100);
  return (
    <div className="md-jeu md-jeu-biberon">
      <JaugeTemps temps={etat.temps} duree={R.dureeSecondes} />
      <div
        className={`md-biberon-zone${etat.appuye ? ' remplit' : ''}${etat.verdict === 'deborde' ? ' deborde' : ''}`}
        role="img"
        aria-label={remplir(AJ.biberon, { n: pourcent })}
      >
        <DessinBiberon niveau={etat.niveau} trait={etat.trait} />
        {etat.verdict === 'deborde' && (
          <span className="md-gouttes" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
      </div>
      <button
        ref={bouton}
        type="button"
        className={`bouton md-bouton-maintenir${etat.appuye ? ' appuye' : ''}`}
        disabled={!actif || etat.verdict !== null}
        onPointerDown={surAppui}
        onPointerUp={relacher}
        onPointerCancel={relacher}
        onLostPointerCapture={relacher}
        onKeyDown={(ev) => touche(ev, true)}
        onKeyUp={(ev) => touche(ev, false)}
        onContextMenu={(ev) => ev.preventDefault()}
      >
        <Illustration emoji="👆" classe="md-bouton-icone" />
        <span>{AJ.maintenir}</span>
      </button>
    </div>
  );
}
