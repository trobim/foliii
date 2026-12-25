import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { TEXTES_PORTAIL } from '@foliii/content';
import { remplir } from '../textes';
import { decorDe, SAISONS, type Moment, type Saison } from './saison';

const IMAGES = import.meta.glob<string>('../images/prairie/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
const image = (nom: string) => IMAGES[`../images/prairie/${nom}.webp`] ?? '';

/** Le décor de maintenant, relu chaque minute ; `?saison=ete&moment=nuit` pour en essayer un. */
function useDecor(): { saison: Saison; moment: Moment } {
  const [decor, setDecor] = useState(() => decorDe(new Date()));
  useEffect(() => {
    const minuteur = window.setInterval(() => {
      const neuf = decorDe(new Date());
      setDecor((d) => (d.saison === neuf.saison && d.moment === neuf.moment ? d : neuf));
    }, 60_000);
    return () => window.clearInterval(minuteur);
  }, []);
  const essai = new URLSearchParams(window.location.search);
  const moment = essai.get('moment');
  return {
    saison: SAISONS.find((s) => s === essai.get('saison')) ?? decor.saison,
    moment: moment === 'jour' || moment === 'nuit' ? moment : decor.moment,
  };
}

/** Un pas dure ce temps (aussi dans portail.css), puis le cochon d'Inde se repose un moment. */
const REPOS_MS = { min: 5_000, max: 11_000 };
const SAUT_MS = 900;

interface CochonProps {
  nom: 'Popcorn' | 'Chocolat';
  echarpe: boolean;
  /** Il parle : il reste à sa place, sous sa bulle. */
  immobile: boolean;
}

/** Il se promène dans sa moitié de prairie, et saute de joie quand on le touche. */
function Cochon({ nom, echarpe, immobile }: CochonProps) {
  /** Écart avec sa place, de -1 à 1. */
  const [ou, setOu] = useState(0);
  const [versLaGauche, setVersLaGauche] = useState(false);
  const [saute, setSaute] = useState(false);
  const fin = useRef(0);
  useEffect(() => {
    if (immobile || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let minuteur = 0;
    let ici = 0;
    const attendre = () => {
      const repos = REPOS_MS.min + Math.random() * (REPOS_MS.max - REPOS_MS.min);
      minuteur = window.setTimeout(marcher, repos);
    };
    const marcher = () => {
      // Toujours un vrai pas : de l'autre côté de sa place.
      const la = (ici > 0 ? -1 : 1) * (0.3 + Math.random() * 0.7);
      setVersLaGauche(la < ici);
      setOu(la);
      ici = la;
      attendre();
    };
    attendre();
    return () => {
      window.clearTimeout(minuteur);
      setOu(0);
      setVersLaGauche(false);
    };
  }, [immobile]);
  useEffect(() => () => window.clearTimeout(fin.current), []);
  const sauter = () => {
    window.clearTimeout(fin.current);
    setSaute(true);
    fin.current = window.setTimeout(() => setSaute(false), SAUT_MS);
  };
  const dessin = `${nom.toLowerCase()}${echarpe ? '-echarpe' : ''}`;
  return (
    <button
      type="button"
      className={`cochon cochon-${nom.toLowerCase()}${saute ? ' cochon-saute' : ''}`}
      style={{ '--ou': ou } as CSSProperties}
      aria-label={remplir(TEXTES_PORTAIL.caresser, { nom })}
      onClick={sauter}
    >
      {/* Une nouvelle marche relance le dandinement. */}
      <span key={ou} className={ou === 0 ? 'cochon-corps' : 'cochon-corps cochon-marche'}>
        <img
          className="cochon-debout"
          style={{ transform: versLaGauche ? 'scaleX(-1)' : undefined }}
          src={image(dessin)}
          alt=""
        />
        <img className="cochon-saut" src={image(`${dessin}-saut`)} alt="" />
      </span>
    </button>
  );
}

/**
 * La prairie de la page des jeux (rendus choisis par Fabio le 25 décembre 2026) : un fond peint
 * bord à bord, selon la saison et l'heure, où se promènent Popcorn et Chocolat. Popcorn donne la
 * nouvelle d'un copain, s'il y en a une.
 */
export function Prairie({ nouvelle }: { nouvelle: string | null }) {
  const { saison, moment } = useDecor();
  const decor = `${saison}-${moment}`;
  return (
    <>
      <picture>
        <source media="(min-aspect-ratio: 1/1)" srcSet={image(`${decor}-large`)} />
        <img className="portail-fond" src={image(`${decor}-debout`)} alt="" />
      </picture>
      <div className={`prairie prairie-${moment}`}>
        <div className="prairie-scene">
          {nouvelle !== null && (
            <p className="prairie-bulle" data-testid="nouvelle">
              {nouvelle}
            </p>
          )}
          <Cochon nom="Popcorn" echarpe={saison === 'hiver'} immobile={nouvelle !== null} />
          <Cochon nom="Chocolat" echarpe={saison === 'hiver'} immobile={false} />
        </div>
      </div>
    </>
  );
}
