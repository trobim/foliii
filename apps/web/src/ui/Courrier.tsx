import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  COMPTE,
  EMOJIS_AMIS,
  TEXTES_AMIS,
  TEXTES_COURRIER,
  type EmojiAmiId,
} from '@foliii/content';
import type {
  Ami,
  CadeauRecu,
  Classement,
  CodeErreur,
  LigneClassement,
  ListeAmis,
  Nouvelles,
} from '@foliii/protocol';
import type { Api, Reponse } from './api';
import { cleAvatar, podium, trierClassement } from './amis';
import { texteErreur } from './Compte';
import { AvatarCochon, Enveloppe, Trophee } from './DessinsCourrier';
import { Dialogue } from './Dialogues';
import { IconeFermer, IconePlus, IconeRetour } from './Icones';
import { IconeAmi, Illustration, ICONES_MARCHE, ICONES_NEIGE } from './Illustrations';
import { remplir } from './textes';

const TA = TEXTES_AMIS;
const TE = TEXTES_COURRIER.ecran;
const TF = TEXTES_COURRIER.fiche;
const TCl = TEXTES_COURRIER.classement;

/**
 * Les trois vues du Courrier (rendus COUR-A) : les lettres (accueil), la fiche d'un ami (son id),
 * le classement.
 */
export type VueCourrier = { vue: 'lettres' } | { vue: 'ami'; id: string } | { vue: 'classement' };

export const VUE_LETTRES: VueCourrier = { vue: 'lettres' };

/** La flèche retour : la fiche d'un ami et le classement reviennent aux lettres. */
export function vueRetour(v: VueCourrier): VueCourrier | null {
  return v.vue === 'lettres' ? null : VUE_LETTRES;
}

/** Un ami tel que l'écran s'en sert (visiter, offrir) : son id et son pseudo. */
export interface AmiChoisi {
  id: string;
  pseudo: string;
}

/** Message en haut de l'écran (succès ou erreur d'un geste fait dans le courrier). */
interface Message {
  texte: string;
  erreur: boolean;
}

/** Texte d'une erreur des copains (« reseau » a son texte à lui : le facteur repassera). */
export function texteErreurAmis(e: CodeErreur): string {
  return e === 'reseau' ? TA.erreurs.reseau : texteErreur(e);
}

/* ---------- Rangée des 6 dessins ---------- */

interface RangeeProps {
  /** Nom accessible du groupe (« Envoyer un dessin à Lulu »). */
  nom: string;
  onEnvoyer: (emoji: EmojiAmiId) => void;
  desactive?: boolean;
}

/** Les 6 dessins à envoyer d'un toucher (pas de chat libre). */
export function RangeeEmojis({ nom, onEnvoyer, desactive }: RangeeProps) {
  return (
    <div className="emojis-rangee" role="group" aria-label={nom}>
      <div className="emojis-grille">
        {EMOJIS_AMIS.map((e) => (
          <button
            key={e}
            type="button"
            className="bouton emoji-ami"
            aria-label={TA.emojis[e]}
            disabled={desactive}
            onClick={() => onEnvoyer(e)}
          >
            <IconeAmi id={e} />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- Sans compte ---------- */

/** Toucher le courrier sans compte : une petite carte et « Compte ». */
export function CarteSansCompte({
  onCompte,
  onFermer,
}: {
  onCompte: () => void;
  onFermer: () => void;
}) {
  return (
    <Dialogue
      titre={TA.boiteAuxLettres.nom}
      onAnnuler={onFermer}
      fermer={TA.boutons.fermer}
      classe="carte-compte carte-sans-compte"
    >
      <IconeAmi id="lettre" classe="dialogue-illustration" />
      <p className="dialogue-texte">{TA.boiteAuxLettres.sansCompte}</p>
      <div className="dialogue-boutons">
        <button
          type="button"
          className="bouton dialogue-bouton principal"
          data-focus-depart=""
          onClick={onCompte}
        >
          {TA.boutons.compte}
        </button>
      </div>
    </Dialogue>
  );
}

/* ---------- L'écran Courrier ---------- */

export type ApiCourrier = Pick<
  Api,
  | 'listeAmis'
  | 'demanderAmi'
  | 'accepterAmi'
  | 'refuserAmi'
  | 'retirerAmi'
  | 'envoyerEmoji'
  | 'emojisLus'
  | 'viderEmojis'
  | 'classement'
>;

interface Props {
  api: ApiCourrier;
  nouvelles: Nouvelles | null;
  /** Mon id de joueur (mon avatar sur le podium). */
  moi: string | null;
  vue: VueCourrier;
  onVue: (v: VueCourrier) => void;
  onFermer: () => void;
  onVisiter: (ami: AmiChoisi) => void;
  onOffrir: (ami: AmiChoisi) => void;
  /** Ouvre un cadeau (le serveur écrit la ferme) ; rend l'erreur, ou null si tout va bien. */
  onOuvrir: (cadeau: CadeauRecu) => Promise<CodeErreur | null>;
  /** Relit la boîte aux lettres (après une demande acceptée, par exemple). */
  onRelever: () => void;
  /** Liste et classement déjà connus (tests du rendu : sinon, lus à l'ouverture). */
  listeDepart?: ListeAmis;
  classementDepart?: Classement;
}

const AUCUN_EMOJI: Nouvelles['emojis'] = [];
const LISTE_VIDE: ListeAmis = { amis: [], demandesRecues: [], demandesEnvoyees: [] };

/**
 * L'écran « Courrier » en plein écran (bouton Courrier du coin bas gauche, ou boîte aux lettres
 * de la ferme), fermé par la croix ou Échap ; mode concentration (l'écran l'ajoute à
 * `menuOuvert`). Trois vues : les lettres (ronds des amis, lettres reçues, « Classement »), la
 * fiche d'un ami (Visiter, Offrir, Dessin) et le classement en podium. Les messages d'un geste
 * s'affichent en haut, sous le titre.
 */
export function Courrier({
  api,
  nouvelles,
  moi,
  vue,
  onVue,
  onFermer,
  onVisiter,
  onOffrir,
  onOuvrir,
  onRelever,
  listeDepart,
  classementDepart,
}: Props) {
  const idTitre = useId();
  const titre = useRef<HTMLHeadingElement>(null);
  const [liste, setListe] = useState<ListeAmis | null>(listeDepart ?? null);
  const [classement, setClassement] = useState<Classement | null>(classementDepart ?? null);
  const [message, setMessage] = useState<Message | null>(null);
  const [occupe, setOccupe] = useState(false);
  /**
   * Dessins reçus des derniers jours (AMIS.dessinsGardesHeures), vus ou non : la boîte les
   * garde. Ceux pas encore vus sont bordés et marqués lus dès que les lettres les montrent
   * (la bordure part à la relève suivante : fermeture du courrier, ou au plus 60 s).
   */
  const emojis = nouvelles?.emojis ?? AUCUN_EMOJI;
  const emojisMarques = useRef(new Set<string | number>());

  const dire = (texte: string, erreur = false) => setMessage({ texte, erreur });
  const direErreur = (e: CodeErreur) => dire(texteErreurAmis(e), true);

  const chargerListe = async () => {
    const r = await api.listeAmis();
    if (r.ok) setListe(r.donnees);
    else {
      setListe((l) => l ?? LISTE_VIDE);
      direErreur(r.erreur);
    }
  };

  useEffect(() => {
    void (async () => {
      const r = await api.listeAmis();
      if (r.ok) setListe(r.donnees);
      else {
        setListe(LISTE_VIDE);
        setMessage({ texte: texteErreurAmis(r.erreur), erreur: true });
      }
    })();
  }, [api]);

  useEffect(() => {
    if (vue.vue !== 'classement') return;
    void (async () => {
      const r = await api.classement();
      if (r.ok) setClassement(r.donnees);
      else {
        setClassement({ lignes: [] });
        setMessage({ texte: texteErreurAmis(r.erreur), erreur: true });
      }
    })();
  }, [api, vue.vue]);

  // Les lettres montrées : les dessins sont lus (ils ne relèvent plus le drapeau).
  useEffect(() => {
    if (vue.vue !== 'lettres') return;
    const nonLus = emojis
      .filter((e) => !e.lu && !emojisMarques.current.has(e.id))
      .map((e) => e.id)
      .slice(0, 100);
    if (nonLus.length === 0) return;
    for (const id of nonLus) emojisMarques.current.add(id);
    void api.emojisLus(nonLus);
  }, [api, vue.vue, emojis]);

  // Chaque vue commence par son titre (lecteur d'écran, clavier).
  const cleVue = vue.vue === 'ami' ? `ami-${vue.id}` : vue.vue;
  useEffect(() => {
    titre.current?.focus();
  }, [cleVue]);

  /** Un geste : une requête à la fois, message en haut. */
  const geste = async (
    requete: () => Promise<Reponse<unknown>>,
    reussi: string,
    apres?: () => void,
  ) => {
    if (occupe) return false;
    setOccupe(true);
    const r = await requete();
    setOccupe(false);
    if (!r.ok) {
      direErreur(r.erreur);
      return false;
    }
    dire(reussi);
    apres?.();
    return true;
  };

  const aller = (v: VueCourrier) => {
    setMessage(null);
    onVue(v);
  };

  const ami = vue.vue === 'ami' ? (liste?.amis.find((a) => a.id === vue.id) ?? null) : null;
  // Un ami qui n'est plus dans la liste (retiré ailleurs) : retour aux lettres.
  const amiDisparu = vue.vue === 'ami' && liste !== null && ami === null;
  useEffect(() => {
    if (amiDisparu) onVue(VUE_LETTRES);
  }, [amiDisparu, onVue]);

  let corps: ReactNode;
  let entete: ReactNode;
  if (vue.vue === 'ami') {
    entete = ami?.pseudo ?? TE.titre;
    corps = ami ? (
      <FicheAmi
        ami={ami}
        emojis={emojis}
        occupe={occupe}
        onVisiter={() => onVisiter(ami)}
        onOffrir={() => {
          if (nouvelles?.cadeauDuJourFait) dire(TA.offrir.dejaFait, true);
          else onOffrir(ami);
        }}
        cadeauDuJourFait={nouvelles?.cadeauDuJourFait ?? false}
        onEmoji={(e) =>
          geste(
            () => api.envoyerEmoji(ami.id, e),
            remplir(TA.amis.emojiEnvoye, { pseudo: ami.pseudo }),
          )
        }
        onRetirer={() =>
          geste(
            () => api.retirerAmi(ami.id),
            remplir(TA.amis.retire, { pseudo: ami.pseudo }),
            () => {
              void chargerListe();
              onVue(VUE_LETTRES);
            },
          )
        }
      />
    ) : (
      <p className="copains-vide">{TA.carte.chargement}</p>
    );
  } else if (vue.vue === 'classement') {
    entete = (
      <>
        <Trophee classe="courrier-titre-trophee" />
        {TCl.titre}
      </>
    );
    corps = <VueClassement classement={classement} amis={liste?.amis ?? []} moi={moi} />;
  } else {
    entete = TE.titre;
    corps = (
      <VueLettres
        liste={liste}
        cadeaux={nouvelles?.cadeaux ?? []}
        emojis={emojis}
        occupe={occupe}
        onAmi={(a) => aller({ vue: 'ami', id: a.id })}
        onAjouter={(pseudo) =>
          geste(
            () => api.demanderAmi(pseudo),
            remplir(TA.amis.demandeEnvoyee, { pseudo }),
            () => void chargerListe(),
          )
        }
        onVider={() => void geste(() => api.viderEmojis(), TA.boite.videe, onRelever)}
        onRepondre={(d, oui) =>
          void geste(
            () => (oui ? api.accepterAmi(d.id) : api.refuserAmi(d.id)),
            oui ? remplir(TA.boite.demandeAcceptee, { pseudo: d.pseudo }) : TA.boite.demandeRefusee,
            () => {
              void chargerListe();
              onRelever();
            },
          )
        }
        onOuvrir={async (c) => {
          if (occupe) return;
          setOccupe(true);
          const e = await onOuvrir(c);
          setOccupe(false);
          if (e) direErreur(e);
        }}
      />
    );
  }

  const retour = vueRetour(vue);
  return (
    <div
      className="ecran-courrier"
      role="dialog"
      aria-modal="true"
      aria-label={TE.titre}
      data-evite-menu=""
      data-vue={vue.vue}
    >
      <div className="courrier-entete">
        {retour && (
          <button
            type="button"
            className="bouton rond courrier-retour"
            aria-label={TE.retour}
            onClick={() => aller(retour)}
          >
            <IconeRetour />
          </button>
        )}
        <h2 ref={titre} id={idTitre} className="courrier-titre" tabIndex={-1}>
          {entete}
        </h2>
        <button
          type="button"
          className="bouton rond fermer courrier-fermer"
          aria-label={TA.boutons.fermer}
          onClick={onFermer}
        >
          <IconeFermer />
        </button>
      </div>
      <p
        className={
          message ? `copains-message visible${message.erreur ? ' erreur' : ''}` : 'copains-message'
        }
        role="status"
      >
        {message?.texte}
      </p>
      <div className="courrier-defile" data-testid={`courrier-${vue.vue}`}>
        <div className="courrier-contenu">{corps}</div>
      </div>
      {vue.vue === 'lettres' && (
        <div className="courrier-pied">
          <button
            type="button"
            className="bouton courrier-classement"
            onClick={() => aller({ vue: 'classement' })}
          >
            <Trophee classe="courrier-classement-trophee" />
            {TE.classement}
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- Vue « lettres » ---------- */

interface VueLettresProps {
  liste: ListeAmis | null;
  cadeaux: readonly CadeauRecu[];
  emojis: Nouvelles['emojis'];
  occupe: boolean;
  onAmi: (ami: Ami) => void;
  onAjouter: (pseudo: string) => Promise<boolean>;
  onRepondre: (d: { id: string; pseudo: string }, oui: boolean) => void;
  onOuvrir: (c: CadeauRecu) => Promise<void>;
  /** « Vider » : les dessins déjà vus partent. */
  onVider: () => void;
}

/** Ces amis ont envoyé quelque chose de pas encore lu (cadeau à ouvrir, dessin pas vu). */
export function amisAvecDuNeuf(
  cadeaux: readonly CadeauRecu[],
  emojis: Nouvelles['emojis'],
): Set<string> {
  return new Set([
    ...cadeaux.map((c) => c.dePseudo),
    ...emojis.filter((e) => !e.lu).map((e) => e.dePseudo),
  ]);
}

function VueLettres({
  liste,
  cadeaux,
  emojis,
  occupe,
  onAmi,
  onAjouter,
  onRepondre,
  onOuvrir,
  onVider,
}: VueLettresProps) {
  const [ajout, setAjout] = useState(false);
  const idAjout = useId();
  const duNeuf = amisAvecDuNeuf(cadeaux, emojis);
  const demandes = liste?.demandesRecues ?? [];
  const aucuneLettre = demandes.length === 0 && cadeaux.length === 0 && emojis.length === 0;
  const dejaVus = emojis.some((e) => e.lu);
  // Les dessins pas encore vus d'abord, puis les plus récents.
  const dessins = [...emojis].sort(
    (a, b) => Number(a.lu) - Number(b.lu) || b.creeLe.localeCompare(a.creeLe),
  );
  return (
    <>
      <ul className="courrier-amis" aria-label={TE.amis}>
        {(liste?.amis ?? []).map((a) => {
          const neuf = duNeuf.has(a.pseudo);
          return (
            <li key={a.id}>
              <button
                type="button"
                className="bouton rond-ami"
                aria-label={neuf ? remplir(TE.amiNouveau, { pseudo: a.pseudo }) : a.pseudo}
                onClick={() => onAmi(a)}
              >
                <span className="rond-ami-tete">
                  <AvatarCochon cle={a.id} />
                  {neuf && <span className="rond-ami-point" data-testid="point-neuf" />}
                </span>
                <span className="rond-ami-pseudo">{a.pseudo}</span>
              </button>
            </li>
          );
        })}
        {(liste?.demandesEnvoyees ?? []).map((d) => (
          <li
            key={`attente-${d.id}`}
            className="rond-ami en-attente"
            aria-label={remplir(TA.amis.enAttente, { pseudo: d.pseudo })}
          >
            <span className="rond-ami-tete" aria-hidden="true">
              <AvatarCochon cle={d.id} />
              <Illustration emoji={ICONES_NEIGE.attendre} classe="rond-ami-sablier" />
            </span>
            <span className="rond-ami-pseudo" aria-hidden="true">
              {d.pseudo}
            </span>
          </li>
        ))}
        <li>
          <button
            type="button"
            className="bouton rond-ami rond-ajouter"
            aria-expanded={ajout}
            aria-controls={idAjout}
            onClick={() => setAjout((o) => !o)}
          >
            <span className="rond-ami-tete rond-plus">
              <IconePlus />
            </span>
            <span className="rond-ami-pseudo rond-ajouter-nom">{TE.ajouter}</span>
          </button>
        </li>
      </ul>
      <div id={idAjout} hidden={!ajout}>
        {ajout && (
          <AjoutAmi nbAmis={liste?.amis.length ?? 0} occupe={occupe} onAjouter={onAjouter} />
        )}
      </div>
      {liste && liste.amis.length === 0 && !ajout && (
        <p className="copains-vide">{TA.amis.aucun}</p>
      )}

      {aucuneLettre ? (
        <p className="courrier-vide">{liste ? TE.vide : TA.carte.chargement}</p>
      ) : (
        <ul className="lettres" aria-label={TE.lettres}>
          {demandes.map((d) => (
            <li key={`d-${d.id}`} className="lettre lettre-demande">
              <Enveloppe genre="demande" classe="lettre-enveloppe" />
              <div className="lettre-corps">
                <p className="lettre-texte">{remplir(TA.boite.demande, { pseudo: d.pseudo })}</p>
                <div className="lettre-boutons">
                  <button
                    type="button"
                    className="bouton ami-bouton principal"
                    disabled={occupe}
                    onClick={() => onRepondre(d, true)}
                  >
                    {TA.boutons.oui}
                  </button>
                  <button
                    type="button"
                    className="bouton ami-bouton"
                    disabled={occupe}
                    onClick={() => onRepondre(d, false)}
                  >
                    {TA.boutons.non}
                  </button>
                </div>
              </div>
            </li>
          ))}
          {cadeaux.map((c) => (
            <li key={`c-${c.id}`} className="lettre lettre-cadeau">
              <Enveloppe genre="cadeau" classe="lettre-enveloppe" />
              <div className="lettre-corps">
                <p className="lettre-texte">
                  <IconeAmi id="cadeau" classe="lettre-icone" />
                  <span>
                    {c.cadeau.type === 'cochon'
                      ? remplir(TA.boite.cadeau, { pseudo: c.dePseudo, nom: c.cadeau.cochon.nom })
                      : remplir(TA.boite.cadeauChampignon, { pseudo: c.dePseudo })}
                  </span>
                </p>
                <div className="lettre-boutons">
                  <button
                    type="button"
                    className="bouton ami-bouton principal"
                    disabled={occupe}
                    onClick={() => void onOuvrir(c)}
                  >
                    {TA.boutons.ouvrir}
                  </button>
                </div>
              </div>
            </li>
          ))}
          {dessins.map((e) => (
            <li
              key={`e-${e.id}`}
              className={e.lu ? 'lettre lettre-dessin' : 'lettre lettre-dessin lettre-nouvelle'}
              aria-label={remplir(TA.boite.emojiAccessible, {
                pseudo: e.dePseudo,
                nom: TA.emojis[e.emoji],
              })}
            >
              <span className="lettre-carte-dessin" aria-hidden="true">
                <IconeAmi id={e.emoji} classe="lettre-dessin-grand" />
              </span>
              <p className="lettre-texte" aria-hidden="true">
                {remplir(TE.dessin, { pseudo: e.dePseudo })}
              </p>
            </li>
          ))}
        </ul>
      )}
      {dejaVus && (
        <button
          type="button"
          className="bouton lien-discret boite-vider"
          disabled={occupe}
          onClick={onVider}
        >
          {TA.boutons.vider}
        </button>
      )}
    </>
  );
}

function AjoutAmi({
  nbAmis,
  occupe,
  onAjouter,
}: {
  nbAmis: number;
  occupe: boolean;
  onAjouter: (pseudo: string) => Promise<boolean>;
}) {
  const id = useId();
  const [pseudo, setPseudo] = useState('');
  const envoyer = (e: FormEvent) => {
    e.preventDefault();
    const p = pseudo.trim();
    if (!p || occupe) return;
    void onAjouter(p).then((ok) => {
      if (ok) setPseudo('');
    });
  };
  return (
    <form className="copains-ajout" onSubmit={envoyer} noValidate>
      <label className="champ-label" htmlFor={id}>
        {TA.amis.champ}
        <span className="copains-compteur">{remplir(TA.amis.compteur, { n: nbAmis })}</span>
      </label>
      <div className="copains-ajout-ligne">
        <input
          id={id}
          name="pseudo-copain"
          className="champ-saisie"
          value={pseudo}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={COMPTE.pseudo.max}
          enterKeyHint="send"
          // Le rond « + » vient d'être touché : on écrit tout de suite.
          autoFocus
          onChange={(e) => setPseudo(e.target.value)}
        />
        <button
          type="submit"
          className="bouton dialogue-bouton principal copains-ajouter"
          disabled={occupe || pseudo.trim() === ''}
        >
          {TA.boutons.ajouter}
        </button>
      </div>
    </form>
  );
}

/* ---------- Fiche d'un ami ---------- */

interface FicheAmiProps {
  ami: Ami;
  emojis: Nouvelles['emojis'];
  occupe: boolean;
  cadeauDuJourFait: boolean;
  onVisiter: () => void;
  onOffrir: () => void;
  onEmoji: (e: EmojiAmiId) => Promise<boolean>;
  onRetirer: () => Promise<boolean>;
}

function FicheAmi({
  ami,
  emojis,
  occupe,
  cadeauDuJourFait,
  onVisiter,
  onOffrir,
  onEmoji,
  onRetirer,
}: FicheAmiProps) {
  const [dessin, setDessin] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  const idRangee = useId();
  const dernier = emojis
    .filter((e) => e.dePseudo === ami.pseudo)
    .reduce<Nouvelles['emojis'][number] | null>(
      (d, e) => (d === null || e.creeLe > d.creeLe ? e : d),
      null,
    );
  return (
    <div className="fiche-ami">
      <ul className="fiche-puces">
        <li className="fiche-puce">
          <Illustration emoji={ICONES_MARCHE.etoile} classe="fiche-puce-icone" />
          {remplir(TF.niveau, { n: ami.niveau })}
        </li>
        <li className="fiche-puce">
          <Illustration emoji="📒" classe="fiche-puce-icone" />
          {remplir(TF.pages, { n: ami.carnet })}
        </li>
      </ul>
      <AvatarCochon cle={ami.id} classe="fiche-avatar" />
      <div className="fiche-actions">
        <button type="button" className="bouton fiche-action" onClick={onVisiter}>
          <Illustration emoji={ICONES_MARCHE.cabane} classe="fiche-action-icone" />
          {TF.visiter}
        </button>
        <button
          type="button"
          className={cadeauDuJourFait ? 'bouton fiche-action fait' : 'bouton fiche-action'}
          onClick={onOffrir}
        >
          <IconeAmi id="cadeau" classe="fiche-action-icone" />
          {TF.offrir}
        </button>
        <button
          type="button"
          className="bouton fiche-action"
          aria-expanded={dessin}
          aria-controls={idRangee}
          onClick={() => setDessin((o) => !o)}
        >
          <Illustration emoji="✏️" classe="fiche-action-icone" />
          {TF.dessin}
        </button>
      </div>
      <div id={idRangee} hidden={!dessin} className="fiche-rangee">
        {dessin && (
          <RangeeEmojis
            nom={remplir(TA.amis.emojis, { pseudo: ami.pseudo })}
            desactive={occupe}
            onEnvoyer={(e) =>
              void onEmoji(e).then((ok) => {
                if (ok) setDessin(false);
              })
            }
          />
        )}
      </div>
      {dernier && (
        <div className="fiche-dernier">
          <p className="fiche-dernier-titre">{remplir(TF.dernierDessin, { pseudo: ami.pseudo })}</p>
          <IconeAmi id={dernier.emoji} classe="fiche-dernier-dessin" />
          <span className="masque">{TA.emojis[dernier.emoji]}</span>
        </div>
      )}
      {confirmer ? (
        <div className="ami-confirmer">
          <p className="ami-question">{remplir(TA.amis.retirerQuestion, { pseudo: ami.pseudo })}</p>
          <div className="dialogue-boutons">
            <button
              type="button"
              className="bouton dialogue-bouton secondaire"
              disabled={occupe}
              onClick={() => void onRetirer()}
            >
              {TA.boutons.oui}
            </button>
            <button
              type="button"
              className="bouton dialogue-bouton principal"
              onClick={() => setConfirmer(false)}
            >
              {TA.boutons.non}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="bouton lien-discret fiche-retirer"
          onClick={() => setConfirmer(true)}
        >
          {TF.retirer}
        </button>
      )}
    </div>
  );
}

/* ---------- Classement ---------- */

function valeur(l: LigneClassement, tri: 'niveau' | 'carnet'): string {
  return tri === 'niveau'
    ? remplir(TA.classement.niveau, { n: l.niveau })
    : remplir(TA.classement.pages, { n: l.carnet });
}

function VueClassement({
  classement,
  amis,
  moi,
}: {
  classement: Classement | null;
  amis: readonly Ami[];
  moi: string | null;
}) {
  const [tri, setTri] = useState<'niveau' | 'carnet'>('niveau');
  if (!classement) return <p className="copains-vide">{TA.carte.chargement}</p>;
  const { marches, suite } = podium(trierClassement(classement.lignes, tri));
  const toi = (l: LigneClassement) =>
    l.moi ? <span className="top-moi">{TA.classement.moi}</span> : null;
  return (
    <>
      <div className="top-tris" role="group" aria-label={TCl.titre}>
        {(['niveau', 'carnet'] as const).map((t) => (
          <button
            key={t}
            type="button"
            className="bouton compte-onglet top-tri"
            aria-pressed={tri === t}
            onClick={() => setTri(t)}
          >
            {TA.tris[t]}
          </button>
        ))}
      </div>
      {classement.lignes.length <= 1 && <p className="copains-vide">{TA.classement.seul}</p>}
      <ol className="podium" aria-label={TCl.titre} data-places={marches.length}>
        {marches.map(({ ligne, rang }) => (
          <li
            key={`${ligne.pseudo}-${rang}`}
            className={ligne.moi ? 'podium-place moi' : 'podium-place'}
            data-rang={rang}
          >
            <AvatarCochon cle={cleAvatar(ligne, amis, moi)} classe="podium-avatar" />
            <span className="podium-pseudo top-pseudo">
              {ligne.pseudo}
              {toi(ligne)}
            </span>
            <span className="podium-valeur">{valeur(ligne, tri)}</span>
            <span className="podium-marche" aria-hidden="true">
              {rang}
            </span>
          </li>
        ))}
      </ol>
      {suite.length > 0 && (
        <ol className="top-liste" start={4}>
          {suite.map(({ ligne, rang }) => (
            <li
              key={`${ligne.pseudo}-${rang}`}
              className={ligne.moi ? 'top-ligne moi' : 'top-ligne'}
            >
              <span className="top-rang">{rang}</span>
              <AvatarCochon cle={cleAvatar(ligne, amis, moi)} classe="top-avatar" />
              <span className="top-pseudo">
                {ligne.pseudo}
                {toi(ligne)}
              </span>
              <span className="top-valeur fort">{valeur(ligne, tri)}</span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
