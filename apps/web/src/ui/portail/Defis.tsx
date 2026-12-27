import { ANCRES_NOTIFICATIONS, direScore, TEXTES_DEFIS, type Jeu } from '@foliii/content';
import { nombre } from '@foliii/langues';
import { adresseAvatar } from '@foliii/navigateur';
import type { AttenteDefi } from '@foliii/protocol';
import { remplir } from '../textes';

const T = TEXTES_DEFIS;

/** Droit aux défis de ce jeu ; Popcorn Cannon a ses duels. */
export const versDefis = (jeu: Jeu): string =>
  `${jeu.adresse}${window.location.search}${ANCRES_NOTIFICATIONS[jeu.id === 'cannon' ? 'duels' : 'defis']}`;

/** « Mila te défie ! », au-dessus des jeux : la toucher mène droit au défi. */
export function BanniereDefi({ defi, jeu }: { defi: AttenteDefi; jeu: Jeu }) {
  const titre =
    defi.etat === 'fini' ? T.banniereFini : jeu.id === 'cannon' ? T.banniereDuel : T.banniere;
  const score =
    defi.score !== null && defi.etat === 'moi' ? direScore(jeu.id, nombre(defi.score)) : null;
  return (
    <a className="defi-banniere" href={versDefis(jeu)} data-testid="defi-banniere">
      <img src={adresseAvatar(defi.avatar)} alt="" />
      <span>
        <strong>{remplir(titre, { pseudo: defi.pseudo })}</strong>
        <small>{score === null ? jeu.nom : `${jeu.nom}, ${score}`}</small>
      </span>
    </a>
  );
}

/** Sur la carte du jeu : l'ami, et « À toi ! ». */
export function BadgeDefi({ defi }: { defi: AttenteDefi }) {
  return (
    <span className="jeu-defi" aria-hidden="true">
      <img src={adresseAvatar(defi.avatar)} alt="" />
      {T.badge}
    </span>
  );
}
