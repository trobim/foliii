import { RARETES, RECETTES, TYPES } from '@foliii/content';
import { cleRecette } from './carnet';
import { typeDe } from './etat';
import { evenementsMarche } from './marche';
import { estAdulte } from './naissances';
import { nidDe, nidsDe } from './nids';
import type { Evenement, Ferme } from './types';

const PRAIRIE = TYPES.filter((t) => t.origine === 'prairie' && t.obtenable).map((t) => t.id);

/**
 * Ce que Piquou doit annoncer entre deux états de la même ferme (après `avancerFerme` ou `agir`) :
 * naissances (« surprise dans le nid »), raretés surprise, nids redevenus plats après la naissance,
 * secrets (recettes) et pages nouvelles, carnet de la prairie complet, bébés devenus adultes,
 * cartes postales du Pérou (J2+), duo qui s'installe au nid ; puis le marché (J3) : villageois
 * arrivés ou repartis, envie, niveaux franchis, quête finie. Dans cet ordre ; liste vide si rien de
 * neuf. Maison : les modules offerts d'un ancien joueur (`maisonOfferte`, avant le marché).
 */
export function evenementsEntre(avant: Ferme, apres: Ferme): Evenement[] {
  const evenements: Evenement[] = [];
  const anciens = new Set(avant.cochons.map((c) => c.id));
  // Un bébé reçu d'un copain (`offertPar`) n'est pas une naissance : l'interface l'annonce elle-même.
  const nouveaux = apres.cochons.filter((c) => !anciens.has(c.id) && c.parents && !c.offertPar);

  // Naissances, groupées par duo de parents.
  const portees = new Map<string, typeof nouveaux>();
  for (const b of nouveaux) {
    const cle = b.parents!.join('+');
    portees.set(cle, [...(portees.get(cle) ?? []), b]);
  }
  for (const bebes of portees.values()) {
    const premier = bebes[0]!;
    evenements.push({
      type: 'naissance',
      parents: premier.parents!,
      bebes: bebes.map((b) => b.id),
      message:
        bebes.length === 1
          ? { groupe: 'reproduction', cle: 'naissanceUn', valeurs: { nom: premier.nom } }
          : { groupe: 'reproduction', cle: 'naissancePlusieurs', valeurs: { n: bebes.length } },
    });
  }
  for (const b of nouveaux) {
    const type = typeDe(b.type);
    if (RARETES.find((r) => r.id === type.rarete)?.surprise) {
      evenements.push({
        type: 'rareteSurprise',
        cochonId: b.id,
        typeId: type.id,
        message: { groupe: 'carnet', cle: 'rareteSurprise', valeurs: { type: type.nom } },
      });
    }
  }

  // Chaque nid qui vient de faire naître redevient plat.
  for (const { id, nid } of nidsDe(apres)) {
    if (portees.size > 0 && nidDe(avant, id).etat === 'occupe' && nid.etat === 'vide') {
      evenements.push({
        type: 'nidDefait',
        nid: id,
        message: { groupe: 'reproduction', cle: 'nidApresNaissance', valeurs: {} },
      });
    }
  }

  // Carnet.
  for (const r of RECETTES) {
    const cle = cleRecette(r);
    if (apres.carnet.recettes.includes(cle) && !avant.carnet.recettes.includes(cle)) {
      evenements.push({
        type: 'nouvelleRecette',
        recette: cle,
        typeId: r.resultat,
        message: {
          groupe: 'carnet',
          cle: 'nouvelleRecette',
          valeurs: {
            a: typeDe(r.parents[0]).nom,
            b: typeDe(r.parents[1]).nom,
            type: typeDe(r.resultat).nom,
          },
        },
      });
    }
  }
  const a = (id: (typeof TYPES)[number]['id'], f: Ferme) => (f.carnet.types[id] ?? 0) > 0;
  for (const t of TYPES) {
    if (a(t.id, apres) && !a(t.id, avant)) {
      evenements.push({
        type: 'nouvellePage',
        typeId: t.id,
        message: { groupe: 'carnet', cle: 'nouvellePage', valeurs: { type: t.nom } },
      });
    }
  }
  const complet = (f: Ferme) => PRAIRIE.every((id) => a(id, f));
  if (complet(apres) && !complet(avant)) {
    evenements.push({
      type: 'carnetComplet',
      message: { groupe: 'carnet', cle: 'complet', valeurs: {} },
    });
  }

  // Bébés devenus adultes (déjà là avant).
  for (const c of apres.cochons) {
    if (!anciens.has(c.id) || !c.parents) continue;
    if (!estAdulte(c, avant.majLe) && estAdulte(c, apres.majLe)) {
      evenements.push({
        type: 'devenuAdulte',
        cochonId: c.id,
        message: { groupe: 'reproduction', cle: 'devientAdulte', valeurs: { nom: c.nom } },
      });
    }
  }

  // Cartes postales arrivées du Pérou (même voyage : même cochon, même départ).
  for (const v of apres.voyages) {
    if (v.recueLe === undefined) continue;
    const ancien = avant.voyages.find((x) => x.cochonId === v.cochonId && x.parti === v.parti);
    if (ancien && ancien.recueLe !== undefined) continue;
    evenements.push({
      type: 'cartePostale',
      cochonId: v.cochonId,
      carte: v.carte,
      message: { groupe: 'reproduction', cle: 'cartePostale', valeurs: { nom: v.nom } },
    });
  }

  // Un duo s'installe dans un nid (nouvelle sieste), nid par nid.
  for (const { id, nid } of nidsDe(apres)) {
    const ancien = nidDe(avant, id);
    if (nid.etat !== 'occupe' || (ancien.etat === 'occupe' && ancien.debut === nid.debut)) continue;
    const nom = (c: string) => apres.cochons.find((x) => x.id === c)?.nom ?? '';
    evenements.push({
      type: 'installation',
      nid: id,
      parents: nid.parents,
      message: {
        groupe: 'reproduction',
        cle: 'installation',
        valeurs: { a: nom(nid.parents[0]), b: nom(nid.parents[1]) },
      },
    });
  }
  // Maison : un ancien joueur découvre ses modules offerts (`maison` figée à la visite).
  const offerts = apres.maison?.offerts ?? 0;
  if (!avant.maison && apres.maison && apres.maison.modules.length === 0 && offerts > 0) {
    evenements.push({
      type: 'maisonOfferte',
      n: offerts,
      message:
        offerts === 1
          ? { groupe: 'maison', cle: 'messages.offertUn', valeurs: {} }
          : { groupe: 'maison', cle: 'messages.offerts', valeurs: { n: offerts } },
    });
  }
  return [...evenements, ...evenementsMarche(avant, apres)];
}
