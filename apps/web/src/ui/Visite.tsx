import { TEXTES_AMIS, type EmojiAmiId } from '@foliii/content';
import { avancerFerme, type Ferme } from '@foliii/game-core';
import type { CodeErreur } from '@foliii/protocol';
import type { Api } from './api';
import { RangeeEmojis } from './Courrier';
import { IconeRetour } from './Icones';
import { validerFerme } from './sauvegarde';
import { remplir } from './textes';

const TA = TEXTES_AMIS;

/** Une visite chez un copain : sa ferme (nulle pendant le chargement), lecture seule. */
export interface EtatVisite {
  id: string;
  pseudo: string;
  ferme: Ferme | null;
  /** Heure de l'arrivée (taille des bébés, barre du nid) : la ferme ne bouge pas pendant la visite. */
  t: number;
}

/**
 * Va chercher la ferme d'un copain (`GET /api/amis/:id/ferme`). Lecture seule : rien n'est écrit
 * sur l'appareil, rien ne part vers le serveur. La ferme est relue comme une sauvegarde
 * (`validerFerme`) avant d'entrer dans la scène.
 *
 * La copie du serveur date du dernier envoi du copain : depuis, le temps a pu faire naître des
 * bébés (nid), grandir des bébés, arriver des cartes du Pérou. On l'avance donc jusqu'à `t`
 * (l'heure de l'arrivée) avec les mêmes règles que chez lui (`avancerFerme`, hasard tiré de la
 * graine du nid) : on voit les mêmes cochons d'Inde que lui. Rien n'est renvoyé au serveur.
 */
export async function chargerVisite(
  api: Pick<Api, 'fermeAmi'>,
  id: string,
  t: number,
): Promise<{ ok: true; pseudo: string; ferme: Ferme } | { ok: false; erreur: CodeErreur }> {
  const r = await api.fermeAmi(id);
  if (!r.ok) return { ok: false, erreur: r.erreur };
  const ferme = validerFerme(r.donnees.ferme);
  if (!ferme) return { ok: false, erreur: 'interne' };
  return { ok: true, pseudo: r.donnees.pseudo, ferme: avancerFerme(ferme, t) };
}

interface Props {
  pseudo: string;
  chargement: boolean;
  onRetour: () => void;
  onEmoji: (e: EmojiAmiId) => void;
  /** Un dessin part : la rangée attend la réponse. */
  envoi: boolean;
}

/**
 * Pendant une visite : en haut, la flèche ronde pour rentrer et la pastille « Chez Lulu » ; en bas,
 * sous le pouce, les dessins à lui laisser. La ferme de l'ami reste dégagée au milieu. Les coins de
 * ma ferme sont cachés (l'écran s'en charge).
 */
export function BandeauVisite({ pseudo, chargement, onRetour, onEmoji, envoi }: Props) {
  return (
    <section className="bandeau-visite" aria-label={remplir(TA.visite.bandeau, { pseudo })}>
      <div className="visite-tete">
        <button
          type="button"
          className="bouton rond visite-retour"
          aria-label={TA.boutons.retour}
          onClick={onRetour}
        >
          <IconeRetour />
        </button>
        <h2 className="visite-titre">
          {chargement
            ? remplir(TA.visite.chargement, { pseudo })
            : remplir(TA.visite.bandeau, { pseudo })}
        </h2>
      </div>
      {!chargement && (
        <div className="visite-dessins">
          <p className="visite-dessins-titre" aria-hidden="true">
            {TA.visite.dessins}
          </p>
          <RangeeEmojis
            nom={remplir(TA.visite.laisserUnMot, { pseudo })}
            desactive={envoi}
            onEnvoyer={onEmoji}
          />
        </div>
      )}
    </section>
  );
}
