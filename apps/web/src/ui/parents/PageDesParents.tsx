import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { JEUX, PARENTS, TEXTES_PARENTS } from '@foliii/content';
import { langue, LOCALES } from '@foliii/langues';
import type { Limites, PageParents } from '@foliii/protocol';
import { Choix } from '../AdminCadeaux';
import { AvatarJoueur } from '../AvatarJoueur';
import { Dialogue } from '../Dialogues';
import { IconeCommune } from '../Icones';
import logo from '../images/logo.webp';
import { Decor } from '../portail/Prairie';
import { ChoixLangue } from '../portail/Profil';
import type { Stockage } from '../sauvegarde';
import { remplir } from '../textes';
import { ClavierCode } from './ClavierCode';
import { changerCode, donnerPlus, lirePage, reglerLimites, type Reponse } from './appel';
import { garderEnfants } from './lien';
import { duree, jourDe, semaine } from './semaine';

const T = TEXTES_PARENTS;
/** La page ouverte se met à jour toute seule : un enfant attend peut-être sa réponse. */
const RELIRE_MS = 15_000;

interface Props {
  jetons: readonly string[];
  depart: string | null;
  /** Premier passage par ce lien : on dit d'abord à quoi sert la page. */
  nouveau: boolean;
  /** Ouverte avec le code sur l'appareil de l'enfant : rien n'est gardé, et on revient aux jeux. */
  ici: boolean;
  stockage: Stockage;
}

/** La page des parents (rendus choisis par Fabio, 27 décembre 2026) : voir, et mettre des limites. */
export function PageDesParents({ jetons: auDepart, depart, nouveau, ici, stockage }: Props) {
  const [jetons, setJetons] = useState(auDepart);
  const [choisi, setChoisi] = useState(depart);
  const [pages, setPages] = useState<Readonly<Record<string, PageParents>>>({});
  const [bienvenue, setBienvenue] = useState(nouveau);
  const [souci, setSouci] = useState('');
  const [code, setCode] = useState<'' | 'ouvert' | 'garde'>('');
  const [envoi, setEnvoi] = useState(false);
  /** Une réponse partie avant le dernier réglage ne l'efface pas. */
  const reglage = useRef(0);

  const recevoir = useCallback((jeton: string, r: Reponse) => {
    if (r === 'panne') return;
    if (r !== 'coupe') {
      setPages((p) => ({ ...p, [jeton]: r }));
      return;
    }
    setJetons((l) => l.filter((j) => j !== jeton));
  }, []);

  useEffect(() => {
    let actif = true;
    const relire = async () => {
      if (document.hidden) return;
      const avant = reglage.current;
      const reponses = await Promise.all(jetons.map(async (j) => [j, await lirePage(j)] as const));
      if (!actif || avant !== reglage.current) return;
      for (const [j, r] of reponses) recevoir(j, r);
      setSouci(reponses.some(([, r]) => r === 'panne') ? T.panne : '');
    };
    void relire();
    const minuteur = setInterval(() => void relire(), RELIRE_MS);
    const visible = () => void relire();
    document.addEventListener('visibilitychange', visible);
    return () => {
      actif = false;
      clearInterval(minuteur);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [jetons, recevoir]);

  const jeton = choisi !== null && jetons.includes(choisi) ? choisi : (jetons[0] ?? null);
  const page = jeton === null ? undefined : pages[jeton];
  useEffect(() => {
    if (!ici) garderEnfants(jetons, jeton, stockage);
  }, [ici, jetons, jeton, stockage]);
  /** Un appareil où l'enfant joue ne doit pas garder ce lien. */
  const retirer = (parti: string) => {
    const restent = jetons.filter((j) => j !== parti);
    setJetons(restent);
    if (restent.length) return;
    garderEnfants(restent, null, stockage);
    location.replace('/');
  };

  const changer = async (jetonRegle: string, attendu: PageParents, fait: Promise<Reponse>) => {
    const avant = pages[jetonRegle]!;
    const moi = ++reglage.current;
    // Le choix se voit tout de suite ; il revient en arrière s'il n'est pas arrivé.
    setPages((p) => ({ ...p, [jetonRegle]: attendu }));
    setEnvoi(true);
    const r = await fait;
    if (moi !== reglage.current) return;
    setEnvoi(false);
    recevoir(jetonRegle, r === 'panne' ? avant : r);
    setSouci(r === 'panne' ? T.pasEnregistre : '');
  };

  return (
    <main className="portail parents" data-testid="page-parents">
      <Decor />
      <header className="portail-haut">
        <h1 className="portail-titre">
          <img className="portail-logo" src={logo} alt="Foliii" />
        </h1>
        <span className="parents-nom">{T.parents}</span>
        {ici && (
          <button
            type="button"
            className="bouton rond"
            aria-label={T.retourJeux}
            onClick={() => location.replace('/')}
          >
            <IconeCommune nom="fermer" />
          </button>
        )}
      </header>
      <div className="portail-defile">
        <div className="parents-page" aria-busy={envoi}>
          {jetons.length > 1 && (
            <div className="parents-enfants" role="group" aria-label={T.parents}>
              {jetons.map((j) => {
                const p = pages[j];
                return (
                  p && (
                    <button
                      key={j}
                      type="button"
                      className="bouton"
                      aria-pressed={j === jeton}
                      onClick={() => {
                        setChoisi(j);
                        setCode('');
                      }}
                    >
                      <AvatarJoueur avatar={p.avatar} />
                      {p.pseudo}
                      {p.regles.demande && j !== jeton && <i className="parents-point" />}
                    </button>
                  )
                );
              })}
            </div>
          )}
          <p className="parents-souci" role="status">
            {souci}
          </p>
          {jeton === null && (
            <Carte titre={T.coupe}>
              <p className="parents-aide">{T.coupeAide}</p>
            </Carte>
          )}
          {jeton !== null && page && (
            <Enfant
              page={page}
              seul={jetons.length === 1}
              envoi={envoi}
              onLimites={(limites) =>
                void changer(
                  jeton,
                  { ...page, regles: { ...page.regles, ...limites } },
                  reglerLimites(jeton, limites),
                )
              }
              onPlus={(n) =>
                void changer(
                  jeton,
                  { ...page, regles: { ...page.regles, demande: false } },
                  donnerPlus(jeton, n),
                )
              }
            />
          )}
          <div className="parents-colonne">
            {/* Sur l'appareil de l'enfant, la langue se choisit dans son menu : elle recharge la page. */}
            {!ici && <ChoixLangue inactif={false} />}
            {jeton !== null && page && (
              <Carte titre={T.code}>
                <p className="parents-aide">{remplir(T.codeOuvre, { pseudo: page.pseudo })}</p>
                <button
                  type="button"
                  className="bouton dialogue-bouton secondaire"
                  onClick={() => setCode('ouvert')}
                >
                  {page.regles.code ? T.codeChanger : T.codeAucun}
                </button>
                <p className="parents-aide" role="status">
                  {code === 'garde' ? T.codeGarde : ''}
                </p>
              </Carte>
            )}
            {!ici && jeton !== null && page && (
              <Carte titre={remplir(T.appareil, { pseudo: page.pseudo })}>
                <p className="parents-aide">{remplir(T.appareilAide, { pseudo: page.pseudo })}</p>
                <button
                  type="button"
                  className="bouton dialogue-bouton secondaire"
                  onClick={() => retirer(jeton)}
                >
                  {T.retirer}
                </button>
              </Carte>
            )}
          </div>
        </div>
      </div>
      {code === 'ouvert' && jeton !== null && page && (
        <ClavierCode
          consigne={T.codeChoisir}
          aide={remplir(T.codeOuvre, { pseudo: page.pseudo })}
          onRetour={() => setCode('')}
          onFermer={() => setCode('')}
          onCode={async (choisi) => {
            const r = await changerCode(jeton, choisi);
            if (r === 'panne') return T.pasEnregistre;
            recevoir(jeton, r);
            setCode('garde');
            return null;
          }}
        />
      )}
      {bienvenue && page && (
        <Dialogue
          titre={remplir(T.page, { pseudo: page.pseudo })}
          onAnnuler={() => setBienvenue(false)}
        >
          <AvatarJoueur avatar={page.avatar} classe="parents-avatar" />
          <p className="dialogue-texte">{remplir(T.voir, { pseudo: page.pseudo })}</p>
          <p className="parents-aide">{T.rien}</p>
          <div className="dialogue-boutons">
            <button
              type="button"
              className="bouton dialogue-bouton principal"
              onClick={() => setBienvenue(false)}
            >
              {T.ouvrir}
            </button>
          </div>
        </Dialogue>
      )}
    </main>
  );
}

function Carte({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="parents-carte">
      <h2>{titre}</h2>
      {children}
    </section>
  );
}

function Enfant({
  page,
  seul,
  envoi,
  onLimites,
  onPlus,
}: {
  page: PageParents;
  seul: boolean;
  envoi: boolean;
  onLimites: (l: Limites) => void;
  onPlus: (minutes: number) => void;
}) {
  const { pseudo, regles, amis } = page;
  const { jours, total, jeux } = semaine(page.temps);
  const { semaine: ecole, weekend, calme, plus, demande } = regles;
  const limites: Limites = { semaine: ecole, weekend, calme };
  const plein = Math.max(30, ...jours.map((j) => j.minutes));
  const enPlus = plus?.jour === jourDe(new Date()) ? plus.minutes : 0;
  const bouton = (n: number, mot: string, classe: string) => (
    <button
      key={n}
      type="button"
      className={`bouton dialogue-bouton ${classe}`}
      disabled={envoi}
      onClick={() => onPlus(n)}
    >
      {mot}
    </button>
  );
  const temps = (nom: string, choix: readonly number[], quoi: 'semaine' | 'weekend') => (
    <>
      <p className="parents-sous-titre">{nom}</p>
      <Choix
        nom={nom}
        // « Sans limite » vaut 0 ici : un bouton n'a pas de valeur nulle.
        valeur={limites[quoi] ?? 0}
        options={[
          { v: 0, texte: T.sansLimite },
          ...choix.map((v) => ({ v: v as number, texte: duree(v) })),
        ]}
        onChoisir={(v) => onLimites({ ...limites, [quoi]: v || null })}
      />
    </>
  );
  return (
    <>
      {demande && (
        <section className="parents-carte parents-demande" data-testid="parents-demande">
          <h2>{remplir(T.demande, { pseudo, n: PARENTS.plus[0] })}</h2>
          <div className="parents-deux">
            {bouton(PARENTS.plus[0], T.oui, 'principal')}
            {bouton(0, T.non, 'secondaire')}
          </div>
        </section>
      )}
      <section className="parents-carte">
        {seul && (
          <p className="parents-enfant">
            <AvatarJoueur avatar={page.avatar} />
            {pseudo}
          </p>
        )}
        <h2 className="parents-sous-titre">{T.semaine}</h2>
        <p className="parents-total">{duree(total)}</p>
        <ol className="parents-jours">
          {jours.map((j, i) => (
            <li key={j.jour}>
              <span className="parents-duree">{j.minutes ? duree(j.minutes) : '–'}</span>
              <span
                className={i === jours.length - 1 ? 'parents-barre aujourdhui' : 'parents-barre'}
                style={{ height: `${(j.minutes / plein) * 100}px` }}
              />
              <span className="parents-jour">{j.nom}</span>
            </li>
          ))}
        </ol>
      </section>
      <Carte titre={T.jeux}>
        {jeux.length === 0 && <p className="parents-aide">{T.pasJoue}</p>}
        <ul className="parents-jeux">
          {jeux.map(({ jeu, minutes }) => (
            <li key={jeu}>
              <img src={`/icones/jeu-${jeu}-192.png`} alt="" />
              <span>{JEUX.find((j) => j.id === jeu)?.nom ?? jeu}</span>
              <b>{duree(minutes)}</b>
            </li>
          ))}
        </ul>
      </Carte>
      <Carte titre={T.temps}>
        {temps(T.ecole, PARENTS.semaine, 'semaine')}
        {temps(T.weekend, PARENTS.weekend, 'weekend')}
        <p className="parents-aide">{T.finNiveau}</p>
      </Carte>
      <div className="parents-colonne">
        <Carte titre={T.calme}>
          <div className="parents-calme">
            <span>
              {T.pasDeJeux}
              <span className="parents-heures">
                <Heure
                  nom={T.pasDeJeux}
                  choix={PARENTS.calmeDebuts}
                  valeur={calme?.debut ?? PARENTS.calme.debut}
                  actif={calme !== null}
                  onChoisir={(debut) =>
                    calme && onLimites({ ...limites, calme: { ...calme, debut } })
                  }
                />
                {T.a}
                <Heure
                  nom={T.a}
                  choix={PARENTS.calmeFins}
                  valeur={calme?.fin ?? PARENTS.calme.fin}
                  actif={calme !== null}
                  onChoisir={(fin) => calme && onLimites({ ...limites, calme: { ...calme, fin } })}
                />
              </span>
            </span>
            <button
              type="button"
              role="switch"
              className="curseur-interrupteur"
              aria-label={T.calme}
              aria-checked={calme !== null}
              onClick={() => onLimites({ ...limites, calme: calme ? null : { ...PARENTS.calme } })}
            >
              <span className="interrupteur-piste" aria-hidden="true">
                <span className="interrupteur-bouton" />
              </span>
            </button>
          </div>
        </Carte>
        {(ecole !== null || weekend !== null || calme !== null) && (
          <Carte titre={T.justeAujourdhui}>
            <div className="parents-deux">
              {PARENTS.plus.map((n) => bouton(n, remplir(T.plus, { n }), 'secondaire'))}
            </div>
            <p className="parents-aide" role="status">
              {enPlus > 0 ? remplir(T.donne, { n: enPlus }) : ''}
            </p>
          </Carte>
        )}
      </div>
      <Carte titre={T.amis}>
        {amis.length === 0 && <p className="parents-aide">{T.pasDAmis}</p>}
        <ul className="parents-amis">
          {amis.map((a) => (
            <li key={a.pseudo}>
              <AvatarJoueur avatar={a.avatar} />
              {a.pseudo}
            </li>
          ))}
        </ul>
        <p className="parents-aide">{T.amisAide}</p>
      </Carte>
    </>
  );
}

function Heure({
  nom,
  choix,
  valeur,
  actif,
  onChoisir,
}: {
  nom: string;
  choix: readonly number[];
  valeur: number;
  actif: boolean;
  onChoisir: (h: number) => void;
}) {
  const heure = (h: number) =>
    new Date(2026, 0, 1, h).toLocaleTimeString(LOCALES[langue()], {
      hour: 'numeric',
      minute: '2-digit',
    });
  return (
    <select
      aria-label={nom}
      value={valeur}
      disabled={!actif}
      onChange={(e) => onChoisir(Number(e.target.value))}
    >
      {choix.map((h) => (
        <option key={h} value={h}>
          {heure(h)}
        </option>
      ))}
    </select>
  );
}
