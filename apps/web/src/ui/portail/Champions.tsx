import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import {
  JEUX,
  POINTS_CHAMPIONS,
  POINTS_METAL,
  TEXTES_CHAMPIONS,
  type JeuId,
} from '@foliii/content';
import { cleAvatar } from '../amis';
import type { Api } from '../api';
import { AvatarCochon, Trophee } from '../DessinsCourrier';
import { IconeFermer } from '../Icones';
import { remplir } from '../textes';
import iconeFarm from '../images/jeu-farm-icone.webp';
import iconeMetal from '../images/jeu-metal-icone.webp';
import iconePop from '../images/jeu-pop-icone.webp';
import iconeGuard from '../images/jeu-guard-icone.webp';
import { courseDesChampions, type Coureur } from './course';

const T = TEXTES_CHAMPIONS;

const ICONES: Readonly<Record<JeuId, string>> = {
  farm: iconeFarm,
  metal: iconeMetal,
  pop: iconePop,
  guard: iconeGuard,
};

/** Part de la piste sous laquelle une couleur est trop courte pour porter l'image de son jeu. */
const PART_ICONE = 0.12;

function IconeJeu({ jeu }: { jeu: JeuId }) {
  return <img className="champions-icone" src={ICONES[jeu]} alt="" />;
}

type Etat =
  | { etat: 'chargement' }
  | { etat: 'erreur' }
  | { etat: 'pret'; coureurs: Coureur[]; amis: { id: string; pseudo: string }[] };

function Couloir({ coureur, cle, trophee }: { coureur: Coureur; cle: string; trophee: boolean }) {
  const { pseudo, moi, rang, points, total, avance } = coureur;
  const gagnes = points.filter((p) => p.points > 0);
  const detail = points
    .map((p) =>
      remplir(T.detail, { jeu: JEUX.find((j) => j.id === p.jeu)!.nom, n: String(p.points) }),
    )
    .join(', ');
  return (
    <li className={moi ? 'couloir moi' : 'couloir'}>
      <div className="couloir-haut">
        <span className="top-rang">{rang}</span>
        <span className="top-pseudo">
          {pseudo}
          {moi && <span className="top-moi">{T.moi}</span>}
        </span>
        {trophee && <Trophee classe="couloir-trophee" />}
        <span className="couloir-total">{total}</span>
      </div>
      <div
        className="couloir-piste"
        role="img"
        aria-label={detail}
        style={{ '--avance': avance } as CSSProperties}
      >
        <div className={`couloir-chemin jeu-couleur-${gagnes.at(-1)?.jeu ?? 'aucun'}`}>
          {gagnes.map((p) => (
            <span
              key={p.jeu}
              className={`couloir-part jeu-couleur-${p.jeu}`}
              style={{ flexGrow: p.points }}
            >
              {(p.points / total) * avance >= PART_ICONE && <IconeJeu jeu={p.jeu} />}
            </span>
          ))}
          <AvatarCochon cle={cle} classe="couloir-coureur" />
        </div>
      </div>
    </li>
  );
}

interface Props {
  api: Pick<Api, 'champions' | 'listeAmis'>;
  /** Mon id de joueur (mon avatar). */
  moi: string;
  onFermer: () => void;
}

/**
 * Champions Foliii (rendu « B, la course », choisi par Fabio le 25 décembre 2026) : un couloir
 * par joueur, dont les couleurs montrent de quels jeux viennent les points. Entre amis seulement.
 */
export function Champions({ api, moi, onFermer }: Props) {
  const idTitre = useId();
  const titre = useRef<HTMLHeadingElement>(null);
  const [etat, setEtat] = useState<Etat>({ etat: 'chargement' });

  /** Une lecture par essai (« Réessayer » en lance une autre). */
  const [essai, setEssai] = useState(0);

  useEffect(() => titre.current?.focus(), [essai]);

  useEffect(() => {
    let fini = false;
    void (async () => {
      // La liste des amis ne sert qu'à leur donner la même tête que dans le courrier de la ferme.
      const [course, liste] = await Promise.all([api.champions(), api.listeAmis()]);
      if (fini) return;
      setEtat(
        course.ok
          ? {
              etat: 'pret',
              coureurs: courseDesChampions(course.donnees.lignes),
              amis: liste.ok ? liste.donnees.amis : [],
            }
          : { etat: 'erreur' },
      );
    })();
    return () => {
      fini = true;
    };
  }, [api, essai]);

  useEffect(() => {
    const echap = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFermer();
    };
    document.addEventListener('keydown', echap);
    return () => document.removeEventListener('keydown', echap);
  }, [onFermer]);

  return (
    <section
      className="ecran-courrier champions"
      role="dialog"
      aria-modal="true"
      aria-labelledby={idTitre}
      data-testid="champions"
    >
      <header className="courrier-entete">
        <h2 ref={titre} id={idTitre} className="courrier-titre" tabIndex={-1}>
          <Trophee classe="courrier-titre-trophee" />
          {T.titre}
        </h2>
        <button
          type="button"
          className="bouton rond courrier-fermer"
          aria-label={T.fermer}
          onClick={onFermer}
        >
          <IconeFermer />
        </button>
      </header>
      <div className="courrier-defile">
        <div className="courrier-contenu">
          {etat.etat === 'chargement' && (
            <p className="champions-mot" role="status">
              {T.chargement}
            </p>
          )}
          {etat.etat === 'erreur' && (
            <div className="champions-mot" role="alert">
              <p>{T.erreur}</p>
              <button
                type="button"
                className="bouton dialogue-bouton principal"
                onClick={() => {
                  setEtat({ etat: 'chargement' });
                  setEssai(essai + 1);
                }}
              >
                {T.reessayer}
              </button>
            </div>
          )}
          {etat.etat === 'pret' && (
            <>
              {etat.coureurs.length <= 1 && <p className="champions-mot">{T.seul}</p>}
              <ol className="champions-course">
                {etat.coureurs.map((c) => (
                  <Couloir
                    key={c.pseudo}
                    coureur={c}
                    cle={cleAvatar(c, etat.amis, moi)}
                    trophee={etat.coureurs.length > 1 && c.rang === 1 && c.total > 0}
                  />
                ))}
              </ol>
              <div className="champions-regle">
                <p>{T.regle}</p>
                <ul>
                  {JEUX.map(({ id, nom }) => (
                    <li key={id}>
                      <img className="champions-icone" src={ICONES[id]} alt={nom} />
                      {remplir(T.points, {
                        n:
                          id === 'metal'
                            ? Object.values(POINTS_METAL).join(' / ')
                            : String(POINTS_CHAMPIONS[id]),
                      })}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
