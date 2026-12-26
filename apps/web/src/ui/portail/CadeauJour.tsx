import { enPhrase } from '@foliii/langues';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  cadeauNumero,
  CADEAUX_JOUR,
  CLE_CADEAU_JOUR,
  JEUX,
  NOMS_FUSILS,
  NOMS_SPECIAUX,
  rangCadeau,
  TEXTES_CADEAU_JOUR,
  type JeuId,
} from '@foliii/content';
import type { EtatCadeauJour } from '@foliii/protocol';
import type { Api } from '../api';
import { Dialogue } from '../Dialogues';
import { ICONES_MARCHE, Illustration } from '../Illustrations';
import type { Stockage } from '../sauvegarde';
import { remplir } from '../textes';
import paquetFerme from '../images/cadeau/ferme.webp';
import paquetOuvert from '../images/cadeau/ouvert.webp';

const T = TEXTES_CADEAU_JOUR;
const IMAGES = import.meta.glob<string>(
  '../images/cadeau/{arme,pop,guard,tricycle,machine,steam,cannon}-*.webp',
  {
    eager: true,
    query: '?url',
    import: 'default',
  },
);
const image = (nom: string) => IMAGES[`../images/cadeau/${nom}.webp`] ?? '';

/** Le ruban se défait au moins ce temps, même si le serveur répond tout de suite. */
const RUBAN_MS = 700;

/** Ce que donne un cadeau, jeu par jeu. */
function Contenu({ numero }: { numero: number }) {
  const { farm, metal, pop, guard, tricycle, machine, steam, cannon } = cadeauNumero(numero);
  const parts: Record<JeuId, { dessins: ReactNode; texte: string }> = {
    farm: {
      dessins: (
        <>
          <Illustration emoji={ICONES_MARCHE.piece} />
          {farm.champignons !== undefined && <Illustration emoji={ICONES_MARCHE.champignon} />}
        </>
      ),
      texte: [
        remplir(T.pieces, { n: farm.pieces }),
        ...(farm.champignons === undefined ? [] : [T.champignon]),
      ].join(' '),
    },
    metal: {
      dessins: <img className="cadeau-pixels" src={image(`arme-${metal.fusil}`)} alt="" />,
      texte: `${NOMS_FUSILS[metal.fusil]} ${remplir(T.duree, { n: metal.secondes })}`,
    },
    pop: {
      dessins: pop.map((s, i) => <img key={i} src={image(`pop-${s}`)} alt="" />),
      texte: pop.map((s, i) => (i ? enPhrase(NOMS_SPECIAUX[s]) : NOMS_SPECIAUX[s])).join(', '),
    },
    guard: {
      dessins: <img src={image('guard-popcorn')} alt="" />,
      texte: remplir(T.popcorns, { n: guard.popcorns }),
    },
    tricycle: {
      dessins: <img src={image('tricycle-popcorn')} alt="" />,
      texte: remplir(T.popcorns, { n: tricycle.popcorns }),
    },
    machine: {
      dessins: <img src={image('machine-indice')} alt="" />,
      texte: remplir(T.indices, { n: machine.indices }),
    },
    steam: {
      dessins: <img src={image('steam-rouage')} alt="" />,
      texte: remplir(T.rouages, { n: steam.rouages }),
    },
    cannon: {
      dessins: <img src={image('cannon-pieces')} alt="" />,
      texte: remplir(T.pieces, { n: cannon.pieces }),
    },
  };
  return (
    <ul className="cadeau-parts">
      {JEUX.map(({ id, nom }) => (
        <li key={id} className="cadeau-part">
          <span className="cadeau-dessins" aria-hidden="true">
            {parts[id].dessins}
          </span>
          <span>
            <strong>{nom}</strong>
            {parts[id].texte}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Les sept paquets de la série : ouverts, celui d'aujourd'hui, et les prochains, de plus en plus gros. */
function Semaine({ rang }: { rang: number }) {
  const total = CADEAUX_JOUR.length;
  return (
    <div className="cadeau-semaine" role="img" aria-label={remplir(T.semaine, { n: rang, total })}>
      {CADEAUX_JOUR.map((_, i) => (
        <img
          key={i}
          className={i + 1 === rang ? 'aujourdhui' : i + 1 < rang ? 'passe' : ''}
          style={{ width: `${26 + i * 2.5}px` }}
          src={i + 1 <= rang ? paquetOuvert : paquetFerme}
          alt=""
        />
      ))}
    </div>
  );
}

interface Props {
  api: Pick<Api, 'cadeauJour' | 'ouvrirCadeauJour'>;
  stockage: Stockage;
  joueurId: string;
}

/**
 * Le cadeau du jour, en haut de la page des jeux (« Yes » de Fabio, 25 décembre 2026) : le paquet
 * gigote tant qu'il attend ; le toucher l'ouvre, puis il s'en va jusqu'au lendemain. Chaque jeu
 * donne ensuite sa part à son ouverture.
 */
export function CadeauJour({ api, stockage, joueurId }: Props) {
  /** `null` : pas encore de réponse, ou serveur injoignable (le paquet n'est pas montré). */
  const [etat, setEtat] = useState<EtatCadeauJour | null>(null);
  const [fenetre, setFenetre] = useState<'fermee' | 'ruban' | 'ouverte' | 'panne'>('fermee');
  const occupe = useRef(false);

  // À l'arrivée et à chaque retour sur la page : minuit a pu passer, ou un autre appareil l'ouvrir.
  useEffect(() => {
    let parti = false;
    const lire = async () => {
      if (document.visibilityState === 'hidden' || occupe.current) return;
      const r = await api.cadeauJour();
      // Un paquet ouvert pendant la lecture ne se referme pas.
      if (!parti && r.ok) setEtat((e) => (e && e.numero > r.donnees.numero ? e : r.donnees));
    };
    void lire();
    const relire = () => void lire();
    document.addEventListener('visibilitychange', relire);
    window.addEventListener('pageshow', relire);
    return () => {
      parti = true;
      document.removeEventListener('visibilitychange', relire);
      window.removeEventListener('pageshow', relire);
    };
  }, [api]);

  // Pour les jeux qui ne redemandent pas au serveur (voir CLE_CADEAU_JOUR).
  const numero = etat?.numero;
  useEffect(() => {
    if (numero === undefined) return;
    try {
      stockage.setItem(CLE_CADEAU_JOUR, JSON.stringify({ joueurId, numero }));
    } catch {
      // Stockage refusé : ces jeux attendront le prochain passage.
    }
  }, [stockage, joueurId, numero]);

  const ouvrir = useCallback(async () => {
    if (occupe.current) return;
    occupe.current = true;
    setFenetre('ruban');
    const [r] = await Promise.all([
      api.ouvrirCadeauJour(),
      new Promise((fini) => setTimeout(fini, RUBAN_MS)),
    ]);
    occupe.current = false;
    if (r.ok) setEtat(r.donnees);
    // Fenêtre refermée trop vite (double appui) : le paquet s'en va, son contenu se montre quand même.
    setFenetre((f) => (r.ok ? 'ouverte' : f === 'fermee' ? f : 'panne'));
  }, [api]);

  const visible = fenetre !== 'fermee';
  useEffect(() => {
    if (!visible) return;
    const echap = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFenetre('fermee');
    };
    document.addEventListener('keydown', echap);
    return () => document.removeEventListener('keydown', echap);
  }, [visible]);

  if (etat === null) return null;
  const rang = etat.numero > 0 ? rangCadeau(etat.numero) : 0;
  return (
    <>
      {etat.aOuvrir && (
        <button
          type="button"
          className="cadeau-bouton cadeau-attend"
          aria-label={T.aOuvrir}
          onClick={() => void ouvrir()}
        >
          <img src={paquetFerme} alt="" />
        </button>
      )}
      {visible && (
        <Dialogue titre={T.titre} classe="cadeau-fenetre" onAnnuler={() => setFenetre('fermee')}>
          <img
            key={fenetre}
            className={`cadeau-paquet cadeau-paquet-${fenetre}`}
            src={fenetre === 'ouverte' ? paquetOuvert : paquetFerme}
            alt=""
          />
          {fenetre === 'ruban' && (
            <p className="dialogue-texte" role="status">
              {T.attente}
            </p>
          )}
          {fenetre === 'panne' && (
            <p className="dialogue-texte" role="alert">
              {T.panne}
            </p>
          )}
          {fenetre === 'ouverte' && (
            <>
              <Contenu numero={etat.numero} />
              <Semaine rang={rang} />
              <p className="dialogue-texte">
                {rang === CADEAUX_JOUR.length ? T.recommence : T.demain}
              </p>
            </>
          )}
          {fenetre !== 'ruban' && (
            <div className="dialogue-boutons">
              <button
                type="button"
                className="bouton dialogue-bouton principal"
                onClick={() => (fenetre === 'panne' ? void ouvrir() : setFenetre('fermee'))}
              >
                {fenetre === 'panne' ? T.reessayer : T.ok}
              </button>
            </div>
          )}
        </Dialogue>
      )}
    </>
  );
}
