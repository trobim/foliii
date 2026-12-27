import { useEffect, useState } from 'react';
import { JEUX, TEXTES } from '@foliii/content';
import type { PlantageVu } from '@foliii/protocol';
import { Choix } from './AdminCadeaux';
import { copier } from './AdminInviter';
import type { Api } from './api';
import { texteErreur, type ErreurCompte } from './Compte';
import { dateCourte, depuisQuand } from './dates';
import { IconeJeu } from './portail/IconeJeu';
import { remplir } from './textes';

const A = TEXTES.compte.admin;
const P = A.plantages;
const ONGLETS = ['nouveaux', 'repares'] as const;
type Onglet = (typeof ONGLETS)[number];

/** Le jeu, ou toute la collection pour la page des jeux (« accueil »). */
export const nomPlantage = (p: Pick<PlantageVu, 'jeu'>) =>
  JEUX.find((j) => j.id === p.jeu)?.nom ?? 'Foliii';

const combien = (p: PlantageVu) => remplir(P.combien, { n: p.fois, total: p.appareils });

const NAVIGATEURS = {
  safari: 'Safari',
  chrome: 'Chrome',
  firefox: 'Firefox',
  edge: 'Edge',
  samsung: 'Samsung Internet',
  autre: P.autreNavigateur,
};
const nomAppareil = (s: PlantageVu['sur'][number]) =>
  `${P.noms[s.appareil]}, ${NAVIGATEURS[s.navigateur]}`;

/** Ce qu'il faut pour réparer, tel qu'on le lit et tel qu'on le copie. */
const technique = (p: PlantageVu) =>
  [p.message, p.trace, remplir(P.version, { version: p.version })].filter(Boolean).join('\n');

/** Tout le plantage en texte, à coller à Claude. */
export const pourClaude = (p: PlantageVu) =>
  [
    `${nomPlantage(p)} : ${P.moments[p.moment]}`,
    combien(p),
    ...p.sur.map((s) => `- ${nomAppareil(s)} : ${s.fois}`),
    `${p.premierLe} → ${p.dernierLe}`,
    '',
    technique(p),
  ].join('\n');

function Image({ jeu }: { jeu: string }) {
  const connu = JEUX.find((j) => j.id === jeu);
  return connu ? (
    <IconeJeu jeu={connu.id} classe="" nom={connu.nom} />
  ) : (
    <img src="/icones/foliii-180.png" alt="Foliii" />
  );
}

interface PropsListe {
  liste: PlantageVu[] | null;
  panne: ErreurCompte | null;
  attente: React.ReactNode;
  onChoisir: (p: PlantageVu) => void;
}

/** Ce qui a planté : les nouveaux, puis ceux qu'on a réparés. */
export function Plantages({ liste, panne, attente, onChoisir }: PropsListe) {
  const [onglet, setOnglet] = useState<Onglet>('nouveaux');
  const montres = liste?.filter((p) => p.repare === (onglet === 'repares'));
  return (
    <div className="admin-section">
      <Choix
        nom={P.titre}
        valeur={onglet}
        options={ONGLETS.map((v) => ({ v, texte: P.onglets[v] }))}
        onChoisir={setOnglet}
      />
      <p className="compte-erreur" role="alert">
        {panne ? texteErreur(panne) : ''}
      </p>
      {!liste && !panne && attente}
      {montres?.length === 0 && <p className="admin-vide">{P.aucun}</p>}
      {montres && montres.length > 0 && (
        <ul className="admin-liste" data-testid="admin-plantages">
          {montres.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="bouton admin-joueur stats-bloque admin-plantage"
                onClick={() => onChoisir(p)}
              >
                <Image jeu={p.jeu} />
                <span>
                  <strong>{P.moments[p.moment]}</strong>
                  {p.revenu && <em className="admin-nouveau">{P.revenu}</em>}
                  <span className="admin-date">{combien(p)}</span>
                  <span className="admin-date">
                    {remplir(P.derniere, { quand: depuisQuand(p.dernierLe) })}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Un plantage : sur quels appareils, de quoi le réparer, et « Réparé ». */
export function UnPlantage({
  api,
  plantage: p,
  onRepare,
}: {
  api: Pick<Api, 'plantageRepare'>;
  plantage: PlantageVu;
  onRepare: () => void;
}) {
  const [copie, setCopie] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<ErreurCompte | null>(null);
  useEffect(() => {
    if (!copie) return;
    const fin = setTimeout(() => setCopie(false), 3000);
    return () => clearTimeout(fin);
  }, [copie]);
  const reparer = async () => {
    setEnvoi(true);
    setErreur(null);
    const r = await api.plantageRepare(p.id);
    setEnvoi(false);
    if (r.ok) onRepare();
    else setErreur(r.erreur);
  };
  return (
    <div className="admin-section" data-testid="admin-plantage">
      <div className="stats-bloque">
        <Image jeu={p.jeu} />
        <span>
          <strong>{P.moments[p.moment]}</strong>
          <span className="admin-date">{combien(p)}</span>
          <span className="admin-date">{remplir(P.depuis, { date: dateCourte(p.premierLe) })}</span>
        </span>
      </div>
      <h3 className="admin-sous-titre">{P.appareils}</h3>
      <ul className="admin-liste plantage-appareils">
        {p.sur.map((s) => (
          <li key={nomAppareil(s)}>
            {nomAppareil(s)}
            <strong>{s.fois}</strong>
          </li>
        ))}
      </ul>
      <h3 className="admin-sous-titre">{P.reparer}</h3>
      <pre className="plantage-technique">{technique(p)}</pre>
      <p className="champ-aide" role="status">
        {copie ? A.copie : P.rienSurLui}
      </p>
      <button
        type="button"
        className="bouton dialogue-bouton principal"
        onClick={() => void copier(pourClaude(p)).then(setCopie)}
      >
        {P.copier}
      </button>
      {!p.repare && (
        <button
          type="button"
          className="bouton dialogue-bouton secondaire"
          disabled={envoi}
          aria-busy={envoi}
          onClick={() => void reparer()}
        >
          {P.repare}
        </button>
      )}
      <p className="compte-erreur" role="alert">
        {erreur ? texteErreur(erreur) : ''}
      </p>
    </div>
  );
}
