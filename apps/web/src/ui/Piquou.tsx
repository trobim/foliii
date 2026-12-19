import { useEffect, useMemo, useRef } from 'react';
import { refAvecSortie } from './sortieDouce';
import { TEXTES, TEXTES_COURRIER, TEXTES_MARCHE, TEXTES_TUTO } from '@foliii/content';
import type { QueteDuJourId } from '@foliii/content';
import type { NiveauJoueur, QueteDuJourEnCours, QueteEnCours } from '@foliii/game-core';
import { reperesTuto, type Reperes } from '../scene/reperesTuto';
import { IconeCourrier, IconeFermer, IconePiquou } from './Icones';
import { ICONES_MARCHE, ICONES_TUTO, Illustration } from './Illustrations';
import { LIGNES_QUOI_DE_NEUF, texteEntree, type EntreeJournal, type IconeBulle } from './journal';
import { pourcentXp, ProgressionPiquou } from './QuetesPiquou';
import { remplir, TI } from './textes';

const ID_CARTE = 'carte-piquou';
const TC = TEXTES_COURRIER.carte;
const L = TEXTES_MARCHE.libelles;

/** Part de la demi-hauteur du repère sous son haut où se pose la queue de la bulle. */
const ENFONCE_TETE = 0.3;

/** Le dessin de chaque icône de la bulle (dessins feutrine d'Illustrations). */
export const DESSINS_BULLE: Record<IconeBulle, string> = {
  etoile: ICONES_MARCHE.etoile,
  bebe: ICONES_TUTO.nid,
  livre: TI.emojis.carnet,
};

interface PropsBulle {
  /** Dernier message de Piquou (conseil, salutation, « Bientôt ! »). */
  texte: string;
  /** La bulle est montrée (elle se replie seule après quelques secondes). */
  visible: boolean;
  onFermer: () => void;
}

/**
 * Bulle des messages de Piquou, posée dans la pile des messages en haut de l'écran (sous Piquou).
 * Elle reste dans la page repliée (lue par les lecteurs d'écran, cachée à l'œil).
 */
export function BullePiquou({ texte, visible, onFermer }: PropsBulle) {
  return (
    <div
      className={visible ? 'bulle' : 'bulle masque'}
      data-evite-menu={visible ? '' : undefined}
      role="status"
      aria-label={TI.cactus}
      onClick={onFermer}
    >
      <p className="bulle-texte">
        <strong className="bulle-nom">{TEXTES.nomCactus}</strong>
        <span>{texte}</span>
      </p>
    </div>
  );
}

/* ============================================================================
 * Piquou dans la ferme : la bulle à icône au-dessus de sa tête, et son bouton caché (clavier)
 * ========================================================================== */

interface PropsBulleScene {
  icone: IconeBulle;
  mouvementReduit: boolean;
  /** Toucher la bulle fait comme toucher Piquou : sa carte s'ouvre. */
  onToucher: () => void;
  /** Magasin des repères (tests). */
  reperes?: Reperes;
}

/**
 * Petite bulle blanche arrondie, avec sa queue, posée au-dessus de la tête de Piquou dans la
 * scène (rendu COUR-B-icone) : UNE icône dit ce qui attend. Elle suit Piquou (caméra, appui
 * long) grâce au repère `piquou` calculé par la scène, dans une boucle requestAnimationFrame
 * (pas de rendu React à chaque image). Elle flotte doucement, immobile en mouvement réduit.
 */
export function BulleScenePiquou({
  icone,
  mouvementReduit,
  onToucher,
  reperes = reperesTuto,
}: PropsBulleScene) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const retirer = reperes.demander('piquou');
    let id = 0;
    const poser = () => {
      const r = reperes.lire('piquou');
      const el = ref.current;
      if (el) {
        const vu = r?.visible === true;
        if (el.dataset.visible !== (vu ? 'oui' : 'non')) el.dataset.visible = vu ? 'oui' : 'non';
        if (r && vu) {
          // La boîte englobante dépasse un peu de la fleur : la queue se pose juste sur elle.
          const tete = r.haut + (r.y - r.haut) * ENFONCE_TETE;
          el.style.transform = `translate(${Math.round(r.x)}px, ${Math.round(tete)}px)`;
        }
      }
      id = requestAnimationFrame(poser);
    };
    poser();
    return () => {
      cancelAnimationFrame(id);
      retirer();
    };
  }, [reperes]);
  return (
    <div
      ref={ref}
      className={mouvementReduit ? 'bulle-scene-piquou immobile' : 'bulle-scene-piquou'}
      data-visible="non"
      data-icone={icone}
      data-testid="bulle-scene-piquou"
      role="img"
      aria-label={TEXTES_COURRIER.piquou.bulle[icone]}
      onClick={onToucher}
    >
      <span className="bulle-scene-piquou-corps" key={icone}>
        <Illustration emoji={DESSINS_BULLE[icone]} classe="bulle-scene-piquou-icone" />
      </span>
    </div>
  );
}

/**
 * Piquou pour le clavier et les lecteurs d'écran (à l'œil, on le touche dans la ferme) : caché,
 * visible au focus, comme la boîte aux lettres ou le nid.
 */
export function PiquouClavier({ ouverte, onToucher }: { ouverte: boolean; onToucher: () => void }) {
  return (
    <div className="cache-focus jeton-piquou" data-evite-menu="">
      <button
        type="button"
        className="bouton bouton-nid"
        aria-expanded={ouverte}
        aria-controls={ouverte ? ID_CARTE : undefined}
        onClick={onToucher}
      >
        {TEXTES_COURRIER.piquou.clavier}
      </button>
    </div>
  );
}

/* ============================================================================
 * Le bouton Courrier (coin bas gauche)
 * ========================================================================== */

/** Ce que dit la pastille rouge : rien à 0, « 9+ » au-delà de 9. */
export function textePastille(n: number): string | null {
  if (n <= 0) return null;
  return n > 9 ? TEXTES_COURRIER.courrier.plusDeNeuf : String(n);
}

/**
 * Coin bas gauche (rendu COUR-B-icone) : l'enveloppe à cachet cœur, avec une pastille rouge et le
 * nombre de choses à lire (cadeaux, demandes d'ami, dessins). Le toucher ouvre le courrier (la
 * carte Copains, ou la petite carte sans compte).
 */
export function BoutonCourrier({
  nombre,
  ouvert,
  onToucher,
}: {
  nombre: number;
  ouvert: boolean;
  onToucher: () => void;
}) {
  const pastille = textePastille(nombre);
  return (
    <button
      type="button"
      className="bouton rond bouton-courrier"
      data-evite-menu=""
      aria-label={
        pastille
          ? remplir(TEXTES_COURRIER.courrier.aLire, { n: nombre })
          : TEXTES_COURRIER.courrier.nom
      }
      aria-expanded={ouvert}
      onClick={onToucher}
    >
      <IconeCourrier classe="bouton-courrier-icone" />
      {pastille && (
        <span
          className="bouton-courrier-pastille"
          data-testid="pastille-courrier"
          aria-hidden="true"
        >
          {pastille}
        </span>
      )}
    </button>
  );
}

/* ============================================================================
 * La carte de Piquou (rendu COUR-PIQUOU-carte)
 * ========================================================================== */

/** Une ligne de « Quoi de neuf ? ». */
export type LigneQuoiDeNeuf =
  | { genre: 'quete'; pieces: number }
  | { genre: 'queteDuJour'; quete: QueteDuJourId; pieces: number }
  | { genre: 'journal'; entree: EntreeJournal };

/**
 * Les lignes de « Quoi de neuf ? », 5 au plus : d'abord les récompenses à prendre (quête, puis
 * quêtes du jour), puis le journal, du plus récent au plus ancien.
 */
export function lignesQuoiDeNeuf(
  quete: QueteEnCours | null,
  quetesDuJour: readonly QueteDuJourEnCours[],
  journal: readonly EntreeJournal[],
): LigneQuoiDeNeuf[] {
  const lignes: LigneQuoiDeNeuf[] = [];
  if (quete?.finie) lignes.push({ genre: 'quete', pieces: quete.quete.pieces });
  for (const q of quetesDuJour) {
    if (q.finie && !q.recue)
      lignes.push({ genre: 'queteDuJour', quete: q.quete.id, pieces: q.quete.pieces });
  }
  for (const entree of journal) lignes.push({ genre: 'journal', entree });
  return lignes.slice(0, LIGNES_QUOI_DE_NEUF);
}

/** Le dessin d'une ligne du journal. */
function dessinEntree(e: EntreeJournal): string {
  switch (e.genre) {
    case 'naissance':
      return ICONES_TUTO.nid;
    case 'adoption':
      return ICONES_TUTO.villageois;
    case 'page':
    case 'nouveaute':
      return TI.emojis.carnet;
  }
}

/** Pièces (dessin + « +30 »), nom accessible « 30 pièces ». */
function Pieces({ n }: { n: number }) {
  return (
    <span className="quoi-pieces">
      <Illustration emoji={ICONES_MARCHE.piece} classe="quoi-piece" />
      <span aria-hidden="true">{`+${n}`}</span>
      <span className="masque">{remplir(TC.pieces, { n })}</span>
    </span>
  );
}

function Ligne({
  ligne,
  onRecompense,
  onRecompenseDuJour,
}: {
  ligne: LigneQuoiDeNeuf;
  onRecompense: () => void;
  onRecompenseDuJour: (quete: QueteDuJourId) => void;
}) {
  if (ligne.genre === 'journal') {
    const e = ligne.entree;
    return (
      <li className="quoi-ligne" data-genre={e.genre}>
        <Illustration emoji={dessinEntree(e)} classe="quoi-dessin" />
        <span className="quoi-texte">{texteEntree(e)}</span>
        {e.genre === 'adoption' && e.pieces > 0 && <Pieces n={e.pieces} />}
      </li>
    );
  }
  return (
    <li className="quoi-ligne quoi-recompense" data-genre={ligne.genre}>
      <Illustration emoji={ICONES_MARCHE.etoile} classe="quoi-dessin" />
      <span className="quoi-texte">
        {ligne.genre === 'quete' ? TC.queteFinie : TC.queteDuJourFinie}
      </span>
      <button
        type="button"
        className="bouton quoi-prendre"
        onClick={() => (ligne.genre === 'quete' ? onRecompense() : onRecompenseDuJour(ligne.quete))}
      >
        <span>{TC.prendre}</span>
        <Pieces n={ligne.pieces} />
      </button>
    </li>
  );
}

interface PropsCarte {
  onFermer: () => void;
  /** Le conseil du moment, en tête de la carte. */
  conseil: string;
  /** `niveauDe(ferme.xp)` : tuile « Niveau ». */
  niveau: NiveauJoueur;
  /** `queteEnCours(ferme)`. */
  quete: QueteEnCours | null;
  /** `quetesDuJourEnCours(ferme)`. */
  quetesDuJour?: readonly QueteDuJourEnCours[];
  /** Le journal de Piquou (le plus récent d'abord), lu à l'ouverture. */
  journal: readonly EntreeJournal[];
  onRecompense: () => void;
  onRecompenseDuJour?: (quete: QueteDuJourId) => void;
  /** « Guide » ouvre le guide de Piquou. */
  onGuide: () => void;
}

/**
 * La carte de Piquou en plein écran (mode concentration), fermée par la croix ou Échap : en
 * tête Piquou et le conseil du moment ; « Quoi de neuf ? » (récompenses à prendre et derniers
 * événements, 5 au plus) ; la quête en cours ou les quêtes du jour ; puis deux tuiles : Guide et
 * Niveau avec la barre d'XP.
 */
export function CartePiquou({
  onFermer,
  conseil,
  niveau,
  quete,
  quetesDuJour = [],
  journal,
  onRecompense,
  onRecompenseDuJour = () => {},
  onGuide,
}: PropsCarte) {
  const refCarte = useMemo(() => refAvecSortie(), []);
  const lignes = lignesQuoiDeNeuf(quete, quetesDuJour, journal);
  const xpMax = niveau.xpPourSuivant;
  const texteXp =
    xpMax === null
      ? remplir(L.xp, { n: niveau.xpDansNiveau })
      : `${niveau.xpDansNiveau} / ${remplir(L.xp, { n: xpMax })}`;
  const titreNiveau = remplir(L.niveau, { n: niveau.niveau });
  const avecQuete = (quete !== null && !quete.finie) || quetesDuJour.length > 0;
  return (
    <div
      ref={refCarte}
      id={ID_CARTE}
      className="carte-piquou"
      data-evite-menu=""
      role="region"
      aria-label={L.carteCactus}
    >
      <button
        type="button"
        className="bouton rond fermer"
        aria-label={TI.fermerAide}
        onClick={onFermer}
      >
        <IconeFermer />
      </button>
      <div className="carte-piquou-defile">
        <div className="carte-piquou-contenu">
          <div className="piquou-entete">
            <IconePiquou classe="piquou-avatar" />
            <p className="bulle-texte">
              <strong className="bulle-nom">{TEXTES.nomCactus}</strong>
              <span>{conseil}</span>
            </p>
          </div>

          <section className="quoi-de-neuf" aria-label={TC.quoiDeNeuf} data-testid="quoi-de-neuf">
            <h2 className="quoi-titre">{TC.quoiDeNeuf}</h2>
            {lignes.length > 0 ? (
              <ul className="quoi-liste">
                {lignes.map((l, i) => (
                  <Ligne
                    key={
                      l.genre === 'journal'
                        ? `j${i}-${l.entree.quand}`
                        : `${l.genre}${'quete' in l ? l.quete : ''}`
                    }
                    ligne={l}
                    onRecompense={onRecompense}
                    onRecompenseDuJour={onRecompenseDuJour}
                  />
                ))}
              </ul>
            ) : (
              <p className="quoi-rien">{TC.rien}</p>
            )}
          </section>

          {avecQuete && (
            <ProgressionPiquou
              niveau={niveau}
              quete={quete?.finie ? null : quete}
              onRecompense={onRecompense}
              quetesDuJour={quetesDuJour}
              onRecompenseDuJour={onRecompenseDuJour}
              avecNiveau={false}
              avecBoutons={false}
            />
          )}

          <div className="carte-piquou-tuiles">
            <button type="button" className="bouton tuile-piquou tuile-guide" onClick={onGuide}>
              <Illustration emoji={TI.emojis.carnet} classe="tuile-piquou-dessin" />
              <span className="tuile-piquou-nom">{TEXTES_TUTO.guide.bouton}</span>
            </button>
            <div className="tuile-piquou tuile-niveau" data-testid="tuile-niveau">
              <Illustration emoji={ICONES_MARCHE.etoile} classe="tuile-piquou-dessin" />
              <span className="tuile-piquou-nom">{titreNiveau}</span>
              <span
                className="xp-barre"
                role="meter"
                aria-label={titreNiveau}
                aria-valuemin={0}
                aria-valuemax={xpMax ?? niveau.xpDansNiveau}
                aria-valuenow={niveau.xpDansNiveau}
                aria-valuetext={texteXp}
              >
                <span className="xp-rempli" style={{ width: `${pourcentXp(niveau)}%` }} />
              </span>
              <span className="xp-texte" aria-hidden="true">
                {texteXp}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
