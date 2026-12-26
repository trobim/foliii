import { useEffect, useRef, useState } from 'react';
import {
  JEUX,
  OBJETS_CADEAU,
  TEXTES,
  TEXTES_CADEAU_JOUR,
  TEXTES_LETTRES,
  type JeuId,
} from '@foliii/content';
import type { CadeauLettre, Lettre } from '@foliii/protocol';
import type { Api } from '../api';
import { VIGNETTES_CONSTRUCTION } from '../constructions';
import { depuisQuandSeul } from '../dates';
import { Dialogue } from '../Dialogues';
import { IconeCommune, IconeCourrier } from '../Icones';
import { ICONES_MARCHE, Illustration } from '../Illustrations';
import { remplir, TI } from '../textes';
import imageIndice from '../images/cadeau/machine-indice.webp';
import paquetFerme from '../images/cadeau/ferme.webp';
import paquetOuvert from '../images/cadeau/ouvert.webp';
import { AvisPortail } from './AvisPortail';

const T = TEXTES_LETTRES;

/** Le dessin, le jeu et le texte d'un cadeau de l'admin. */
function Contenu({ cadeau }: { cadeau: CadeauLettre }) {
  const jeu: JeuId = cadeau.quoi === 'indices' ? 'machine' : 'farm';
  const objet =
    cadeau.quoi === 'objet' ? OBJETS_CADEAU.find((o) => o.id === cadeau.objet) : undefined;
  return (
    <ul className="cadeau-parts">
      <li className="cadeau-part">
        <span className="cadeau-dessins" aria-hidden="true">
          {cadeau.quoi === 'pieces' && <Illustration emoji={ICONES_MARCHE.piece} />}
          {cadeau.quoi === 'indices' && <img src={imageIndice} alt="" />}
          {objet && <img src={VIGNETTES_CONSTRUCTION[objet.id]} alt="" />}
        </span>
        <span>
          <strong>{JEUX.find((j) => j.id === jeu)?.nom}</strong>
          {cadeau.quoi === 'pieces' && remplir(TEXTES_CADEAU_JOUR.pieces, { n: cadeau.nombre })}
          {cadeau.quoi === 'indices' && remplir(TEXTES_CADEAU_JOUR.indices, { n: cadeau.nombre })}
          {objet?.nom}
        </span>
      </li>
    </ul>
  );
}

function CorpsLettre({ lettre }: { lettre: Lettre }) {
  const { avis, cadeau, de, texte } = lettre;
  return (
    <>
      {cadeau && <img className="cadeau-paquet cadeau-paquet-ouverte" src={paquetOuvert} alt="" />}
      {avis && (
        <p className="lettre-bulle">
          <span className="lettre-qui">{T.tuAsEcrit}</span>
          {avis.texte || TEXTES.compte.avis.humeurs[avis.humeur]}
        </p>
      )}
      {texte && (
        <p className={`lettre-bulle lettre-admin${cadeau ? ' lettre-mot' : ''}`}>
          <span className="lettre-qui">{de ?? 'Foliii'}</span>
          {texte}
        </p>
      )}
      {cadeau && (
        <>
          <Contenu cadeau={cadeau} />
          <p className="dialogue-texte">{T.attend}</p>
        </>
      )}
    </>
  );
}

interface Props {
  api: Pick<Api, 'envoyerAvis'>;
  lettres: Lettre[];
  onLue: (lettre: Lettre) => void;
  onFermer: () => void;
}

/**
 * Le bouton « Messages » de la page des jeux (choix de Fabio, 26 décembre 2026) : un menu comme celui
 * de l'engrenage, avec les lettres de l'admin (réponses et cadeaux), puis « Donner ton avis ».
 */
export function Messages({ api, lettres, onLue, onFermer }: Props) {
  const [ouverte, setOuverte] = useState<Lettre | null>(null);
  const [avis, setAvis] = useState(false);
  const revenir = () => {
    setOuverte(null);
    setAvis(false);
  };
  // Échap : d'abord l'écran d'avant, puis tout se ferme.
  const reculer = useRef(onFermer);
  useEffect(() => {
    reculer.current = ouverte || avis ? revenir : onFermer;
  });
  useEffect(() => {
    const echap = (e: KeyboardEvent) => {
      if (e.key === 'Escape') reculer.current();
    };
    document.addEventListener('keydown', echap);
    return () => document.removeEventListener('keydown', echap);
  }, []);

  if (avis) return <AvisPortail api={api} onRetour={revenir} onFermer={onFermer} />;
  if (ouverte) {
    return (
      <Dialogue
        key={ouverte.id}
        titre={ouverte.cadeau ? T.cadeau : T.reponse}
        classe="fenetre-messages"
        fermer={TI.fermer}
        onFermer={onFermer}
        retour={T.retour}
        onAnnuler={revenir}
      >
        <CorpsLettre lettre={ouverte} />
        <div className="dialogue-boutons">
          <button type="button" className="bouton dialogue-bouton principal" onClick={revenir}>
            {TEXTES_CADEAU_JOUR.ok}
          </button>
        </div>
      </Dialogue>
    );
  }
  return (
    <Dialogue
      key="menu"
      titre={T.titre}
      classe="fenetre-messages"
      fermer={TI.fermer}
      onAnnuler={onFermer}
    >
      {lettres.length > 0 && (
        <ul className="messages-liste" data-testid="lettres">
          {lettres.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                className="bouton reglage-jeux message-ligne"
                onClick={() => {
                  setOuverte(l);
                  onLue(l);
                }}
              >
                {l.cadeau ? (
                  <img className="message-dessin" src={paquetFerme} alt="" />
                ) : (
                  <IconeCourrier classe="message-dessin" />
                )}
                <span className="message-nom">
                  {l.cadeau ? T.cadeau : T.reponse}
                  <span className="message-date">{depuisQuandSeul(l.creeLe)}</span>
                </span>
                {!l.lue && <span className="message-nouveau">{T.nouveau}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="bouton reglage-jeux" onClick={() => setAvis(true)}>
        <IconeCommune nom="crayon" classe="reglage-icone" />
        {T.donner}
      </button>
    </Dialogue>
  );
}
