import { TEXTES } from '@foliii/content';
import { dureeAbsence, niveauDe, type Ferme } from '@foliii/game-core';
import { Dialogue } from './Dialogues';
import { IconeAppareil, IconeNuage } from './Icones';
import { remplir } from './textes';

const T = TEXTES.compte;

/** Résumé d'une ferme : cochons d'Inde, pièces, niveau (game-core), dernière visite. */
export function resumeFerme(ferme: Ferme, maintenant: number) {
  return {
    // Un nombre ne se sépare jamais de son mot (« 180 pièces », « niveau 2 ») en fin de ligne.
    resume: remplir(T.choixFerme.resume, {
      cochons: ferme.cochons.length,
      pieces: ferme.pieces,
      niveau: niveauDe(ferme.xp).niveau,
    })
      .replace(/ (\d)/g, '\u00a0$1')
      .replace(/(\d) /g, '$1\u00a0'),
    // « Vue il y a 2 jours ».
    quand: remplir(T.choixFerme.quand, {
      quand: remplir(T.choixFerme.ilYA, { duree: dureeAbsence(maintenant - ferme.majLe) }),
    }),
  };
}

interface Props {
  locale: Ferme;
  serveur: Ferme;
  maintenant: number;
  onChoisir: (garder: 'compte' | 'appareil') => void;
}

/**
 * « Quelle ferme garder ? » : on entre dans un compte sur un appareil qui a déjà une ferme avec de
 * la progression. Deux résumés côte à côte, deux boutons d'un mot. L'autre ferme reste en copie
 * de secours sur l'appareil (jamais effacée). Pas de croix : il faut choisir.
 */
export function ChoixFerme({ locale, serveur, maintenant, onChoisir }: Props) {
  const fermes = [
    {
      id: 'compte' as const,
      titre: T.choixFerme.compte,
      icone: <IconeNuage etat="sauve" classe="choix-icone" />,
      bouton: T.boutons.garderCompte,
      ...resumeFerme(serveur, maintenant),
    },
    {
      id: 'appareil' as const,
      titre: T.choixFerme.appareil,
      icone: <IconeAppareil classe="choix-icone" />,
      bouton: T.boutons.garderAppareil,
      ...resumeFerme(locale, maintenant),
    },
  ];
  return (
    // Échap ou un toucher à côté ne choisit rien : la carte reste.
    <Dialogue titre={T.choixFerme.titre} onAnnuler={() => {}} classe="carte-choix-ferme">
      <div className="choix-fermes" data-testid="choix-ferme">
        {fermes.map((f) => (
          <section key={f.id} className={`choix-colonne choix-${f.id}`} aria-label={f.titre}>
            {f.icone}
            <h3 className="choix-titre">{f.titre}</h3>
            <p className="choix-resume">{f.resume}</p>
            <p className="choix-quand">{f.quand}</p>
            <button
              type="button"
              className="bouton dialogue-bouton principal choix-bouton"
              data-focus-depart={f.id === 'compte' ? '' : undefined}
              onClick={() => onChoisir(f.id)}
            >
              {f.bouton}
            </button>
          </section>
        ))}
      </div>
      <p className="dialogue-texte choix-rassure">{T.choixFerme.rassure}</p>
    </Dialogue>
  );
}
