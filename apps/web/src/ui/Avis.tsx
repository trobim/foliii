import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { COMPTE, TEXTES } from '@foliii/content';
import { HumeurSchema, type Humeur } from '@foliii/protocol';
import type { Api } from './api';
import { texteErreur, useZoneVisible, type ErreurCompte } from './Compte';
import { Dialogue } from './Dialogues';
import { IconeHumeur } from './Icones';
import { remplir } from './textes';

const T = TEXTES.compte;
const HUMEURS: readonly Humeur[] = HumeurSchema.options;

interface Props {
  api: Pick<Api, 'envoyerAvis'>;
  /** D'où vient l'avis (lu par l'admin) : la ferme, la page des jeux ou un jeu choisi. */
  ecran?: string;
  /** Une question de plus, entre l'humeur et le texte (page des jeux : quel jeu ?). */
  children?: ReactNode;
  /** Avis bien reçu : la carte se ferme et Piquou dit merci en haut. */
  onEnvoye: () => void;
  onFermer: () => void;
  /** L'écran d'avant, quand la carte vient d'un menu (flèche en haut à gauche). */
  onRetour?: (() => void) | undefined;
}

/**
 * Carte « Ton avis » (ferme : Menu → Avis ; page des jeux ; compte requis) : trois humeurs dessinées, un petit texte
 * libre (300 caractères, compteur), l'avertissement « pas de nom, d'adresse ni d'école », Envoyer.
 */
export function Avis({ api, ecran = 'ferme', children, onEnvoye, onFermer, onRetour }: Props) {
  useZoneVisible();
  const [humeur, setHumeur] = useState<Humeur | null>(null);
  const [texte, setTexte] = useState('');
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const idChamp = useId();
  const idAvert = useId();
  const max = COMPTE.avis.maxCaracteres;

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    if (!humeur || envoi) return;
    setEnvoi(true);
    setErreur(null);
    const r = await api.envoyerAvis({ humeur, texte: texte.trim().slice(0, max), ecran });
    setEnvoi(false);
    if (r.ok) onEnvoye();
    else setErreur(r.erreur);
  };

  return (
    <Dialogue
      titre={T.avis.titre}
      onAnnuler={onRetour ?? onFermer}
      onFermer={onFermer}
      fermer={T.boutons.fermer}
      {...(onRetour ? { retour: T.admin.retour } : {})}
      classe="carte-avis"
      classeVoile="voile-haut"
    >
      <form className="compte-formulaire" onSubmit={(e) => void envoyer(e)} noValidate>
        <div className="avis-humeurs" role="radiogroup" aria-label={T.avis.humeur}>
          {HUMEURS.map((h, i) => (
            <button
              key={h}
              type="button"
              role="radio"
              className="bouton avis-humeur"
              aria-checked={humeur === h}
              data-focus-depart={i === 0 ? '' : undefined}
              onClick={() => setHumeur(h)}
            >
              <IconeHumeur humeur={h} />
              <span className="avis-humeur-texte">{T.avis.humeurs[h]}</span>
            </button>
          ))}
        </div>
        {children}
        <div className="champ">
          <p className="avis-tete-champ">
            <label className="champ-label" htmlFor={idChamp}>
              {T.avis.champ}
            </label>
            <span className="avis-compteur">{remplir(T.avis.compteur, { n: texte.length })}</span>
          </p>
          <textarea
            id={idChamp}
            className="champ-saisie avis-texte"
            value={texte}
            maxLength={max}
            rows={3}
            placeholder={T.avis.exemple}
            autoCapitalize="sentences"
            aria-describedby={idAvert}
            onFocus={(ev) => {
              const el = ev.currentTarget;
              window.setTimeout(() => el.scrollIntoView?.({ block: 'center' }), 250);
            }}
            onChange={(ev) => setTexte(ev.target.value.slice(0, max))}
          />
          <p id={idAvert} className="champ-aide avis-avertissement">
            {T.avis.avertissement}
          </p>
        </div>
        <p className="compte-erreur" role="alert">
          {erreur === 'reseau' ? T.avis.reseau : erreur ? texteErreur(erreur) : ''}
        </p>
        <button
          type="submit"
          className="bouton dialogue-bouton principal compte-envoyer"
          disabled={!humeur || envoi}
          aria-busy={envoi}
        >
          {T.boutons.envoyer}
        </button>
      </form>
    </Dialogue>
  );
}
