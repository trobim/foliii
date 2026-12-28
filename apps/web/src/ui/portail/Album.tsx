import { useEffect, useState } from 'react';
import {
  autocollantsDe,
  COURONNE,
  imageAutocollant,
  JEUX,
  TEXTES_AUTOCOLLANTS,
  type JeuId,
} from '@foliii/content';
import { Dialogue } from '../Dialogues';
import { remplir } from '../textes';
import { IconeJeu } from './IconeJeu';
import type { EtatAlbum } from './useAlbum';
import './album.css';

const T = TEXTES_AUTOCOLLANTS;

/** « Popcorn Farm » : seul le deuxième mot tient sous une icône. */
const nomCourt = (nom: string) => nom.replace(/^Popcorn /, '');

/** L'album fermé, posé dans l'herbe derrière Popcorn et Chocolat. */
export function AlbumPose({ neufs, onOuvrir }: { neufs: number; onOuvrir: () => void }) {
  return (
    <button
      type="button"
      className="album-pose"
      aria-label={neufs > 0 ? remplir(T.neufs, { n: neufs }) : T.titre}
      aria-haspopup="dialog"
      onClick={onOuvrir}
    >
      <img src={imageAutocollant('album')} alt="" />
      {neufs > 0 && (
        <span className="album-pastille" aria-hidden="true">
          {neufs}
        </span>
      )}
    </button>
  );
}

/** Le premier autocollant gagné de chaque jeu, ou sa place vide. */
function Bande({ gagnes }: { gagnes: ReadonlySet<string> }) {
  return (
    <div className="album-bande" aria-hidden="true">
      {JEUX.map(({ id }) => {
        const un = autocollantsDe(id).find((a) => gagnes.has(a.id));
        return un ? <img key={id} src={imageAutocollant(un.id)} alt="" /> : <span key={id} />;
      })}
    </div>
  );
}

function Page({ jeu, gagnes }: { jeu: JeuId; gagnes: ReadonlySet<string> }) {
  return (
    <ul className="album-page">
      {autocollantsDe(jeu).map(({ id, titre }) => {
        const gagne = gagnes.has(id);
        return (
          <li key={id} className={gagne ? undefined : 'album-ombre'}>
            <img src={imageAutocollant(id)} alt="" />
            <b aria-label={gagne ? undefined : remplir(T.aGagner, { titre })}>{titre}</b>
          </li>
        );
      })}
    </ul>
  );
}

interface Props {
  album: EtatAlbum;
  onFermer: () => void;
}

/**
 * L'album d'autocollants (dessins choisis par Fabio le 27 décembre 2026) : tous les jeux, puis la
 * page d'un jeu où une silhouette montre ce qui reste à gagner. La couronne se fête à l'ouverture.
 */
export function Album({ album: { gagnes, neufs, voir }, onFermer }: Props) {
  const [jeu, setJeu] = useState<JeuId | null>(null);
  const couronne = neufs.has(COURONNE);
  const retour = () => {
    if (couronne) voir([COURONNE]);
    else if (jeu !== null) setJeu(null);
    else onFermer();
  };
  useEffect(() => {
    const echap = (e: KeyboardEvent) => {
      if (e.key === 'Escape') retour();
    };
    document.addEventListener('keydown', echap);
    return () => document.removeEventListener('keydown', echap);
  });

  if (couronne)
    return (
      <Dialogue key="couronne" titre={T.couronne} classe="album-couronne" onAnnuler={retour}>
        <img className="album-halo" src={imageAutocollant(COURONNE)} alt="" />
        <Bande gagnes={gagnes} />
        <p className="dialogue-texte">{T.couronneTexte}</p>
        <button
          type="button"
          className="bouton dialogue-bouton principal"
          data-focus-depart
          onClick={retour}
        >
          {T.ok}
        </button>
      </Dialogue>
    );
  if (jeu !== null)
    return (
      <Dialogue
        key={jeu}
        titre={nomCourt(JEUX.find((j) => j.id === jeu)?.nom ?? '')}
        classe={`album album-jeu album-${jeu}`}
        fermer={T.fermer}
        onFermer={onFermer}
        retour={T.retour}
        onAnnuler={retour}
      >
        <Page jeu={jeu} gagnes={gagnes} />
      </Dialogue>
    );
  return (
    <Dialogue key="album" titre={T.titre} classe="album" fermer={T.fermer} onAnnuler={retour}>
      <div className="album-regle">
        <Bande gagnes={gagnes} />
        <img src={imageAutocollant(COURONNE)} alt="" />
        <b>{T.regle}</b>
      </div>
      <div className="album-jeux">
        {JEUX.map(({ id, nom }) => {
          const tous = autocollantsDe(id);
          const n = tous.filter((a) => gagnes.has(a.id)).length;
          return (
            <button
              key={id}
              type="button"
              aria-label={remplir(T.compte, { jeu: nom, n, total: tous.length })}
              onClick={() => {
                setJeu(id);
                voir(tous.filter((a) => neufs.has(a.id)).map((a) => a.id));
              }}
            >
              <IconeJeu jeu={id} classe="album-icone" />
              {tous.some((a) => neufs.has(a.id)) && <i className="album-neuf" />}
              <b>{nomCourt(nom)}</b>
              <span>
                {n}/{tous.length}
              </span>
            </button>
          );
        })}
      </div>
    </Dialogue>
  );
}
