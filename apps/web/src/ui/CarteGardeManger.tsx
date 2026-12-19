import { useState } from 'react';
import {
  ACHATS,
  FRUITS,
  GARDE_MANGER,
  LEGUMES,
  NOURRITURES,
  TEXTES_CULTURES,
  TEXTES_MARCHE,
  type AchatId,
  type SorteStock,
} from '@foliii/content';
import { gardeManger, type EtatSacGranules, type Ferme } from '@foliii/game-core';
import { Dialogue } from './Dialogues';
import { ICONES_CULTURES, ICONES_MARCHE, Illustration } from './Illustrations';
import { remplir, TI } from './textes';

/*
 * La carte du garde-manger (rendu PLANT-3), ouverte en touchant le buffet dans la scène : ce qu'on
 * a en stock (granulés, légumes, fruits, 0 grisé), les champignons à part, le sac de granulés à
 * acheter et l'agrandissement suivant. Tout vient de `gardeManger(ferme)` de game-core.
 */

const TG = TEXTES_CULTURES.gardeManger;

/** Nom et dessin d'une sorte du garde-manger (granulés, légume ou fruit). */
export function sorteDuGardeManger(sorte: SorteStock): { nom: string; emoji: string } {
  const x =
    NOURRITURES.find((n) => n.id === sorte) ??
    LEGUMES.find((l) => l.id === sorte) ??
    FRUITS.find((f) => f.id === sorte);
  return { nom: x?.nom ?? sorte, emoji: x?.emoji ?? '' };
}

const CHAMPIGNON = NOURRITURES.find((n) => n.rare)?.emoji ?? ICONES_MARCHE.champignon;
const GRANULES = NOURRITURES.find((n) => n.id === 'granules')?.emoji ?? '';

/** La raison écrite sous le bouton « Granulés » quand on ne peut pas acheter le sac, sinon `null`. */
export function raisonSac(sac: EtatSacGranules): string | null {
  if (sac.etat === 'pasDePlace') return remplir(TG.pasDePlace, { n: sac.libres });
  if (sac.etat === 'pasAssez') return remplir(TG.pasAssez, { n: sac.manque });
  return null;
}

/** Une case de la grille : le dessin, la pastille du compteur, le nom (0 : grisé). */
function Case({ nom, emoji, n }: { nom: string; emoji: string; n: number }) {
  return (
    <li className={n > 0 ? 'gm-case' : 'gm-case zero'}>
      <span className="gm-disque">
        <Illustration emoji={emoji} classe="gm-dessin" />
        <span className={n > 0 ? 'pastille-compteur' : 'pastille-compteur zero'} aria-hidden="true">
          {n}
        </span>
      </span>
      <span className="gm-nom">{nom}</span>
      <span className="masque">{remplir(TI.enStock, { n })}</span>
    </li>
  );
}

interface Props {
  ferme: Ferme;
  /** Acheter un sac (game-core `acheterGranules`) : rend le texte de la réponse. */
  onAcheterGranules: () => string;
  /** Ouvrir la carte d'achat de l'agrandissement (elle confirme). */
  onAgrandir: (achat: AchatId) => void;
  onFermer: () => void;
}

/**
 * Carte crème plein écran (mode concentration) : titre, « 26 / 40 places », grille des sortes,
 * champignons, bouton « Granulés » (prix visible, grisé avec la raison), « Agrandir » s'il reste
 * un agrandissement, Fermer.
 */
export function CarteGardeManger({ ferme, onAcheterGranules, onAgrandir, onFermer }: Props) {
  const vue = gardeManger(ferme);
  const [reponse, setReponse] = useState<{ texte: string; n: number } | null>(null);
  const raison = raisonSac(vue.sac);
  const { prix, quantite } = GARDE_MANGER.sacGranules;
  const agrandir = vue.agrandissement ? ACHATS.find((a) => a.id === vue.agrandissement) : null;
  return (
    <Dialogue
      titre={TG.titre}
      onAnnuler={onFermer}
      fermer={TG.fermer}
      classe="carte-garde-manger"
      classeVoile="voile-garde-manger"
    >
      <p className="gm-places">{remplir(TG.places, { n: vue.places, max: vue.max })}</p>
      <ul className="gm-grille">
        {vue.sortes.map(({ sorte, n }) => (
          <Case key={sorte} {...sorteDuGardeManger(sorte)} n={n} />
        ))}
        <Case nom={TG.champignons} emoji={CHAMPIGNON} n={vue.champignons} />
      </ul>
      <div className="gm-actions">
        <div className="gm-action">
          <button
            type="button"
            className="bouton dialogue-bouton principal gm-granules"
            data-testid="acheter-granules"
            data-focus-depart=""
            disabled={raison !== null}
            onClick={() => setReponse((r) => ({ texte: onAcheterGranules(), n: (r?.n ?? 0) + 1 }))}
          >
            <Illustration emoji={GRANULES} classe="gm-bouton-dessin" />
            {TG.granules}
            <span className="gm-prix">
              <Illustration emoji={ICONES_MARCHE.piece} classe="gm-piece" />
              <span className="masque">{remplir(TEXTES_MARCHE.libelles.prix, { n: prix })}</span>
              <span aria-hidden="true">{prix}</span>
            </span>
          </button>
          <p className="gm-sous">{raison ?? remplir(TG.sac, { n: quantite })}</p>
        </div>
        {agrandir && (
          <div className="gm-action">
            <button
              type="button"
              className="bouton dialogue-bouton secondaire gm-agrandir"
              data-testid="agrandir-garde-manger"
              onClick={() => onAgrandir(agrandir.id)}
            >
              <Illustration emoji={ICONES_CULTURES.gardeManger} classe="gm-bouton-dessin" />
              {TG.agrandir}
            </button>
          </div>
        )}
      </div>
      <p className="gm-reponse" role="status" key={reponse?.n}>
        {reponse?.texte}
      </p>
    </Dialogue>
  );
}
