import { ANCRES_NOTIFICATIONS, direScore, TEXTES_DEFIS, type Jeu } from '@foliii/content';
import { adresseAvatar } from '@foliii/navigateur';
import type { AttenteDefi } from '@foliii/protocol';
import { IconeFermer } from '../Icones';
import { remplir } from '../textes';

const T = TEXTES_DEFIS;

/** Droit aux défis de ce jeu ; Popcorn Cannon a ses duels. */
export const versDefis = (jeu: Jeu): string =>
  `${jeu.adresse}${window.location.search}${ANCRES_NOTIFICATIONS[jeu.id === 'cannon' ? 'duels' : 'defis']}`;

interface BanniereProps {
  defi: AttenteDefi;
  jeu: Jeu;
  onFermer: () => void;
}

/** « Mila te défie ! », au-dessus des jeux : la toucher mène droit au défi, la croix la ferme. */
export function BanniereDefi({ defi, jeu, onFermer }: BanniereProps) {
  const titre =
    defi.etat === 'fini' ? T.banniereFini : jeu.id === 'cannon' ? T.banniereDuel : T.banniere;
  const score = defi.score !== null && defi.etat === 'moi' ? direScore(jeu.id, defi.score) : null;
  return (
    <div className="defi-banniere">
      <a href={versDefis(jeu)} data-testid="defi-banniere">
        <img src={adresseAvatar(defi.avatar)} alt="" />
        <span>
          <strong>{remplir(titre, { pseudo: defi.pseudo })}</strong>
          <small>{score === null ? jeu.nom : `${jeu.nom}, ${score}`}</small>
        </span>
      </a>
      <button type="button" aria-label={T.fermer} onClick={onFermer}>
        <IconeFermer />
      </button>
    </div>
  );
}

/** Ce que dit la carte du jeu : à moi de jouer, ou un résultat à voir. */
export const motDefi = (defi: AttenteDefi): string =>
  defi.etat === 'fini' ? T.badgeFini : T.badge;

/** Sur la carte du jeu : l'ami, et « À toi ! » ou « Résultat ! ». */
export function BadgeDefi({ defi }: { defi: AttenteDefi }) {
  return (
    <span className={`jeu-defi ${defi.etat}`} aria-hidden="true">
      <img src={adresseAvatar(defi.avatar)} alt="" />
      {motDefi(defi)}
    </span>
  );
}
