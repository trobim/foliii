import { createClient } from '@supabase/supabase-js';
import { HumeurSchema } from '@foliii/protocol';
import type { AvisLigne, Depot, InvitationLigne, JoueurLigne, Tentative } from './depot.ts';

/** Nombre maximal de lignes rendues par les listes de l'administration. */
const LISTE_MAX = 200;

/** Instant renvoyé par la base → ISO 8601 en UTC (`…Z`). */
const iso = (x: string) => new Date(x).toISOString();
const isoOuNull = (x: string | null) => (x ? iso(x) : null);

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

  async function pseudosDe(ids: string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const { data, error } = await db.from('joueurs').select('id, pseudo').in('id', ids);
    if (error) echec('pseudos', error);
    return new Map((data ?? []).map((j) => [j.id as string, j.pseudo as string]));
  }

  const joueur = (j: { id: string; pseudo: string; admin: boolean } | null): JoueurLigne | null =>
    j ? { id: j.id, pseudo: j.pseudo, admin: j.admin } : null;

  return {
    async joueurParId(id) {
      const { data, error } = await db
        .from('joueurs')
        .select('id, pseudo, admin, sessions_depuis')
        .eq('id', id)
        .maybeSingle();
      if (error) echec('joueur', error);
      const j = joueur(data);
      if (!j || !data) return null;
      const depuis = data.sessions_depuis as string | null;
      return { ...j, sessionsDepuis: depuis ? Date.parse(depuis) : null };
    },

    async joueurParCle(pseudoCle) {
      const { data, error } = await db
        .from('joueurs')
        .select('id, pseudo, admin')
        .eq('pseudo_cle', pseudoCle)
        .maybeSingle();
      if (error) echec('joueur', error);
      return joueur(data);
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

    async creerInvitation(inv) {
      const { error } = await db.from('invitations').insert({
        code_hash: inv.codeHash,
        apercu: inv.apercu,
        cree_par: inv.creePar,
        admin: false,
        expire_le: inv.expireLe,
      });
      if (error) echec('créer invitation', error);
    },

    async listerInvitations() {
      const { data, error } = await db
        .from('invitations')
        .select('id, apercu, utilise_par, reserve_le, utilise_le, expire_le, cree_le')
        .order('cree_le', { ascending: false })
        .limit(LISTE_MAX);
      if (error) echec('invitations', error);
      const lignes = data ?? [];
      const pseudos = await pseudosDe(
        lignes.map((l) => l.utilise_par as string | null).filter((x): x is string => !!x),
      );
      return lignes.map((l): InvitationLigne => ({
        id: Number(l.id),
        apercu: l.apercu as string,
        utiliseePar: l.utilise_par ? (pseudos.get(l.utilise_par as string) ?? null) : null,
        reserveLe: isoOuNull(l.reserve_le as string | null),
        utiliseLe: isoOuNull(l.utilise_le as string | null),
        expireLe: isoOuNull(l.expire_le as string | null),
        creeLe: iso(l.cree_le as string),
      }));
    },

    async listerAvis() {
      const { data, error } = await db
        .from('avis')
        .select('id, joueur_id, humeur, texte, ecran, version, lu, cree_le')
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
        creeLe: iso(l.cree_le as string),
      }));
    },

    async marquerAvisLu(id) {
      const { data, error } = await db.from('avis').update({ lu: true }).eq('id', id).select('id');
      if (error) echec('marquer lu', error);
      return (data ?? []).length > 0;
    },
  };
}
