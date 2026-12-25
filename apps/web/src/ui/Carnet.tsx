import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  CARTES_POSTALES,
  MANTEAUX,
  NOURRITURES,
  ORIGINES,
  TEXTES,
  TYPES,
  type MondeId,
  type TypeCochon,
  type TypeId,
} from '@foliii/content';
import {
  cartesEnRoute,
  cartesRecues,
  completionCarnet,
  remplirTexte,
  type Ferme,
  type PageCarnet,
} from '@foliii/game-core';
import {
  cadenasPage,
  groupesVerrouilles,
  pageObtenable,
  secretsRanges,
  indicePageCachee,
  precisionPage,
  pagesEnOrdre,
  rareteDe,
} from './carnet';
import { EnTete } from './Fenetre';
import { IconeCadenas, IconeRetour } from './Icones';
import { Illustration } from './Illustrations';
import { remplir, TI } from './textes';

const TEXTES_CARNET = TEXTES.carnet;

type Onglet = 'pages' | 'recettes' | 'cartes';

const ONGLETS: readonly Onglet[] = ['pages', 'recettes', 'cartes'];
const NOM_ONGLET: Record<Onglet, string> = {
  pages: TI.pages,
  recettes: TI.recettes,
  cartes: TI.cartes,
};

/** Couleur de remplacement des pages cachées (silhouette). */
const GRIS_CACHE = '#cfc3b2';

/**
 * Petit portrait d'un type : un cochon d'Inde rond dans les teintes de sa robe, ou une
 * silhouette grise avec « ? » tant que la page est cachée. Décoratif (le nom est à côté).
 */
export function Vignette({ type, obtenu }: { type: TypeCochon; obtenu: boolean }) {
  const [fond = GRIS_CACHE, tache = fond, troisieme = tache] = obtenu ? type.visuel.teintes : [];
  return (
    <svg className="vignette" viewBox="0 0 64 52" aria-hidden="true" focusable="false">
      <ellipse cx="32" cy="46" rx="22" ry="4" fill="rgba(74,59,44,0.14)" />
      <ellipse cx="32" cy="30" rx="24" ry="17" fill={fond} stroke="#6b4a2f" strokeWidth="1.8" />
      {obtenu && (
        <>
          <path d="M40 15a16 15 0 0 1 15 14 16 12 0 0 1-12 12q-6-12-3-26z" fill={tache} />
          <circle cx="22" cy="40" r="4" fill={troisieme} opacity="0.8" />
          {type.mondes && <ManteauVignette mondes={type.mondes} />}
        </>
      )}
      <ellipse
        cx="16"
        cy="16"
        rx="5"
        ry="4"
        fill={obtenu ? '#f2b0a0' : '#bdb1a0'}
        stroke="#6b4a2f"
        strokeWidth="1.5"
      />
      <circle cx="16" cy="28" r="2.6" fill={obtenu ? '#2e211b' : '#9d917f'} />
      <circle cx="9.5" cy="33" r="2" fill={obtenu ? '#e88a8a' : '#b3a794'} />
      {!obtenu && (
        <text x="38" y="37" textAnchor="middle" fontSize="20" fontWeight="900" fill="#7a6450">
          ?
        </text>
      )}
    </svg>
  );
}

/** Le dos couvert, et sa moitié arrière (deuxième monde d'un mélange). */
const DOS =
  'M22 14.5Q32 11.5 42 15.5 53 20 55.4 28 51 33 47 28.5 43 34 38 28 33 32 30 25 24 26 22 14.5z';
const DOS_ARRIERE = 'M37 13.4Q40 14 42 15.5 53 20 55.4 28 51 33 47 28.5 43 34 38 28z';

/** Le petit dessin d'un manteau, autour de (x, y) : flocons, veines de lave, fleur, étoile. */
const DETAILS: Record<MondeId, (x: number, y: number, c: string) => ReactNode> = {
  neige: (x, y, c) => (
    <>
      <circle cx={x - 3} cy={y - 1} r="1.8" fill={c} />
      <circle cx={x + 3} cy={y + 2} r="2.2" fill={c} />
    </>
  ),
  volcan: (x, y, c) => (
    <path
      d={`M${x - 7} ${y - 1}l4-2 3 4 4-3 3 3`}
      fill="none"
      stroke={c}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  jungle: (x, y, c) => (
    <>
      {[0, 1, 2, 3, 4].map((k) => {
        const a = (k * 2 * Math.PI) / 5;
        return (
          <circle key={k} cx={x + 2.3 * Math.sin(a)} cy={y - 2.3 * Math.cos(a)} r="1.7" fill={c} />
        );
      })}
      <circle cx={x} cy={y} r="1.3" fill="#ffd35c" />
    </>
  ),
  espace: (x, y, c) => (
    <path
      d={`M${x} ${y - 4.5}l1.3 2.9 3.2.3-2.4 2.1.7 3.1-2.8-1.6-2.8 1.6.7-3.1-2.4-2.1 3.2-.3z`}
      fill={c}
    />
  ),
};

/** Le manteau d'un hybride sur sa vignette : celui de son monde, ou un pour chaque monde. */
function ManteauVignette({ mondes }: { mondes: readonly MondeId[] }) {
  const [a, b] = mondes;
  if (!a) return null;
  return (
    <>
      <path d={DOS} fill={MANTEAUX[a].milieu} />
      {DETAILS[a](b ? 30 : 37, 20, MANTEAUX[a].detail)}
      {b && (
        <>
          <path d={DOS_ARRIERE} fill={MANTEAUX[b].milieu} />
          {DETAILS[b](45, 23, MANTEAUX[b].detail)}
        </>
      )}
    </>
  );
}

interface Props {
  ferme: Ferme;
  /** Heure du dernier tic (minutes qui restent avant les cartes postales en route). */
  maintenant: number;
  /** Pages débloquées depuis la dernière visite du carnet (pastille « Nouveau ! »). */
  nouvelles: ReadonlySet<TypeId>;
  onFermer: () => void;
}

/**
 * Le carnet (écran plein, carte crème) : la complétion en haut, puis les pages (une par type)
 * ou les recettes. Toucher une page ouvre son détail.
 */
export function Carnet({ ferme, maintenant, nouvelles, onFermer }: Props) {
  const [onglet, setOnglet] = useState<Onglet>('pages');
  const [detail, setDetail] = useState<TypeId | null>(null);
  const pages = pagesEnOrdre(ferme);
  const obtenues = pages.filter((p) => p.obtenu);
  // Cachées : celles qui peuvent naître à la ferme ; les autres attendent leur monde (cadenas).
  const cachees = pages.filter((p) => !p.obtenu && pageObtenable(p, ferme));
  const verrouilles = groupesVerrouilles(pages, ferme);
  const completion = completionCarnet(ferme);
  const page = pages.find((p) => p.type.id === detail) ?? null;
  const carte = useRef<HTMLDivElement>(null);

  useEffect(() => {
    carte.current?.focus();
  }, []);

  // Retour au détail → grille : le focus revient sur la page touchée.
  const dernierePage = useRef<TypeId | null>(null);
  useEffect(() => {
    if (detail !== null || dernierePage.current === null) return;
    carte.current?.querySelector<HTMLElement>(`[data-page="${dernierePage.current}"]`)?.focus();
  }, [detail]);

  return (
    <div className="voile voile-carnet">
      <div
        ref={carte}
        className="carnet"
        role="dialog"
        aria-modal="true"
        aria-label={TI.carnet}
        tabIndex={-1}
      >
        <EnTete
          titre={TI.carnet}
          icone={<Illustration emoji={TI.emojis.carnet} classe="fenetre-icone" />}
          nomFermer={TI.fermerCarnet}
          onFermer={onFermer}
        />
        <div className="carnet-tete">
          <div
            className="carnet-completion"
            role="meter"
            aria-label={remplir(TI.completion, { n: completion })}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={completion}
          >
            <span className="carnet-completion-texte" aria-hidden="true">
              {remplir(TI.completion, { n: completion })}
            </span>
            <span className="jauge-barre" aria-hidden="true">
              <span
                className={`jauge-rempli jauge-carnet${completion === 0 ? ' vide' : ''}`}
                style={{ width: `${completion}%` }}
              />
            </span>
          </div>
        </div>

        {page ? (
          <DetailPage
            page={page}
            obtenable={pageObtenable(page, ferme)}
            onRetour={() => {
              dernierePage.current = page.type.id;
              setDetail(null);
            }}
          />
        ) : (
          <>
            <div className="carnet-onglets" role="tablist" aria-label={TI.carnet}>
              {ONGLETS.map((o) => (
                <button
                  key={o}
                  type="button"
                  role="tab"
                  id={`onglet-${o}`}
                  aria-selected={onglet === o}
                  aria-controls={`panneau-${o}`}
                  className="bouton carnet-onglet"
                  onClick={() => setOnglet(o)}
                >
                  {NOM_ONGLET[o]}
                </button>
              ))}
            </div>
            <div
              // Un autre onglet repart du haut (pas du défilement de l'onglet d'avant).
              key={onglet}
              id={`panneau-${onglet}`}
              role="tabpanel"
              aria-labelledby={`onglet-${onglet}`}
              className="carnet-panneau"
            >
              {onglet === 'pages' ? (
                <>
                  <ul className="carnet-grille">
                    {obtenues.map((p) => (
                      <li key={p.type.id}>
                        <button
                          type="button"
                          data-page={p.type.id}
                          className={`bouton page${p.obtenu ? '' : ' cachee'}${p.type.pageDoree ? ' doree' : ''}`}
                          style={{ '--rarete': rareteDe(p.type).couleur } as CSSProperties}
                          onClick={() => setDetail(p.type.id)}
                        >
                          {nouvelles.has(p.type.id) && (
                            <span className="page-nouveau">{TI.nouveau}</span>
                          )}
                          <Vignette type={p.type} obtenu={p.obtenu} />
                          <span className="page-nom">{p.obtenu ? p.type.nom : TI.inconnu}</span>
                          <span className="masque">{precisionPage(p)}</span>
                          {p.obtenu && (
                            <span className="page-compte">
                              {remplir(TI.compte, { n: p.compte })}
                            </span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                  {cachees.length > 0 && (
                    <>
                      <h3 className="carnet-sous-titre">
                        {remplir(TI.aDecouvrir, { n: cachees.length })}
                      </h3>
                      <ul className="carnet-grille petite">
                        {cachees.map((p) => (
                          <li key={p.type.id}>
                            <button
                              type="button"
                              data-page={p.type.id}
                              className={`bouton page${p.obtenu ? '' : ' cachee'}${p.type.pageDoree ? ' doree' : ''}`}
                              style={{ '--rarete': rareteDe(p.type).couleur } as CSSProperties}
                              onClick={() => setDetail(p.type.id)}
                            >
                              {nouvelles.has(p.type.id) && (
                                <span className="page-nouveau">{TI.nouveau}</span>
                              )}
                              <Vignette type={p.type} obtenu={p.obtenu} />
                              <span className="page-nom">{p.obtenu ? p.type.nom : TI.inconnu}</span>
                              <span className="masque">{precisionPage(p)}</span>
                              {p.obtenu && (
                                <span className="page-compte">
                                  {remplir(TI.compte, { n: p.compte })}
                                </span>
                              )}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  {verrouilles.map(({ origine, pages: ps }) => (
                    <div key={origine} className="carnet-monde">
                      <p className="carnet-monde-titre">
                        <IconeCadenas classe="cadenas" />
                        {cadenasPage(origine)}
                      </p>
                      <ul className="carnet-grille petite">
                        {ps.map((p) => (
                          <li key={p.type.id}>
                            <button
                              type="button"
                              data-page={p.type.id}
                              className="bouton page cachee verrouillee"
                              style={{ '--rarete': rareteDe(p.type).couleur } as CSSProperties}
                              onClick={() => setDetail(p.type.id)}
                            >
                              <Vignette type={p.type} obtenu={false} />
                              <IconeCadenas classe="cadenas-page" />
                              <span className="page-nom">{TI.inconnu}</span>
                              <span className="masque">{`, ${TI.cadenas}, ${cadenasPage(origine)}`}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </>
              ) : onglet === 'recettes' ? (
                <Recettes ferme={ferme} />
              ) : (
                <Cartes ferme={ferme} maintenant={maintenant} />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function DetailPage({
  page,
  obtenable,
  onRetour,
}: {
  page: PageCarnet;
  /** La page peut s'obtenir maintenant (`pageObtenable`) ; sinon, son cadenas. */
  obtenable: boolean;
  onRetour: () => void;
}) {
  const t = page.type;
  const rarete = rareteDe(t);
  const origine = ORIGINES[t.origine];
  const nourriture = NOURRITURES.find((n) => n.id === t.nourriturePreferee);
  const retour = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    retour.current?.focus();
  }, []);
  return (
    <section
      className={`carnet-detail${page.type.pageDoree ? ' doree' : ''}`}
      style={{ '--rarete': rarete.couleur } as CSSProperties}
      aria-label={page.obtenu ? t.nom : TI.inconnu}
    >
      <button ref={retour} type="button" className="bouton carnet-retour" onClick={onRetour}>
        <IconeRetour />
        {TI.retourPages}
      </button>
      <div className="detail-portrait">
        <Vignette type={t} obtenu={page.obtenu} />
      </div>
      <h3 className="detail-nom">{page.obtenu ? t.nom : TI.inconnu}</h3>
      <p className="detail-rarete">
        <span className="pastille-rarete" aria-hidden="true" />
        {t.pageDoree ? `${rarete.libelle} · ${TI.pageHeros}` : rarete.libelle}
      </p>
      {!page.obtenu && !obtenable && (
        <p className="detail-bientot">
          <IconeCadenas classe="cadenas" />
          {cadenasPage(t.origine)}
        </p>
      )}
      {(page.obtenu || obtenable) && (
        <p className="detail-texte">{page.obtenu ? t.particularite : indicePageCachee(t)}</p>
      )}
      <dl className="detail-fiche">
        <div>
          <dt>{TI.monde}</dt>
          <dd>{origine.nom}</dd>
        </div>
        <div>
          <dt>{TI.nourriturePreferee}</dt>
          <dd>
            {page.obtenu && nourriture ? (
              <>
                <Illustration emoji={nourriture.emoji} classe="detail-emoji" />
                {nourriture.nom}
              </>
            ) : (
              TI.inconnu
            )}
          </dd>
        </div>
      </dl>
      {page.obtenu && <p className="detail-compte">{remplir(TI.obtenus, { n: page.compte })}</p>}
    </section>
  );
}

function Recettes({ ferme }: { ferme: Ferme }) {
  const nomType = (id: TypeId) => TYPES.find((t) => t.id === id);
  return (
    <ul className="carnet-recettes">
      {secretsRanges(ferme).map(({ recette, cle, decouverte, parentsConnus, combien }) => {
        const [a, b] = recette.parents.map(nomType);
        const c = nomType(recette.resultat);
        if (!a || !b || !c) return null;
        const [aConnu = false, bConnu = false] = parentsConnus;
        const nomA = aConnu ? a.nom : TI.inconnu;
        const nomB = bConnu ? b.nom : TI.inconnu;
        const fois = combien > 1 ? ` ×${combien}` : '';
        const texte = decouverte
          ? remplir(TI.recetteComplete, { a: a.nom, b: b.nom, c: c.nom })
          : `${remplir(TI.recette, { a: nomA, b: nomB })} = ${TI.inconnu}${fois}`;
        return (
          <li key={cle} className={decouverte ? 'recette' : 'recette cachee'} aria-label={texte}>
            <span className="recette-parents" aria-hidden="true">
              <span className="recette-type">
                <Vignette type={a} obtenu={aConnu} />
                {nomA}
              </span>
              <span className="recette-signe">+</span>
              <span className="recette-type">
                <Vignette type={b} obtenu={bConnu} />
                {nomB}
              </span>
              <span className="recette-signe">=</span>
              <span className="recette-type resultat">
                <Vignette type={c} obtenu={decouverte} />
                {decouverte ? c.nom : `${TI.inconnu}${fois}`}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * J2+ : les cartes postales du Pérou. En haut, celles qui sont en route ; puis la collection,
 * une case par carte (« ? » tant qu'elle n'est pas arrivée).
 */
function Cartes({ ferme, maintenant }: { ferme: Ferme; maintenant: number }) {
  const recues = cartesRecues(ferme);
  const enRoute = cartesEnRoute(ferme, maintenant);
  return (
    <div className="carnet-cartes">
      <p className="cartes-compte">
        {remplir(TI.cartesRecues, { n: recues.length, total: CARTES_POSTALES.length })}
      </p>
      {enRoute.map(({ voyage, minutes }) => (
        <p key={`${voyage.cochonId}-${voyage.parti}`} className="carte-en-route">
          {remplir(TEXTES_CARNET.carteEnRoute, { nom: voyage.nom, n: minutes })}
        </p>
      ))}
      {recues.length === 0 && enRoute.length === 0 && (
        <p className="cartes-vide">{TEXTES_CARNET.aucuneCarte}</p>
      )}
      <ul className="cartes-grille">
        {CARTES_POSTALES.map((carte) => {
          const recue = recues.find((r) => r.carte.id === carte.id);
          if (!recue) {
            return (
              <li key={carte.id} className="carte-postale cachee" aria-label={TI.inconnu}>
                <span className="carte-emoji" aria-hidden="true">
                  ?
                </span>
              </li>
            );
          }
          return (
            <li
              key={carte.id}
              className="carte-postale"
              style={{ '--carte': carte.couleur } as CSSProperties}
              aria-label={remplir(TI.carteDe, { lieu: carte.lieu, nom: recue.voyage.nom })}
            >
              <Illustration emoji={carte.emoji} classe="carte-emoji" />
              <span className="carte-lieu">{carte.lieu}</span>
              <span className="carte-texte">{remplirTexte(carte.texte, recue.voyage.nom)}</span>
              {recue.fois > 1 && (
                <span className="carte-fois">{remplir(TI.compte, { n: recue.fois })}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
