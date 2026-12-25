import { useEffect, useState, type ReactNode } from 'react';
import { JEUX, TEXTES_PORTAIL, type JeuId } from '@foliii/content';
import type { FaitDuJour } from '@foliii/protocol';
import type { Api } from '../api';
import type { Stockage } from '../sauvegarde';
import { remplir } from '../textes';
import calendrier from '../images/puzzle.webp';
import mission from '../images/mission.webp';
import { CadeauJour } from './CadeauJour';
import { useRetour } from './useRetour';

const T = TEXTES_PORTAIL.jour;
const adresse = (id: JeuId) => JEUX.find((j) => j.id === id)!.adresse;

function Lien({
  vers,
  mot,
  fait,
  children,
}: Record<'vers' | 'mot', string> & { fait: boolean; children: ReactNode }) {
  return (
    <a className="jour-case" href={vers} aria-label={fait ? remplir(T.fait, { quoi: mot }) : mot}>
      <span className={fait ? 'jour-dessin jour-fait' : 'jour-dessin'}>{children}</span>
      <span aria-hidden="true">{mot}</span>
    </a>
  );
}

interface Props {
  api: Pick<Api, 'cadeauJour' | 'ouvrirCadeauJour' | 'faitDuJour'>;
  stockage: Stockage;
  joueurId: string;
}

/**
 * La bande du jour (Fabio, 25 décembre 2026) : le cadeau, le puzzle de Popcorn Pop et la mission
 * de Popcorn Metal, avec une coche quand c'est fait. Manquer un jour ne fait rien perdre.
 */
export function Aujourdhui({ api, stockage, joueurId }: Props) {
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
  return (
    <section className="jour" aria-label={T.titre}>
      <CadeauJour api={api} stockage={stockage} joueurId={joueurId} />
      <Lien vers={`${adresse('pop')}?puzzle`} mot={T.puzzle} fait={fait.puzzle}>
        <img src={calendrier} alt="" />
      </Lien>
      <Lien vers={adresse('metal')} mot={T.mission} fait={fait.mission}>
        <img className="jour-pixels" src={mission} alt="" />
      </Lien>
    </section>
  );
}
