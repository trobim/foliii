import { useId, useState } from 'react';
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
import { etatAchat, gardeManger, type EtatSacGranules, type Ferme } from '@foliii/game-core';
import { LigneAchat } from './Construire';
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

/** Une case de la grille : le dessin et le nombre, le nom dessous (0 : grisé). */
function Case({ nom, emoji, n }: { nom: string; emoji: string; n: number }) {
  return (
    <li className={n > 0 ? 'gm-case' : 'gm-case zero'}>
      <Illustration emoji={emoji} classe="gm-dessin" />
      <span className="gm-nombre" aria-hidden="true">
        {n}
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
 * La fenêtre du garde-manger : jauge « 8 / 40 », une case par sorte (ce qu'on a d'abord, puis les
 * zéros grisés), et deux lignes à acheter, comme dans « Construire » : le sac de granulés et
 * l'agrandissement suivant s'il en reste un.
 */
export function CarteGardeManger({ ferme, onAcheterGranules, onAgrandir, onFermer }: Props) {
  const vue = gardeManger(ferme);
  const idSac = useId();
  const [reponse, setReponse] = useState<{ texte: string; n: number } | null>(null);
  const raison = raisonSac(vue.sac);
  const { prix } = GARDE_MANGER.sacGranules;
  const offert = vue.sac.etat === 'offert' || (vue.sac.etat === 'pasDePlace' && !!vue.sac.offerts);
  const quantite =
    vue.sac.etat === 'offert'
      ? vue.sac.quantite
      : (vue.sac.etat === 'pasDePlace' && vue.sac.offerts) || GARDE_MANGER.sacGranules.quantite;
  const agrandir = vue.agrandissement ? ACHATS.find((a) => a.id === vue.agrandissement) : null;
  const cases = [
    ...vue.sortes.map(({ sorte, n }) => ({ id: sorte as string, ...sorteDuGardeManger(sorte), n })),
    { id: 'champignons', nom: TG.champignons, emoji: CHAMPIGNON, n: vue.champignons },
  ];
  // Rangées à l'ouverture : acheter un sac ne fait pas sauter les cases.
  const [pleines] = useState(() => new Set(cases.filter((c) => c.n > 0).map((c) => c.id)));
  const rangees = [
    ...cases.filter((c) => pleines.has(c.id)),
    ...cases.filter((c) => !pleines.has(c.id)),
  ];
  return (
    <Dialogue
      titre={TG.titre}
      icone={<Illustration emoji={ICONES_CULTURES.gardeManger} classe="fenetre-icone" />}
      onAnnuler={onFermer}
      fermer={TG.fermer}
      classe="carte-garde-manger"
      classeVoile="voile-garde-manger"
    >
      <p className="gm-places">
        <span className="gm-jauge" aria-hidden="true">
          <span style={{ width: `${Math.min(100, (100 * vue.places) / vue.max)}%` }} />
        </span>
        <span className="masque">{remplir(TG.places, { n: vue.places, max: vue.max })}</span>
        <span aria-hidden="true">{`${vue.places} / ${vue.max}`}</span>
      </p>
      <ul className="gm-grille">
        {rangees.map(({ id, ...c }) => (
          <Case key={id} {...c} />
        ))}
      </ul>
      <ul className="gm-achats">
        <li className="construction">
          <Illustration emoji={GRANULES} classe="construction-vignette" />
          <div className="construction-texte">
            <h3 id={idSac} className="construction-nom">
              {remplir(TG.sac, { n: quantite })}
            </h3>
            {raison && <p className="construction-manque">{raison}</p>}
          </div>
          <button
            type="button"
            className="bouton dialogue-bouton principal construction-acheter"
            data-testid="acheter-granules"
            aria-describedby={idSac}
            disabled={raison !== null}
            onClick={() => setReponse((r) => ({ texte: onAcheterGranules(), n: (r?.n ?? 0) + 1 }))}
          >
            {offert ? (
              TG.gratuit
            ) : (
              <>
                <Illustration emoji={ICONES_MARCHE.piece} classe="construction-piece" />
                <span aria-hidden="true">{prix}</span>
                <span className="masque">
                  {TEXTES_MARCHE.libelles.acheter},{' '}
                  {remplir(TEXTES_MARCHE.libelles.prix, { n: prix })}
                </span>
              </>
            )}
          </button>
        </li>
        {agrandir && (
          <LigneAchat
            achat={agrandir}
            etat={etatAchat(ferme, agrandir.id)}
            onChoisir={() => onAgrandir(agrandir.id)}
            court
          />
        )}
      </ul>
      <p className="gm-reponse" role="status" key={reponse?.n}>
        {reponse?.texte}
      </p>
    </Dialogue>
  );
}
