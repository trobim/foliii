import { useEffect, useState, type ReactNode } from 'react';
import { deuxPoints } from '@foliii/langues';
import { JEUX, TEXTES_PORTAIL, type Jeu, type JeuId } from '@foliii/content';
import type { FaitDuJour } from '@foliii/protocol';
import type { Api } from '../api';
import type { Stockage } from '../sauvegarde';
import { remplir } from '../textes';
import calendrier from '../images/puzzle.webp';
import mission from '../images/mission.webp';
import { CadeauJour } from './CadeauJour';
import { noterNouveauteVue } from './niveaux';
import { useRetour } from './useRetour';

const T = TEXTES_PORTAIL.jour;
const leJeu = (id: JeuId) => JEUX.find((j) => j.id === id)!;

interface LienProps {
  jeu: Jeu;
  /** Ajouté à l'adresse du jeu. */
  suite?: string;
  mot: string;
  fait: boolean;
  /** Sans réseau, un jeu pas encore gardé sur l'appareil ne s'ouvre pas. */
  joignable: boolean;
  stockage: Stockage;
  children: ReactNode;
}

function Lien({ jeu, suite = '', mot, fait, joignable, stockage, children }: LienProps) {
  const contenu = (
    <>
      <span className={fait ? 'jour-dessin jour-fait' : 'jour-dessin'}>{children}</span>
      <span aria-hidden="true">{mot}</span>
    </>
  );
  if (!joignable)
    return (
      <button
        type="button"
        className="jour-case"
        disabled
        aria-label={deuxPoints(mot, TEXTES_PORTAIL.internet)}
      >
        {contenu}
      </button>
    );
  return (
    <a
      className="jour-case"
      href={`${jeu.adresse}${suite}`}
      aria-label={fait ? remplir(T.fait, { quoi: mot }) : mot}
      onClick={() => {
        if (jeu.nouveau !== undefined) noterNouveauteVue(stockage, jeu.id, jeu.nouveau);
      }}
    >
      {contenu}
    </a>
  );
}

interface Props {
  api: Pick<Api, 'cadeauJour' | 'ouvrirCadeauJour' | 'faitDuJour'>;
  stockage: Stockage;
  joueurId: string;
  joignable: (jeu: Jeu) => boolean;
}

/**
 * La bande du jour (Fabio, 25 décembre 2026) : le cadeau, le puzzle de Popcorn Pop et la mission
 * de Popcorn Metal, avec une coche quand c'est fait. Manquer un jour ne fait rien perdre.
 */
export function Aujourdhui({ api, stockage, joueurId, joignable }: Props) {
  const [fait, setFait] = useState<FaitDuJour>({ puzzle: false, mission: false });
  const retour = useRetour();
  useEffect(() => {
    let parti = false;
    void api.faitDuJour().then((r) => {
      if (!parti && r.ok) setFait(r.donnees);
    });
    return () => {
      parti = true;
    };
  }, [api, retour]);
  const versJeu = (id: JeuId) => {
    const jeu = leJeu(id);
    return { jeu, joignable: joignable(jeu), stockage };
  };
  return (
    <section className="jour" aria-label={T.titre}>
      <CadeauJour api={api} stockage={stockage} joueurId={joueurId} />
      <Lien {...versJeu('pop')} suite="?puzzle" mot={T.puzzle} fait={fait.puzzle}>
        <img src={calendrier} alt="" />
      </Lien>
      <Lien {...versJeu('metal')} mot={T.mission} fait={fait.mission}>
        <img className="jour-pixels" src={mission} alt="" />
      </Lien>
    </section>
  );
}
