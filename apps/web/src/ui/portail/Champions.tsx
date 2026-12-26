import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  JEUX,
  POINTS_CHAMPIONS,
  POINTS_METAL,
  TEXTES_CHAMPIONS,
  type JeuId,
} from '@foliii/content';
import type { LigneChampions } from '@foliii/protocol';
import { cleAvatar } from '../amis';
import type { Api } from '../api';
import { AvatarCochon, Trophee } from '../DessinsCourrier';
import { IconeFermer } from '../Icones';
import { remplir } from '../textes';
import { classerChampions } from './course';
import { IconeJeu } from './IconeJeu';

const T = TEXTES_CHAMPIONS;

type Etat =
  | { etat: 'chargement' }
  | { etat: 'erreur' }
  | { etat: 'pret'; lignes: LigneChampions[]; amis: { id: string; pseudo: string }[] };

/** Un onglet : tous les jeux (`null`), ou un seul. */
type Onglet = JeuId | null;

function regleDe(jeu: Onglet): string {
  if (jeu === null) return T.regleTous;
  if (jeu === 'metal')
    return remplir(T.regleMetal, { min: POINTS_METAL.facile, max: POINTS_METAL.difficile });
  return remplir(T.regle, { n: POINTS_CHAMPIONS[jeu] });
}

/** « Popcorn Farm » : le nom de la collection ne tient pas dans un onglet, et n'aide pas à choisir. */
const nomCourt = (nom: string) => nom.replace(/^Popcorn /, '');

function Onglets({ choisi, onChoisir }: { choisi: Onglet; onChoisir: (jeu: Onglet) => void }) {
  const bouton = (jeu: Onglet, nom: string, dessin: ReactNode) => (
    <button
      key={nom}
      type="button"
      className="champions-onglet"
      aria-pressed={choisi === jeu}
      onClick={(e) => {
        onChoisir(jeu);
        // Un onglet à moitié caché au bord vient en entier, avec son voisin.
        e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest' });
      }}
    >
      {dessin}
      <span>{nom}</span>
    </button>
  );
  return (
    <div className="champions-onglets">
      {bouton(null, T.tous, <Trophee classe="champions-onglet-dessin" />)}
      {JEUX.map(({ id, nom }) =>
        bouton(id, nomCourt(nom), <IconeJeu jeu={id} classe="champions-onglet-dessin" />),
      )}
    </div>
  );
}

interface Props {
  api: Pick<Api, 'champions' | 'listeAmis'>;
  /** Mon id de joueur (mon avatar). */
  moi: string;
  onFermer: () => void;
}

/**
 * Champions Foliii (rendu « C, un onglet par jeu », choisi par Fabio le 26 décembre 2026) : une ligne
 * courte par joueur, tous les jeux ensemble ou un seul, avec ce que rapporte un niveau écrit
 * au-dessus. Entre amis seulement.
 */
export function Champions({ api, moi, onFermer }: Props) {
  const idTitre = useId();
  const titre = useRef<HTMLHeadingElement>(null);
  const [etat, setEtat] = useState<Etat>({ etat: 'chargement' });

  const [jeu, setJeu] = useState<Onglet>(null);
  const defile = useRef<HTMLDivElement>(null);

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
              lignes: course.donnees.lignes,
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

  const classes = etat.etat === 'pret' ? classerChampions(etat.lignes, jeu ?? undefined) : [];
  const vide = jeu !== null && !classes.some((c) => c.points > 0);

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
      {etat.etat === 'pret' && (
        <Onglets
          choisi={jeu}
          onChoisir={(j) => {
            setJeu(j);
            defile.current?.scrollTo(0, 0);
          }}
        />
      )}
      <div ref={defile} className="courrier-defile">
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
              <div className="champions-etat" role="status">
                <p className="champions-regle">{regleDe(jeu)}</p>
                {vide && <p className="champions-mot">{T.personne}</p>}
              </div>
              {!vide && (
                <ol className="champions-liste">
                  {classes.map((c) => (
                    <li
                      key={c.pseudo}
                      className={c.moi ? 'champions-ligne moi' : 'champions-ligne'}
                    >
                      <span className="top-rang">{c.rang}</span>
                      <AvatarCochon cle={cleAvatar(c, etat.amis, moi)} classe="champions-avatar" />
                      <span className="top-pseudo">
                        {c.pseudo}
                        {c.moi && <span className="top-moi">{T.moi}</span>}
                      </span>
                      <span className="champions-points">
                        {c.points}
                        <span className="champions-lu"> {T.points}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
              {etat.lignes.length <= 1 && <p className="champions-mot">{T.seul}</p>}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
