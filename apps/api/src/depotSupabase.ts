import { createClient } from '@supabase/supabase-js';
import { echecsPourBloquer, PARENTS, PLANTAGES, STATISTIQUES } from '@foliii/content';
import {
  DIFFICULTES_METAL,
  EMPLACEMENTS_METAL,
  AccesJeuSchema,
  AvatarSchema,
  HumeurSchema,
  JeuANiveauxSchema,
  PlantageVuSchema,
  StatistiquesSchema,
  avatarParDefaut,
  type JeuGarde,
  type Lettre,
  type PageParents,
} from '@foliii/protocol';
import type {
  AmitieLigne,
  DefiLigne,
  DuelCannonLigne,
  AttenteLigne,
  AvisLigne,
  ClassementLigne,
  Depot,
  InvitationLigne,
  JoueurLigne,
  JoueurVuLigne,
  MessageLigne,
  ParentsLigne,
  RecordsVus,
  ResultatDemande,
  ResultatNumero,
  Tentative,
} from './depot.ts';

/** Nombre maximal de lignes rendues par les listes de l'administration. */
const LISTE_MAX = 200;
/** Joueurs lus à la fois dans les records de Popcorn Metal (moins de 50 niveaux chacun). */
const LOT_METAL = 20;
/** Cadeaux et émojis rendus au plus par la boîte aux lettres (les plus anciens cadeaux, les
 * émojis les plus récents). */
const BOITE_MAX = 50;

/** Les tables où une sauvegarde laisse sa date (`maj_le`) : une par jeu, puis celle des nouveaux. */
const SAUVEGARDES = [
  'fermes',
  'metal_parties',
  'pop_joueurs',
  'guard_joueurs',
  'tricycle_joueurs',
  'machine_joueurs',
  'steam_joueurs',
  'cannon_joueurs',
  'jeux_joueurs',
] as const;

/** Sa table, la première du genre, n'a pas la colonne `gagnes` : on lit la progression. */
const SANS_GAGNES = 'guard';
/** Arrivés avant la table commune, ils gardent la leur. Un nouveau jeu n'a rien à ajouter ici. */
const TABLE_A_PART: readonly string[] = ['guard', 'tricycle', 'steam', 'cannon'];

/** Clé de la paire d'amis (joueur_a < joueur_b, comme la contrainte de la table). */
const paire = (x: string, y: string) => (x < y ? { a: x, b: y } : { a: y, b: x });

const COLONNES_DUEL =
  'joueur_a, joueur_b, victoires_a, victoires_b, numero, version, tour, a_voir, dernier, change_le, present_a, present_b, revision';
function duelDe(l: Record<string, unknown>): DuelCannonLigne {
  const instant = (x: unknown) => (x ? Date.parse(x as string) : 0);
  return {
    a: l.joueur_a as string,
    b: l.joueur_b as string,
    victoiresA: Number(l.victoires_a),
    victoiresB: Number(l.victoires_b),
    numero: Number(l.numero),
    version: Number(l.version),
    donnees: l.donnees ?? null,
    tour: l.tour as string | null,
    aVoir: l.a_voir as string | null,
    dernier: l.dernier as string,
    changeLe: instant(l.change_le),
    presentA: instant(l.present_a),
    presentB: instant(l.present_b),
    revision: Number(l.revision),
  };
}

function parentsLus(l: Record<string, unknown>): ParentsLigne {
  const nombre = (x: unknown) => (x === null ? null : Number(x));
  const debut = nombre(l.calme_debut);
  const fin = nombre(l.calme_fin);
  return {
    joueurId: l.joueur_id as string,
    jeton: l.jeton as string,
    limites: {
      semaine: nombre(l.semaine),
      weekend: nombre(l.weekend),
      calme: debut === null || fin === null ? null : { debut, fin },
    },
    plus:
      l.plus_jour && l.plus_jusqua
        ? {
            jour: l.plus_jour as string,
            minutes: Number(l.plus_minutes),
            jusqua: Date.parse(l.plus_jusqua as string),
          }
        : null,
    demandeLe: l.demande_le ? Date.parse(l.demande_le as string) : null,
    aCode: !!l.code,
  };
}

const COLONNES_DEFI =
  'jeu, joueur_a, joueur_b, victoires_a, victoires_b, numero, version, donnees, tour, a_voir, change_le, revision';
const defiDe = (l: Record<string, unknown>): DefiLigne => ({
  jeu: l.jeu as string,
  a: l.joueur_a as string,
  b: l.joueur_b as string,
  victoiresA: Number(l.victoires_a),
  victoiresB: Number(l.victoires_b),
  numero: Number(l.numero),
  version: Number(l.version),
  donnees: l.donnees,
  trace: l.trace ?? null,
  tour: l.tour as string | null,
  aVoir: l.a_voir as string | null,
  changeLe: Date.parse(l.change_le as string),
  revision: Number(l.revision),
});

/** Instant renvoyé par la base → ISO 8601 en UTC (`…Z`). */
const iso = (x: string) => new Date(x).toISOString();
const isoOuNull = (x: string | null) => (x ? iso(x) : null);

/** Une ligne jointe : PostgREST la rend seule ou dans un tableau, selon la clé étrangère. */
const jointe = <T>(x: unknown): T | null =>
  ((Array.isArray(x) ? x[0] : x) as T | undefined) ?? null;

/** Une erreur de la base, sans les données de la ligne (rien de personnel dans les journaux). */
function echec(quoi: string, error: { code?: string; message?: string }): never {
  throw new Error(`base : ${quoi} (${error.code ?? 'inconnu'})`);
}

/**
 * Dépôt réel : supabase-js avec la clé secrète (rôle service_role, la RLS ne s'applique pas).
 * Lu seulement côté serveur.
 */
export function creerDepotSupabase(url: string, cleSecrete: string): Depot {
  const db = createClient(url, cleSecrete, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  /** Les sauvegardes d'un jeu à niveaux, dans sa table ou dans la table commune. */
  const lignesDe = (jeu: JeuGarde, colonnes: string) =>
    TABLE_A_PART.includes(jeu)
      ? db.from(`${jeu}_joueurs`).select(colonnes)
      : db.from('jeux_joueurs').select(colonnes).eq('jeu', jeu);

  // L'adresse IP n'est jamais gardée en clair : HMAC-SHA-256 avec la clé secrète du serveur
  // (une empreinte simple d'une IPv4 se retrouverait en essayant les 4 milliards d'adresses).
  const cleHmac = crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(`foliii-ip:${cleSecrete}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  async function empreinteIp(ip: string): Promise<string> {
    const sig = await crypto.subtle.sign('HMAC', await cleHmac, new TextEncoder().encode(ip));
    return [...new Uint8Array(sig)].map((o) => o.toString(16).padStart(2, '0')).join('');
  }

  async function joueursDe(ids: string[]): Promise<Map<string, JoueurLigne>> {
    if (ids.length === 0) return new Map();
    const { data, error } = await db.from('joueurs').select('*').in('id', ids);
    if (error) echec('joueurs', error);
    return new Map((data ?? []).map((j) => [j.id as string, joueur(j)]));
  }
  async function pseudosDe(ids: string[]): Promise<Map<string, string>> {
    return new Map([...(await joueursDe(ids))].map(([id, j]) => [id, j.pseudo]));
  }

  const joueur = (j: Record<string, unknown>): JoueurLigne => {
    const id = j.id as string;
    return {
      id,
      pseudo: j.pseudo as string,
      avatar: AvatarSchema.safeParse(j.avatar).data ?? avatarParDefaut(id),
      admin: j.admin === true,
    };
  };

  return {
    async joueurParId(id) {
      const { data, error } = await db
        .from('joueurs')
        // Toutes les colonnes : une nouvelle peut manquer le temps d'une mise en ligne.
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) echec('joueur', error);
      if (!data) return null;
      const depuis = data.sessions_depuis as string | null;
      return {
        ...joueur(data),
        sessionsDepuis: depuis ? Date.parse(depuis) : null,
        pause: data.pause === true,
      };
    },

    async joueurParCle(pseudoCle) {
      const { data, error } = await db
        .from('joueurs')
        .select('*')
        .eq('pseudo_cle', pseudoCle)
        .maybeSingle();
      if (error) echec('joueur', error);
      return data ? joueur(data) : null;
    },

    async utiliserInvitation(codeHash) {
      const { data, error } = await db.rpc('utiliser_invitation', { p_code_hash: codeHash });
      if (error) echec('invitation', error);
      const ligne = (data as { id: number; admin: boolean }[] | null)?.[0];
      return ligne ? { id: Number(ligne.id), admin: ligne.admin } : null;
    },

    async libererInvitation(id) {
      const { error } = await db.rpc('liberer_invitation', { p_id: id });
      if (error) echec('libérer invitation', error);
    },

    async creerJoueur(n) {
      const { data, error } = await db.rpc('creer_joueur', {
        p_id: n.id,
        p_pseudo: n.pseudo,
        p_pseudo_cle: n.pseudoCle,
        p_invitation: n.invitationId,
        p_donnees: n.ferme,
        p_version: n.version,
      });
      if (error?.code === '23505') return 'pseudoPris';
      if (error) echec('créer joueur', error);
      return { admin: data === true };
    },

    async choisirAvatar(joueurId, avatar) {
      const { error } = await db.from('joueurs').update({ avatar }).eq('id', joueurId);
      if (error) echec('avatar', error);
    },

    async changerPseudo(joueurId, pseudo, pseudoCle, jour, max) {
      const { data, error } = await db.rpc('changer_pseudo', {
        p_joueur: joueurId,
        p_pseudo: pseudo,
        p_pseudo_cle: pseudoCle,
        p_jour: jour,
        p_max: max,
      });
      if (error) echec('changer pseudo', error);
      const permis = ['ok', 'pseudoPris', 'tropDePseudos', 'joueurInconnu'] as const;
      const r = permis.find((x) => x === data);
      if (!r) throw new Error('base : changer pseudo (réponse inattendue)');
      return r;
    },

    async lireFerme(joueurId) {
      const { data, error } = await db
        .from('fermes')
        .select('donnees, revision')
        .eq('joueur_id', joueurId)
        .maybeSingle();
      if (error) echec('lire ferme', error);
      return data ? { donnees: data.donnees as unknown, revision: Number(data.revision) } : null;
    },

    async enregistrerFerme(joueurId, donnees, version, revisionAttendue) {
      const { data, error } = await db.rpc('enregistrer_ferme', {
        p_joueur: joueurId,
        p_donnees: donnees,
        p_version: version,
        p_revision_attendue: revisionAttendue,
      });
      if (error) echec('enregistrer ferme', error);
      return data === null || data === undefined ? null : Number(data);
    },

    async lirePartiesMetal(joueurId) {
      const { data, error } = await db
        .from('metal_parties')
        .select('emplacement, revision, maj_le, donnees')
        .eq('joueur_id', joueurId)
        .order('emplacement');
      if (error) echec('lire parties metal', error);
      return (data ?? []).map((l) => ({
        emplacement: Number(l.emplacement),
        revision: Number(l.revision),
        majLe: iso(l.maj_le as string),
        donnees: l.donnees as unknown,
      }));
    },

    async enregistrerPartieMetal(joueurId, emplacement, donnees, revisionAttendue) {
      const { data, error } = await db.rpc('enregistrer_partie_metal', {
        p_joueur: joueurId,
        p_emplacement: emplacement,
        p_donnees: donnees,
        p_revision_attendue: revisionAttendue,
      });
      if (error) echec('enregistrer partie metal', error);
      return data === null || data === undefined ? null : Number(data);
    },

    async effacerPartieMetal(joueurId, emplacement, revision) {
      const { data, error } = await db
        .from('metal_parties')
        .delete()
        .eq('joueur_id', joueurId)
        .eq('emplacement', emplacement)
        .eq('revision', revision)
        .select('emplacement');
      if (error) echec('effacer partie metal', error);
      return (data ?? []).length > 0;
    },

    async recordsMetalDe(ids) {
      // Une ligne par niveau fini : par petits lots, pour rester sous les 1000 lignes d'une réponse.
      const lots = Array.from({ length: Math.ceil(ids.length / LOT_METAL) }, (_, i) =>
        ids.slice(i * LOT_METAL, (i + 1) * LOT_METAL),
      );
      const lectures = await Promise.all(
        lots.map((lot) =>
          db
            .from('metal_records')
            .select('joueur_id, niveau, score, heros, difficulte')
            .in('joueur_id', lot),
        ),
      );
      const lignes = lectures.flatMap(({ data, error }) => {
        if (error) echec('records metal', error);
        return data ?? [];
      });
      return lignes.map((l) => ({
        joueurId: l.joueur_id as string,
        niveau: l.niveau as string,
        score: Number(l.score),
        heros: l.heros as string,
        // Rangée de 1 à 3 (migration 20261225210000_metal_difficulte.sql).
        difficulte: DIFFICULTES_METAL[Number(l.difficulte) - 1] ?? 'moyen',
      }));
    },

    async lireCadeauJour(joueurId) {
      const { data, error } = await db
        .from('cadeaux_jour')
        .select('numero, jour')
        .eq('joueur_id', joueurId)
        .maybeSingle();
      if (error) echec('lire cadeau du jour', error);
      return data ? { numero: Number(data.numero), jour: data.jour as string } : null;
    },

    async ouvrirCadeauJour(joueurId, jour) {
      const { data, error } = await db.rpc('ouvrir_cadeau_jour', {
        p_joueur: joueurId,
        p_jour: jour,
      });
      if (error) echec('ouvrir cadeau du jour', error);
      return Number(data);
    },

    async lirePop(joueurId, jour) {
      const [joueur, jours] = await Promise.all([
        db
          .from('pop_joueurs')
          .select('progression, revision, points_bonus, gouters, fleurs')
          .eq('joueur_id', joueurId)
          .maybeSingle(),
        db
          .from('pop_jours')
          .select('lot, bouquet, puzzle')
          .eq('joueur_id', joueurId)
          .eq('jour', jour)
          .maybeSingle(),
      ]);
      if (joueur.error) echec('lire pop', joueur.error);
      if (jours.error) echec('lire jour pop', jours.error);
      return {
        progression: (joueur.data?.progression ?? null) as unknown,
        revision: Number(joueur.data?.revision ?? 0),
        bonus: Number(joueur.data?.points_bonus ?? 0),
        gouters: Number(joueur.data?.gouters ?? 0),
        fleurs: Number(joueur.data?.fleurs ?? 0),
        lot: (jours.data?.lot ?? null) as string | null,
        bouquet: jours.data?.bouquet === true,
        puzzle: Number(jours.data?.puzzle ?? 0),
      };
    },

    async enregistrerProgressionPop(joueurId, progression, points, revisionAttendue, jour) {
      const { data, error } = await db.rpc('enregistrer_progression_pop', {
        p_joueur: joueurId,
        p_progression: progression,
        p_points: points,
        p_revision_attendue: revisionAttendue,
        p_jour: jour,
      });
      if (error) echec('enregistrer progression pop', error);
      return data === true;
    },

    async ouvrirLotoPop(joueurId, jour, lot, bouquet) {
      const { data, error } = await db.rpc('ouvrir_loto_pop', {
        p_joueur: joueurId,
        p_jour: jour,
        p_lot: lot.id,
        p_points: lot.points,
        p_gouters: lot.gouters,
        p_palier: bouquet.palier,
        p_bouquet_points: bouquet.points,
        p_bouquet_gouters: bouquet.gouters,
      });
      if (error) echec('ouvrir loto pop', error);
      return data === true;
    },

    async noterPuzzlePop(joueurId, jour, score) {
      const { error } = await db.rpc('noter_puzzle_pop', {
        p_joueur: joueurId,
        p_jour: jour,
        p_score: score,
      });
      if (error) echec('noter puzzle pop', error);
    },

    async mangerGouterPop(joueurId) {
      const { data, error } = await db.rpc('manger_gouter_pop', { p_joueur: joueurId });
      if (error) echec('manger gouter pop', error);
      return data === true;
    },

    async classementPop(ids, lundi, jour) {
      const { data, error } = await db.rpc('classement_pop', {
        p_ids: ids,
        p_lundi: lundi,
        p_jour: jour,
      });
      if (error) echec('classement pop', error);
      return ((data ?? []) as Record<string, unknown>[]).map((l) => ({
        joueurId: l.joueur_id as string,
        semaine: Number(l.semaine),
        toujours: Number(l.toujours),
        puzzle: Number(l.puzzle),
      }));
    },

    async niveauxPopDe(ids) {
      const { data, error } = await db
        .from('pop_joueurs')
        .select('joueur_id, niveau:progression->niveau')
        .in('joueur_id', ids);
      if (error) echec('niveaux pop', error);
      return new Map(
        (data ?? []).map((l): [string, number] => [l.joueur_id as string, Number(l.niveau)]),
      );
    },

    async lireJeu(jeu, joueurId) {
      const { data, error } = await lignesDe(jeu, 'progression, revision')
        .eq('joueur_id', joueurId)
        .maybeSingle<{ progression: unknown; revision: number }>();
      if (error) echec(`lire ${jeu}`, error);
      return {
        progression: data?.progression ?? null,
        revision: Number(data?.revision ?? 0),
      };
    },

    async enregistrerJeu(jeu, joueurId, { progression, gagnes, points }, revisionAttendue, lundi) {
      const aPart = TABLE_A_PART.includes(jeu);
      const { data, error } = await db.rpc(`enregistrer_progression_${aPart ? jeu : 'jeu'}`, {
        ...(aPart ? {} : { p_jeu: jeu }),
        p_joueur: joueurId,
        p_progression: progression,
        ...(jeu === SANS_GAGNES ? {} : { p_gagnes: gagnes }),
        p_points: points,
        p_revision_attendue: revisionAttendue,
        p_lundi: lundi,
      });
      if (error) echec(`enregistrer ${jeu}`, error);
      return data === true;
    },

    async rangsJeuDe(jeu, ids) {
      const niveaux = jeu === SANS_GAGNES ? 'niveau:progression->niveau' : 'gagnes';
      const { data, error } = await lignesDe(
        jeu,
        `joueur_id, ${niveaux}, points, points_semaine, lundi`,
      ).in('joueur_id', ids);
      if (error) echec(`rangs ${jeu}`, error);
      return new Map(
        ((data ?? []) as unknown as Record<string, unknown>[]).map((l) => [
          l.joueur_id as string,
          {
            gagnes: 'gagnes' in l ? Number(l.gagnes) : Math.max(0, Number(l.niveau) - 1),
            points: Number(l.points),
            semaine: Number(l.points_semaine),
            lundi: l.lundi as string | null,
          },
        ]),
      );
    },

    async listerDuelsCannon(joueurId) {
      const { data, error } = await db
        .from('cannon_duels')
        .select(COLONNES_DUEL)
        .or(`joueur_a.eq.${joueurId},joueur_b.eq.${joueurId}`);
      if (error) echec('lister les duels', error);
      return (data ?? []).map((l) => duelDe(l));
    },

    async lireDuelCannon(x, y) {
      const { a, b } = paire(x, y);
      const { data, error } = await db
        .from('cannon_duels')
        .select(`${COLONNES_DUEL}, donnees`)
        .eq('joueur_a', a)
        .eq('joueur_b', b)
        .maybeSingle();
      if (error) echec('lire un duel', error);
      return data && duelDe(data);
    },

    async ecrireDuelCannon(l) {
      const ligne = {
        victoires_a: l.victoiresA,
        victoires_b: l.victoiresB,
        numero: l.numero,
        version: l.version,
        donnees: l.donnees,
        tour: l.tour,
        a_voir: l.aVoir,
        dernier: l.dernier,
        change_le: new Date(l.changeLe).toISOString(),
        revision: l.revision + 1,
      };
      if (l.revision === 0) {
        const { error } = await db
          .from('cannon_duels')
          .insert({ ...ligne, joueur_a: l.a, joueur_b: l.b });
        // L'autre joueur l'a créé au même instant.
        if (error?.code === '23505') return false;
        if (error) echec('créer un duel', error);
        return true;
      }
      const { data, error } = await db
        .from('cannon_duels')
        .update(ligne)
        .eq('joueur_a', l.a)
        .eq('joueur_b', l.b)
        .eq('revision', l.revision)
        .select('revision');
      if (error) echec('écrire un duel', error);
      return (data ?? []).length === 1;
    },

    async noterPresenceDuelCannon(joueurId, autreId, le) {
      const { a, b } = paire(joueurId, autreId);
      const { error } = await db
        .from('cannon_duels')
        .update({ [joueurId === a ? 'present_a' : 'present_b']: le.toISOString() })
        .eq('joueur_a', a)
        .eq('joueur_b', b);
      if (error) echec('présence au duel', error);
    },

    async noterPresentCannon(l) {
      const { error } = await db.from('cannon_presents').upsert({
        joueur_id: l.joueurId,
        vu_le: new Date(l.vuLe).toISOString(),
        ou: l.ou,
        avec: l.avec,
        refus: l.refus,
        visee: l.visee,
      });
      if (error) echec('présence dans cannon', error);
    },

    async presentsCannon(ids) {
      if (ids.length === 0) return new Map();
      const { data, error } = await db
        .from('cannon_presents')
        .select('joueur_id, vu_le, ou, avec, refus, visee')
        .in('joueur_id', ids);
      if (error) echec('présents dans cannon', error);
      return new Map(
        (data ?? []).map((l) => [
          l.joueur_id as string,
          {
            joueurId: l.joueur_id as string,
            vuLe: Date.parse(l.vu_le as string),
            ou: l.ou as string,
            avec: l.avec as string | null,
            refus: l.refus as string | null,
            visee: l.visee as unknown,
          },
        ]),
      );
    },

    async listerDefis(joueurId, jeu) {
      const tous = db
        .from('defis')
        .select(COLONNES_DEFI)
        .or(`joueur_a.eq.${joueurId},joueur_b.eq.${joueurId}`);
      const { data, error } = await (jeu === undefined ? tous : tous.eq('jeu', jeu));
      if (error) echec('lister les défis', error);
      return (data ?? []).map((l) => defiDe(l));
    },

    async lireDefi(jeu, x, y) {
      const { a, b } = paire(x, y);
      const { data, error } = await db
        .from('defis')
        .select(`${COLONNES_DEFI}, trace`)
        .eq('joueur_a', a)
        .eq('joueur_b', b)
        .eq('jeu', jeu)
        .maybeSingle();
      if (error) echec('lire un défi', error);
      return data && defiDe(data);
    },

    async ecrireDefi(l) {
      const ligne = {
        victoires_a: l.victoiresA,
        victoires_b: l.victoiresB,
        numero: l.numero,
        version: l.version,
        donnees: l.donnees,
        trace: l.trace,
        tour: l.tour,
        a_voir: l.aVoir,
        change_le: new Date(l.changeLe).toISOString(),
        revision: l.revision + 1,
      };
      if (l.revision === 0) {
        const { error } = await db
          .from('defis')
          .insert({ ...ligne, jeu: l.jeu, joueur_a: l.a, joueur_b: l.b });
        // L'autre joueur l'a créé au même instant.
        if (error?.code === '23505') return false;
        if (error) echec('créer un défi', error);
        return true;
      }
      const { data, error } = await db
        .from('defis')
        .update(ligne)
        .eq('joueur_a', l.a)
        .eq('joueur_b', l.b)
        .eq('jeu', l.jeu)
        .eq('revision', l.revision)
        .select('revision');
      if (error) echec('écrire un défi', error);
      return (data ?? []).length === 1;
    },

    async noterPresentDefis(joueurId, jeu, le) {
      const { error } = await db
        .from('defis_presents')
        .upsert({ joueur_id: joueurId, jeu, vu_le: le.toISOString() });
      if (error) echec('présence aux défis', error);
    },

    async presentsDefis(jeu, ids, depuis) {
      if (ids.length === 0) return new Set();
      const { data, error } = await db
        .from('defis_presents')
        .select('joueur_id')
        .eq('jeu', jeu)
        .gte('vu_le', depuis.toISOString())
        .in('joueur_id', ids);
      if (error) echec('présents aux défis', error);
      return new Set((data ?? []).map((l) => l.joueur_id as string));
    },

    async enregistrerMachine(joueurId, finis, lundi) {
      const { data, error } = await db.rpc('enregistrer_progression_machine', {
        p_joueur: joueurId,
        p_finis: finis,
        p_lundi: lundi,
      });
      if (error) echec('enregistrer machine', error);
      return Number(data);
    },

    async rangsMachineDe(ids) {
      const { data, error } = await db
        .from('machine_joueurs')
        .select('joueur_id, finis, finis_semaine, lundi')
        .in('joueur_id', ids);
      if (error) echec('rangs machine', error);
      return new Map(
        (data ?? []).map((l) => [
          l.joueur_id as string,
          {
            finis: Number(l.finis),
            semaine: Number(l.finis_semaine),
            lundi: l.lundi as string | null,
          },
        ]),
      );
    },

    async noterPlantage(p, oublierAvant) {
      const { data, error } = await db.rpc('noter_plantage', {
        p_jeu: p.jeu,
        p_moment: p.moment,
        p_message: p.message,
        p_trace: p.trace,
        p_version: p.version,
        p_sur: `${p.appareil} ${p.navigateur}`,
        p_neuf: p.neuf,
        p_le: p.le,
        p_oublier_avant: oublierAvant,
        p_max: PLANTAGES.max,
      });
      if (error) echec('plantage', error);
      return data === true;
    },

    async listerPlantages() {
      const { data, error } = await db
        .from('plantages')
        .select('*')
        .order('dernier_le', { ascending: false })
        .order('id', { ascending: false })
        .limit(PLANTAGES.max);
      if (error) echec('plantages', error);
      return (data ?? []).map((l) =>
        PlantageVuSchema.parse({
          id: Number(l.id),
          jeu: l.jeu,
          moment: l.moment,
          message: l.message,
          trace: l.trace,
          version: l.version,
          fois: l.fois,
          appareils: l.appareils,
          sur: Object.entries(l.sur as Record<string, number>)
            .map(([quoi, fois]) => {
              const [appareil, navigateur] = quoi.split(' ');
              return { appareil, navigateur, fois };
            })
            .sort((x, y) => y.fois - x.fois),
          premierLe: iso(l.premier_le as string),
          dernierLe: iso(l.dernier_le as string),
          repare: l.repare_le !== null,
          revenu: l.revenu,
        }),
      );
    },

    async reparerPlantage(id, le) {
      const { data, error } = await db
        .from('plantages')
        .update({ repare_le: le, revenu: false })
        .eq('id', id)
        .select('id');
      if (error) echec('réparer un plantage', error);
      return (data ?? []).length > 0;
    },

    async listerAdmins() {
      const { data, error } = await db.from('joueurs').select('id').eq('admin', true);
      if (error) echec('admins', error);
      return (data ?? []).map((j) => j.id as string);
    },

    async noterParties(joueurId, parties, oublierAvant) {
      const { error } = await db.rpc('noter_parties', {
        p_joueur: joueurId,
        p_parties: parties,
        p_oublier_avant: oublierAvant,
        p_max: STATISTIQUES.partiesMax,
      });
      if (error) echec('noter les parties', error);
    },

    async statistiques(depuis, oublierAvant) {
      const { data, error } = await db.rpc('statistiques', {
        p_depuis: depuis,
        // Quelques heures de plus ou de moins selon le fuseau : sans importance ici.
        p_instant: `${depuis}T00:00:00Z`,
        p_echecs: Object.fromEntries(
          JeuANiveauxSchema.options.map((jeu) => [jeu, echecsPourBloquer(jeu)]),
        ),
        p_max: STATISTIQUES.niveauxMontres,
        p_oublier_avant: oublierAvant,
      });
      if (error) echec('statistiques', error);
      return StatistiquesSchema.parse(data);
    },

    /* ---------- Temps de jeu et parents ---------- */

    async noterTemps(joueurId, { appareil, jour, lignes }, oublierAvant) {
      const { data, error } = await db.rpc('noter_temps', {
        p_joueur: joueurId,
        p_appareil: appareil,
        p_jour: jour,
        p_lignes: lignes,
        p_oublier_avant: oublierAvant,
        p_max: PARENTS.lignesMax,
      });
      if (error) echec('noter le temps', error);
      return Number(data);
    },

    async lireTemps(joueurId, depuis) {
      const { data, error } = await db.rpc('lire_temps', { p_joueur: joueurId, p_depuis: depuis });
      if (error) echec('lire le temps', error);
      return (data ?? []) as PageParents['temps'];
    },

    async parentsDe(joueurId) {
      const { data, error } = await db
        .from('parents')
        .select('*')
        .eq('joueur_id', joueurId)
        .maybeSingle();
      if (error) echec('parents', error);
      return data && parentsLus(data);
    },

    // Le secret voyage dans le corps, jamais dans l'adresse : les journaux de la base la gardent.
    async parentsParJeton(jeton) {
      const { data, error } = await db.rpc('parents_par_jeton', { p_jeton: jeton });
      if (error) echec('parents', error);
      const ligne = (data as Record<string, unknown>[] | null)?.[0];
      return ligne ? parentsLus(ligne) : null;
    },

    async creerParents(joueurId, jeton) {
      const { error } = await db
        .from('parents')
        .upsert(
          { joueur_id: joueurId, jeton },
          { onConflict: 'joueur_id', ignoreDuplicates: true },
        );
      if (error) echec('créer le lien des parents', error);
      const ligne = await this.parentsDe(joueurId);
      if (!ligne) throw new Error('base : lien des parents');
      return ligne.jeton;
    },

    async creerParentsCode(joueurId, jeton, code, creeApres) {
      const { data, error } = await db.rpc('creer_parents_code', {
        p_joueur: joueurId,
        p_jeton: jeton,
        p_code: code,
        p_cree_apres: creeApres.toISOString(),
      });
      if (error) echec('créer le code des parents', error);
      return data === true;
    },

    async essayerCodeParents(joueurId, code) {
      const { data, error } = await db.rpc('essayer_code_parents', {
        p_joueur: joueurId,
        p_code: code,
        p_essais: PARENTS.code.essais,
        p_pause: `${PARENTS.code.pauseMinutes} minutes`,
      });
      if (error) echec('code des parents', error);
      const l = (data as { bon: boolean; bloque: boolean }[] | null)?.[0];
      if (!l) throw new Error('base : code des parents');
      return { bon: l.bon, bloque: l.bloque };
    },

    async changerCodeParents(jeton, code) {
      const { data, error } = await db.rpc('changer_code_parents', {
        p_jeton: jeton,
        p_code: code,
      });
      if (error) echec('changer le code des parents', error);
      return data === true;
    },

    async couperParents(joueurId) {
      const { error } = await db.from('parents').delete().eq('joueur_id', joueurId);
      if (error) echec('couper le lien des parents', error);
    },

    async reglerLimites(jeton, { semaine, weekend, calme }) {
      const { data, error } = await db.rpc('regler_limites', {
        p_jeton: jeton,
        p_semaine: semaine,
        p_weekend: weekend,
        p_calme_debut: calme?.debut ?? null,
        p_calme_fin: calme?.fin ?? null,
      });
      if (error) echec('limites', error);
      return data === true;
    },

    async donnerPlus(jeton, jour, minutes) {
      const { data, error } = await db.rpc('donner_plus', {
        p_jeton: jeton,
        p_jour: jour,
        p_minutes: minutes,
        p_max: PARENTS.plusMaxParJour,
      });
      if (error) echec('minutes en plus', error);
      return data === true;
    },

    async demanderPlus(joueurId, quand) {
      const { data, error } = await db
        .from('parents')
        .update({ demande_le: quand.toISOString() })
        .eq('joueur_id', joueurId)
        .select('joueur_id');
      if (error) echec('demander plus', error);
      return (data ?? []).length > 0;
    },

    async noterTentative(pseudoCle, ip, depuis) {
      const { data, error } = await db.rpc('noter_tentative_connexion', {
        p_pseudo_cle: pseudoCle,
        p_ip_cle: ip === null ? null : await empreinteIp(ip),
        p_depuis: depuis.toISOString(),
      });
      if (error) echec('noter tentative', error);
      const l = (data as { id: number; echecs_pseudo: number; echecs_ip: number }[] | null)?.[0];
      if (!l) throw new Error('base : noter tentative (vide)');
      const t: Tentative = {
        id: Number(l.id),
        echecsPseudo: Number(l.echecs_pseudo),
        echecsIp: Number(l.echecs_ip),
      };
      return t;
    },

    async annulerTentative(id) {
      const { error } = await db.from('tentatives_connexion').delete().eq('id', id);
      if (error) echec('annuler tentative', error);
    },

    async effacerEchecs(pseudoCle) {
      const { error } = await db.from('tentatives_connexion').delete().eq('pseudo_cle', pseudoCle);
      if (error) echec('effacer échecs', error);
    },

    async refuserJetonsAnciens(joueurId) {
      const { error } = await db.rpc('refuser_jetons_anciens', { p_joueur: joueurId });
      if (error) echec('refuser jetons', error);
    },

    async ajouterAvis(joueurId, avis, maxParJour) {
      const { data, error } = await db.rpc('ajouter_avis', {
        p_joueur: joueurId,
        p_humeur: avis.humeur,
        p_texte: avis.texte,
        p_ecran: avis.ecran ?? null,
        p_version: avis.version ?? null,
        p_max: maxParJour,
      });
      if (error) echec('avis', error);
      return data === true;
    },

    async listerJoueurs() {
      const { data, error } = await db
        .from('joueurs')
        .select('*')
        .order('cree_le', { ascending: false })
        .limit(LISTE_MAX);
      if (error) echec('joueurs', error);
      const joueurs = data ?? [];
      const ids = joueurs.map((j) => j.id as string);
      const vus = new Map<string, number>();
      const lectures = await Promise.all(
        SAUVEGARDES.map((table) => db.from(table).select('joueur_id, maj_le').in('joueur_id', ids)),
      );
      for (const lecture of lectures) {
        if (lecture.error) echec('dernières sauvegardes', lecture.error);
        for (const l of lecture.data ?? []) {
          const id = l.joueur_id as string;
          vus.set(id, Math.max(vus.get(id) ?? 0, Date.parse(l.maj_le as string)));
        }
      }
      return joueurs.map((j): JoueurVuLigne => {
        const vu = vus.get(j.id as string);
        return {
          ...joueur(j),
          creeLe: iso(j.cree_le as string),
          testeur: j.testeur === true,
          pause: j.pause === true,
          vuLe: vu === undefined ? null : new Date(vu).toISOString(),
        };
      });
    },

    async lireAnnonce(maintenant) {
      const { data, error } = await db
        .from('annonces')
        .select('id, texte, finit_le')
        .gt('finit_le', maintenant.toISOString())
        .limit(1)
        .maybeSingle();
      if (error) echec('annonce', error);
      return data
        ? { id: Number(data.id), texte: String(data.texte), finitLe: iso(String(data.finit_le)) }
        : null;
    },

    async publierAnnonce(texte, finitLe) {
      const { data, error } = await db.rpc('publier_annonce', {
        p_texte: texte,
        p_finit_le: finitLe,
      });
      if (error) echec('publier annonce', error);
      return Number(data);
    },

    async retirerAnnonce() {
      const { error } = await db.from('annonces').delete().gt('id', 0);
      if (error) echec('retirer annonce', error);
    },

    async lireAccesJeux() {
      const { data, error } = await db.from('jeux_acces').select('jeu, acces');
      if (error) echec('accès des jeux', error);
      return Object.fromEntries(
        (data ?? []).map((l) => [String(l.jeu), AccesJeuSchema.exclude(['tous']).parse(l.acces)]),
      );
    },

    async reglerAccesJeu(jeu, acces) {
      const { error } =
        acces === 'tous'
          ? await db.from('jeux_acces').delete().eq('jeu', jeu)
          : await db.from('jeux_acces').upsert({ jeu, acces });
      if (error) echec('régler accès', error);
    },

    async estTesteur(joueurId) {
      const { data, error } = await db
        .from('joueurs')
        .select('testeur')
        .eq('id', joueurId)
        .maybeSingle();
      if (error) echec('testeur', error);
      return data?.testeur === true;
    },

    async reglerTesteur(joueurId, testeur) {
      const { data, error } = await db
        .from('joueurs')
        .update({ testeur })
        .eq('id', joueurId)
        .select('id');
      if (error) echec('régler testeur', error);
      return (data ?? []).length > 0;
    },

    async reglerPause(joueurId, pause) {
      const { data, error } = await db
        .from('joueurs')
        .update({ pause })
        .eq('id', joueurId)
        .select('id');
      if (error) echec('régler pause', error);
      return (data ?? []).length > 0;
    },

    async listerSauvegardes(joueurId) {
      const { data, error } = await db
        .from('sauvegardes')
        .select('id, jeu, faite_le, donnees')
        .eq('joueur_id', joueurId)
        .order('faite_le', { ascending: false });
      if (error) echec('sauvegardes', error);
      return (data ?? []).map((l) => ({
        id: Number(l.id),
        jeu: l.jeu === 'metal' ? 'metal' : 'farm',
        faiteLe: iso(l.faite_le as string),
        donnees: l.donnees as unknown,
      }));
    },

    async revenirFerme(joueurId, donnees, version) {
      const { error } = await db.rpc('revenir_ferme', {
        p_joueur: joueurId,
        p_donnees: donnees,
        p_version: version,
      });
      if (error) echec('revenir ferme', error);
    },

    async rendrePartieMetal(joueurId, id) {
      const { data, error } = await db.rpc('rendre_partie_metal', {
        p_joueur: joueurId,
        p_sauvegarde: id,
        p_places: EMPLACEMENTS_METAL,
      });
      if (error) echec('rendre partie metal', error);
      if (data === 'ok' || data === 'inconnue' || data === 'plein') return data;
      throw new Error('base : rendre partie metal (réponse inattendue)');
    },

    async lierAmis(a, b, maxAmis) {
      const { data, error } = await db.rpc('lier_amis', { p_a: a, p_b: b, p_max_amis: maxAmis });
      if (error) echec('lier amis', error);
      if (data === 'amis' || data === 'joueurInconnu' || data === 'tropDAmis') return data;
      throw new Error('base : lier amis (réponse inattendue)');
    },

    async listerGroupes() {
      const { data, error } = await db
        .from('groupes')
        .select('id, nom, groupes_membres (joueur_id)')
        .order('cree_le');
      if (error) echec('groupes', error);
      const groupes = data ?? [];
      const joueurs = await joueursDe([
        ...new Set(groupes.flatMap((g) => g.groupes_membres.map((m) => m.joueur_id as string))),
      ]);
      return groupes.map((g) => ({
        id: Number(g.id),
        nom: g.nom as string,
        membres: g.groupes_membres.flatMap((m) => {
          const j = joueurs.get(m.joueur_id as string);
          return j ? [{ id: m.joueur_id as string, pseudo: j.pseudo, avatar: j.avatar }] : [];
        }),
      }));
    },

    async groupesDe(joueurId) {
      const siens = await db.from('groupes_membres').select('groupe_id').eq('joueur_id', joueurId);
      if (siens.error) echec('groupes du joueur', siens.error);
      const ids = (siens.data ?? []).map((l) => l.groupe_id as number);
      if (ids.length === 0) return [];
      const { data, error } = await db
        .from('groupes')
        .select('id, nom, groupes_membres (joueur_id)')
        .in('id', ids)
        .order('cree_le');
      if (error) echec('groupes du joueur', error);
      return (data ?? []).map((g) => ({
        id: Number(g.id),
        nom: g.nom as string,
        membres: g.groupes_membres.map((m) => m.joueur_id as string),
      }));
    },

    async reglerGroupe({ id, nom, auteur, ajouter, retirer }, maxMembres, maxAmis) {
      const { data, error } = await db.rpc('regler_groupe', {
        p_id: id,
        p_nom: nom,
        p_auteur: auteur,
        p_ajouter: ajouter,
        p_retirer: retirer,
        p_max_membres: maxMembres,
        p_max_amis: maxAmis,
      });
      if (error) echec('régler groupe', error);
      return data !== null;
    },

    async effacerGroupe(id) {
      const { data, error } = await db.rpc('effacer_groupe', { p_id: id });
      if (error) echec('effacer groupe', error);
      return data === true;
    },

    async rejoindreGroupe(groupe, joueurId, maxMembres, maxAmis) {
      const { data, error } = await db.rpc('rejoindre_groupe', {
        p_groupe: groupe,
        p_joueur: joueurId,
        p_max_membres: maxMembres,
        p_max_amis: maxAmis,
      });
      if (error) echec('rejoindre groupe', error);
      if (data === 'ok' || data === 'inconnu' || data === 'plein') return data;
      throw new Error('base : rejoindre groupe (réponse inattendue)');
    },

    async creerNumeroAmi(joueurId, minutes) {
      const { data, error } = await db.rpc('creer_numero_ami', {
        p_joueur: joueurId,
        p_minutes: minutes,
      });
      if (error) echec('numéro d’ami', error);
      const l = (data as { numero: string; expire_le: string }[] | null)?.[0];
      if (!l) throw new Error('base : numéro d’ami (réponse vide)');
      return { numero: l.numero, expireLe: iso(l.expire_le) };
    },

    async ajouterParNumero(moi, numero, jour, maxAmis, maxRecherchesJour) {
      const { data, error } = await db.rpc('ajouter_par_numero', {
        p_moi: moi,
        p_numero: numero,
        p_jour: jour,
        p_max_amis: maxAmis,
        p_max_recherches: maxRecherchesJour,
      });
      if (error) echec('ajouter par numéro', error);
      const l = (data as { statut: string; ami: string | null }[] | null)?.[0];
      const permis: ResultatNumero[] = [
        'amis',
        'dejaAmis',
        'joueurInconnu',
        'soiMeme',
        'tropDAmis',
        'tropDeDemandes',
      ];
      const statut = permis.find((x) => x === l?.statut);
      if (!l || !statut) throw new Error('base : ajouter par numéro (réponse inattendue)');
      return { statut, ami: l.ami };
    },

    async suggererAmis(joueurId, max) {
      const { data, error } = await db.rpc('suggerer_amis', { p_joueur: joueurId, p_max: max });
      if (error) echec('suggestions d’amis', error);
      const lignes = (data as { id: string; par: string[] }[] | null) ?? [];
      const joueurs = await joueursDe(lignes.map((l) => l.id));
      return lignes.flatMap(({ id, par }) => {
        const j = joueurs.get(id);
        return j ? [{ id, pseudo: j.pseudo, avatar: j.avatar, par }] : [];
      });
    },

    async creerInvitation(inv) {
      const { error } = await db.from('invitations').insert({
        code_hash: inv.codeHash,
        code: inv.code,
        nom: inv.nom,
        apercu: inv.apercu,
        cree_par: inv.creePar,
        admin: false,
        expire_le: inv.expireLe,
        places: inv.places,
        pieces: inv.pieces,
        amis: inv.amis,
        groupe: inv.groupe,
      });
      if (error) echec('créer invitation', error);
    },

    async listerInvitations() {
      const { data, error } = await db
        .from('invitations')
        .select(
          'id, apercu, nom, code, places, parente, utilise_par, reserve_le, utilise_le, expire_le, cree_le, groupe',
        )
        .order('cree_le', { ascending: false })
        .limit(LISTE_MAX);
      if (error) echec('invitations', error);
      const lignes = data ?? [];
      const pseudos = await pseudosDe(
        lignes.map((l) => l.utilise_par as string | null).filter((x): x is string => !!x),
      );
      const arrives = new Map<number, number>();
      for (const l of lignes)
        if (l.parente !== null && l.utilise_le !== null)
          arrives.set(Number(l.parente), (arrives.get(Number(l.parente)) ?? 0) + 1);
      // Une place réservée le temps de créer un compte n'est pas encore quelqu'un.
      const vues = lignes.filter((l) => l.parente === null || l.utilise_le !== null);
      return vues.map((l): InvitationLigne => ({
        id: Number(l.id),
        apercu: l.apercu as string,
        nom: l.nom as string,
        code: l.code as string | null,
        places: l.places as number,
        arrives: arrives.get(Number(l.id)) ?? 0,
        groupe: l.groupe as number | null,
        utiliseePar: l.utilise_par ? (pseudos.get(l.utilise_par as string) ?? null) : null,
        reserveLe: isoOuNull(l.reserve_le as string | null),
        utiliseLe: isoOuNull(l.utilise_le as string | null),
        expireLe: isoOuNull(l.expire_le as string | null),
        creeLe: iso(l.cree_le as string),
      }));
    },

    async effacerInvitation(id) {
      const { data, error } = await db.rpc('effacer_invitation', { p_id: id });
      if (error) echec('effacer invitation', error);
      return data === true;
    },

    async lireInvitation(id) {
      const { data, error } = await db
        .from('invitations')
        .select('cree_par, nom, pieces, amis, groupe')
        .eq('id', id)
        .maybeSingle();
      if (error) echec('lire invitation', error);
      return (
        data && {
          creePar: data.cree_par as string | null,
          nom: data.nom as string,
          pieces: data.pieces as number | null,
          amis: data.amis as string[],
          groupe: data.groupe as number | null,
        }
      );
    },

    async listerAvis() {
      const { data, error } = await db
        .from('avis')
        .select('id, joueur_id, humeur, texte, ecran, version, lu, fait, cree_le, lettres (texte)')
        .order('cree_le', { ascending: false })
        .limit(LISTE_MAX);
      if (error) echec('avis', error);
      const lignes = data ?? [];
      const pseudos = await pseudosDe([...new Set(lignes.map((l) => l.joueur_id as string))]);
      return lignes.map((l): AvisLigne => ({
        id: Number(l.id),
        pseudo: pseudos.get(l.joueur_id as string) ?? '?',
        humeur: HumeurSchema.parse(l.humeur),
        texte: l.texte as string,
        ecran: (l.ecran as string | null) ?? null,
        version: (l.version as string | null) ?? null,
        lu: l.lu as boolean,
        fait: l.fait as boolean,
        reponse: jointe<{ texte: string }>(l.lettres)?.texte ?? null,
        creeLe: iso(l.cree_le as string),
      }));
    },

    async marquerAvisFait(id) {
      const { data, error } = await db
        .from('avis')
        .update({ lu: true, fait: true })
        .eq('id', id)
        .select('id');
      if (error) echec('marquer fait', error);
      return (data ?? []).length > 0;
    },

    /* ---------- Lettres de l'admin ---------- */

    async repondreAvis(adminId, id, texte) {
      const { data, error } = await db.rpc('repondre_avis', {
        p_admin: adminId,
        p_avis: id,
        p_texte: texte,
      });
      if (error) echec('répondre à un avis', error);
      return data === true;
    },

    async auteurAvis(id) {
      const { data, error } = await db.from('avis').select('joueur_id').eq('id', id).maybeSingle();
      if (error) echec('auteur d’un avis', error);
      return (data?.joueur_id as string | undefined) ?? null;
    },

    async envoyerCadeau(adminId, { envoi, joueurId, texte, cadeau }) {
      const { data, error } = await db.rpc('envoyer_cadeau', {
        p_admin: adminId,
        p_envoi: envoi,
        p_joueur: joueurId,
        p_texte: texte,
        p_pieces: cadeau.quoi === 'pieces' ? cadeau.nombre : null,
        p_indices: cadeau.quoi === 'indices' ? cadeau.nombre : null,
        p_objet: cadeau.quoi === 'objet' ? cadeau.objet : null,
      });
      if (error) echec('envoyer un cadeau', error);
      return Number(data);
    },

    async lettresDe(joueurId) {
      const { data, error } = await db
        .from('lettres')
        .select(
          'id, cree_par, texte, pieces, indices, objet, cree_le, lue_le, avis (humeur, texte)',
        )
        .eq('joueur_id', joueurId)
        .order('id', { ascending: false })
        .limit(BOITE_MAX);
      if (error) echec('lettres', error);
      const lignes = data ?? [];
      const auteurs = lignes.map((l) => l.cree_par as string | null).filter((x) => x !== null);
      const pseudos = await pseudosDe([...new Set(auteurs)]);
      return lignes.map((l): Lettre => {
        const avis = jointe<{ humeur: string; texte: string }>(l.avis);
        return {
          id: Number(l.id),
          de: pseudos.get(l.cree_par as string) ?? null,
          texte: l.texte as string,
          creeLe: iso(l.cree_le as string),
          lue: l.lue_le !== null,
          avis: avis && { humeur: HumeurSchema.parse(avis.humeur), texte: avis.texte },
          cadeau:
            l.pieces !== null
              ? { quoi: 'pieces', nombre: Number(l.pieces) }
              : l.indices !== null
                ? { quoi: 'indices', nombre: Number(l.indices) }
                : l.objet !== null
                  ? { quoi: 'objet', objet: l.objet as string }
                  : null,
        };
      });
    },

    async marquerLettreLue(joueurId, id) {
      const { data, error } = await db
        .from('lettres')
        .update({ lue_le: new Date().toISOString() })
        .eq('id', id)
        .eq('joueur_id', joueurId)
        .select('id');
      if (error) echec('lettre lue', error);
      return (data ?? []).length > 0;
    },

    async prendreIndices(joueurId, appareil) {
      const pris = await db
        .from('lettres')
        .update({ recu_par: appareil })
        .eq('joueur_id', joueurId)
        .not('indices', 'is', null)
        .is('recu_par', null);
      if (pris.error) echec('prendre des indices', pris.error);
      const { data, error } = await db
        .from('lettres')
        .select('id, indices')
        .eq('joueur_id', joueurId)
        .eq('recu_par', appareil)
        .order('id', { ascending: false })
        .limit(BOITE_MAX);
      if (error) echec('indices pris', error);
      return (data ?? []).map((l) => [Number(l.id), Number(l.indices)]);
    },

    /* ---------- J5 : les copains ---------- */

    async listerAmities(joueurId) {
      const { data, error } = await db
        .from('amities')
        .select('joueur_a, joueur_b, demandeur, etat')
        .or(`joueur_a.eq.${joueurId},joueur_b.eq.${joueurId}`);
      if (error) echec('amitiés', error);
      const lignes = data ?? [];
      const autre = (l: { joueur_a: string; joueur_b: string }) =>
        l.joueur_a === joueurId ? l.joueur_b : l.joueur_a;
      const joueurs = await joueursDe(lignes.map(autre));
      return lignes.map((l): AmitieLigne => ({
        autreId: autre(l),
        autrePseudo: joueurs.get(autre(l))?.pseudo ?? '?',
        autreAvatar: joueurs.get(autre(l))?.avatar ?? avatarParDefaut(autre(l)),
        etat: l.etat === 'amis' ? 'amis' : 'demande',
        demandeParMoi: l.demandeur === joueurId,
      }));
    },

    async sontAmis(x, y) {
      const { a, b } = paire(x, y);
      const { data, error } = await db
        .from('amities')
        .select('etat')
        .eq('joueur_a', a)
        .eq('joueur_b', b)
        .maybeSingle();
      if (error) echec('amitié', error);
      return data?.etat === 'amis';
    },

    async demanderAmi(de, pseudoCle, jour, maxAmis, maxDemandesJour, maxRecherchesJour) {
      const { data, error } = await db.rpc('demander_ami', {
        p_de: de,
        p_pseudo_cle: pseudoCle,
        p_jour: jour,
        p_max_amis: maxAmis,
        p_max_demandes: maxDemandesJour,
        p_max_recherches: maxRecherchesJour,
      });
      if (error) echec('demande d’ami', error);
      const permis: ResultatDemande[] = [
        'joueurInconnu',
        'demande',
        'amis',
        'dejaDemande',
        'dejaAmis',
        'soiMeme',
        'tropDAmis',
        'tropDeDemandes',
      ];
      const r = permis.find((x) => x === data);
      if (!r) throw new Error('base : demande d’ami (réponse inattendue)');
      return r;
    },

    async accepterAmi(moi, de, maxAmis) {
      const { data, error } = await db.rpc('accepter_ami', {
        p_moi: moi,
        p_de: de,
        p_max_amis: maxAmis,
      });
      if (error) echec('accepter ami', error);
      if (data === 'amis' || data === 'pasDeDemande' || data === 'tropDAmis') return data;
      throw new Error('base : accepter ami (réponse inattendue)');
    },

    async refuserDemande(moi, autre) {
      const { a, b } = paire(moi, autre);
      const { data, error } = await db
        .from('amities')
        .delete()
        .eq('joueur_a', a)
        .eq('joueur_b', b)
        .eq('etat', 'demande')
        .select('joueur_a');
      if (error) echec('refuser demande', error);
      return (data ?? []).length > 0;
    },

    async retirerAmi(moi, autre) {
      const { a, b } = paire(moi, autre);
      const { data, error } = await db
        .from('amities')
        .delete()
        .eq('joueur_a', a)
        .eq('joueur_b', b)
        .select('joueur_a');
      if (error) echec('retirer ami', error);
      return (data ?? []).length > 0;
    },

    async envoyerEmoji(de, pour, emoji, jour, maxParJour) {
      const { data, error } = await db.rpc('envoyer_emoji', {
        p_de: de,
        p_pour: pour,
        p_emoji: emoji,
        p_jour: jour,
        p_max: maxParJour,
      });
      if (error) echec('émoji', error);
      if (data === 'ok' || data === 'pasAmis' || data === 'tropDEmojis') return data;
      throw new Error('base : émoji (réponse inattendue)');
    },

    async marquerEmojisLus(joueurId, ids) {
      const { error } = await db.rpc('marquer_emojis_lus', { p_joueur: joueurId, p_ids: ids });
      if (error) echec('émojis lus', error);
    },

    async viderEmojisLus(joueurId) {
      const { error } = await db.from('emojis_amis').delete().eq('pour', joueurId).eq('lu', true);
      if (error) echec('vider émojis', error);
    },

    async nouvelles(joueurId, jour, dessinsDepuis) {
      const [cadeaux, emojis, demandes, duJour] = await Promise.all([
        db
          .from('cadeaux')
          .select('id, de, contenu, cree_le')
          .eq('pour', joueurId)
          .is('ouvert_le', null)
          .order('cree_le', { ascending: true })
          .limit(BOITE_MAX),
        db
          .from('emojis_amis')
          .select('id, de, emoji, cree_le, lu')
          .eq('pour', joueurId)
          // Pas encore vus (tous), ou vus mais récents : la boîte les garde.
          .or(`lu.eq.false,cree_le.gte.${new Date(dessinsDepuis).toISOString()}`)
          // Les pas-encore-vus d'abord : jamais cachés derrière des dessins déjà vus.
          .order('lu', { ascending: true })
          .order('cree_le', { ascending: false })
          .limit(BOITE_MAX),
        db
          .from('amities')
          .select('joueur_a', { count: 'exact', head: true })
          .eq('etat', 'demande')
          .neq('demandeur', joueurId)
          .or(`joueur_a.eq.${joueurId},joueur_b.eq.${joueurId}`),
        db
          .from('cadeaux')
          .select('id', { count: 'exact', head: true })
          .eq('de', joueurId)
          .eq('jour', jour),
      ]);
      if (cadeaux.error) echec('nouvelles (cadeaux)', cadeaux.error);
      if (emojis.error) echec('nouvelles (émojis)', emojis.error);
      if (demandes.error) echec('nouvelles (demandes)', demandes.error);
      if (duJour.error) echec('nouvelles (cadeaux du jour)', duJour.error);
      const c = cadeaux.data ?? [];
      const e = emojis.data ?? [];
      const pseudos = await pseudosDe([
        ...new Set([
          ...c.map((x) => x.de as string | null).filter((x): x is string => !!x),
          ...e.map((x) => x.de as string),
        ]),
      ]);
      return {
        cadeaux: c.map((x) => ({
          id: Number(x.id),
          dePseudo: x.de ? (pseudos.get(x.de as string) ?? null) : null,
          contenu: x.contenu as unknown,
          creeLe: iso(x.cree_le as string),
        })),
        emojis: e.map((x) => ({
          id: Number(x.id),
          dePseudo: pseudos.get(x.de as string) ?? '?',
          emoji: x.emoji as string,
          creeLe: iso(x.cree_le as string),
          lu: x.lu === true,
        })),
        demandes: demandes.count ?? 0,
        cadeauxDuJour: duJour.count ?? 0,
      };
    },

    async lireCadeau(id, pour) {
      const { data, error } = await db
        .from('cadeaux')
        .select('id, de, contenu, cree_le')
        .eq('id', id)
        .eq('pour', pour)
        .is('ouvert_le', null)
        .maybeSingle();
      if (error) echec('lire cadeau', error);
      if (!data) return null;
      const de = data.de as string | null;
      const pseudo = de ? ((await pseudosDe([de])).get(de) ?? null) : null;
      return {
        id: Number(data.id),
        dePseudo: pseudo,
        contenu: data.contenu as unknown,
        creeLe: iso(data.cree_le as string),
      };
    },

    async offrirCadeau(o) {
      const { data, error } = await db.rpc('offrir_cadeau', {
        p_donneur: o.donneur,
        p_pour: o.pour,
        p_donnees: o.donnees,
        p_version: o.version,
        p_revision_attendue: o.revisionAttendue,
        p_contenu: o.contenu,
        p_jour: o.jour,
        p_max: o.maxParJour,
      });
      if (error) echec('offrir cadeau', error);
      const l = (data as { statut: string; revision: number | null }[] | null)?.[0];
      if (l?.statut === 'ok' && l.revision !== null) return { revision: Number(l.revision) };
      if (l?.statut === 'pasAmis' || l?.statut === 'cadeauDejaFait' || l?.statut === 'conflit') {
        return l.statut;
      }
      throw new Error('base : offrir cadeau (réponse inattendue)');
    },

    async ouvrirCadeau(o) {
      const { data, error } = await db.rpc('ouvrir_cadeau', {
        p_joueur: o.joueurId,
        p_cadeau: o.cadeauId,
        p_donnees: o.donnees,
        p_version: o.version,
        p_revision_attendue: o.revisionAttendue,
      });
      if (error) echec('ouvrir cadeau', error);
      const l = (data as { statut: string; revision: number | null }[] | null)?.[0];
      if (l?.statut === 'ok' && l.revision !== null) return { revision: Number(l.revision) };
      if (l?.statut === 'introuvable' || l?.statut === 'conflit') return l.statut;
      throw new Error('base : ouvrir cadeau (réponse inattendue)');
    },

    async classementDe(ids) {
      if (ids.length === 0) return new Map();
      const { data, error } = await db
        .from('classement')
        .select('joueur_id, xp, carnet, niveau, maj_le')
        .in('joueur_id', ids);
      if (error) echec('classement', error);
      return new Map(
        (data ?? []).map((l): [string, ClassementLigne] => [
          l.joueur_id as string,
          {
            xp: Number(l.xp),
            carnet: Number(l.carnet),
            niveau: Number(l.niveau),
            majLe: Date.parse(l.maj_le as string),
          },
        ]),
      );
    },

    async ecrireClassement(joueurId, l) {
      const { error } = await db.from('classement').upsert(
        {
          joueur_id: joueurId,
          xp: l.xp,
          carnet: l.carnet,
          niveau: l.niveau,
          maj_le: new Date(l.majLe).toISOString(),
        },
        { onConflict: 'joueur_id' },
      );
      if (error) echec('écrire classement', error);
    },

    async clesNotifications(tirer) {
      const lire = async () => {
        const { data, error } = await db
          .from('notifications_cles')
          .select('publique, privee')
          .maybeSingle();
        if (error) echec('clés des notifications', error);
        return data as { publique: string; privee: string } | null;
      };
      const connues = await lire();
      if (connues) return connues;
      // Deux premières demandes en même temps : la première écrite gagne, toutes la relisent.
      const { error } = await db
        .from('notifications_cles')
        .upsert({ id: 1, ...tirer() }, { onConflict: 'id', ignoreDuplicates: true });
      if (error) echec('garder les clés des notifications', error);
      const gardees = await lire();
      if (!gardees) throw new Error('base : clés des notifications (absentes)');
      return gardees;
    },

    async inscrireAppareil(joueurId, { abonnement, choix, langue, fuseau }, max) {
      const { error } = await db.rpc('inscrire_appareil', {
        p_joueur: joueurId,
        p_endpoint: abonnement.endpoint,
        p_p256dh: abonnement.keys.p256dh,
        p_auth: abonnement.keys.auth,
        p_langue: langue,
        p_fuseau: fuseau,
        p_choix: choix,
        p_max: max,
      });
      if (error) echec('inscrire un appareil', error);
    },

    async oublierAppareil(endpoint, joueurId) {
      const demande = db.from('appareils').delete().eq('endpoint', endpoint);
      const { error } = await (joueurId ? demande.eq('joueur_id', joueurId) : demande);
      if (error) echec('oublier un appareil', error);
    },

    async oublierAppareilsDe(joueurId) {
      const { error } = await db.from('appareils').delete().eq('joueur_id', joueurId);
      if (error) echec("oublier les appareils d'un joueur", error);
    },

    async deposerNotification(joueurs, genre, etiquette, message) {
      const { error } = await db.rpc('deposer_notification', {
        p_joueurs: joueurs,
        p_genre: genre,
        p_etiquette: etiquette,
        p_message: message,
      });
      if (error) echec('déposer une notification', error);
    },

    async notificationsEnAttente(joueurs) {
      const demande = db
        .from('notifications_attente')
        .select(
          'id, etiquette, message, appareils!inner(id, joueur_id, endpoint, p256dh, auth, langue, fuseau)',
        );
      const { data, error } = await (
        joueurs ? demande.in('appareils.joueur_id', joueurs) : demande
      ).order('id');
      if (error) echec('notifications en attente', error);
      return (data ?? []).flatMap((n) => {
        const a = jointe<AttenteLigne['appareil']>(n.appareils);
        return a
          ? [
              {
                id: Number(n.id),
                etiquette: n.etiquette as string,
                message: n.message as MessageLigne,
                appareil: { ...a, id: Number(a.id) },
              },
            ]
          : [];
      });
    },

    async retirerNotification(id) {
      const { data, error } = await db
        .from('notifications_attente')
        .delete()
        .eq('id', id)
        .select('id');
      if (error) echec('retirer une notification', error);
      return data.length > 0;
    },

    async compterNotification(appareilId, jour, max) {
      const { data, error } = await db.rpc('compter_notification', {
        p_appareil: appareilId,
        p_jour: jour,
        p_max: max,
      });
      if (error) echec('compter une notification', error);
      return data === true;
    },

    async appareilsPour(genre) {
      const { data, error } = await db
        .from('appareils')
        .select('id, joueur_id, fuseau, rappel_le')
        .contains('choix', [genre]);
      if (error) echec('appareils', error);
      return (data ?? []).map((a) => ({
        id: Number(a.id),
        joueurId: a.joueur_id as string,
        fuseau: a.fuseau as string,
        rappelLe: a.rappel_le as string | null,
      }));
    },

    async noterRappel(appareilId, jour) {
      const { data, error } = await db
        .from('appareils')
        .update({ rappel_le: jour })
        .eq('id', appareilId)
        .or(`rappel_le.is.null,rappel_le.neq.${jour}`)
        .select('id');
      if (error) echec('noter un rappel', error);
      return data.length > 0;
    },

    async commencerTournee(maintenant, depuis) {
      const { data, error } = await db
        .from('notifications_tournee')
        .update({ faite_le: maintenant.toISOString() })
        .eq('id', 1)
        .lt('faite_le', depuis.toISOString())
        .select('id');
      if (error) echec('commencer la tournée', error);
      return data.length > 0;
    },

    async annoncerJeu(jeu, mot) {
      const change = await db
        .from('notifications_jeux')
        .update({ mot })
        .eq('jeu', jeu)
        .neq('mot', mot)
        .select('jeu');
      if (change.error) echec('annoncer un jeu', change.error);
      if (change.data.length > 0) return true;
      // Un jeu jamais annoncé ; s'il l'était déjà, rien n'est ajouté.
      const { data, error } = await db
        .from('notifications_jeux')
        .upsert({ jeu, mot }, { onConflict: 'jeu', ignoreDuplicates: true })
        .select('jeu');
      if (error) echec('annoncer un nouveau jeu', error);
      return data.length > 0;
    },

    async lireRecordsVus(joueurs) {
      const { data, error } = await db
        .from('notifications_records')
        .select('joueur_id, niveaux')
        .in('joueur_id', joueurs);
      if (error) echec('records vus', error);
      return new Map(
        (data ?? []).map((l): [string, RecordsVus] => [
          l.joueur_id as string,
          l.niveaux as RecordsVus,
        ]),
      );
    },

    async oublierRecordsVus(sauf) {
      const { error } = await db
        .from('notifications_records')
        .delete()
        .not('joueur_id', 'in', `(${sauf.join(',')})`);
      if (error) echec('oublier les records vus', error);
    },

    async ecrireRecordsVus(joueurId, niveaux) {
      const { error } = await db
        .from('notifications_records')
        .upsert({ joueur_id: joueurId, niveaux }, { onConflict: 'joueur_id' });
      if (error) echec('noter les records vus', error);
    },
  };
}
