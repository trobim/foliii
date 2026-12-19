import { describe, expect, it } from 'vitest';
import { Group, Mesh, BoxGeometry, OrthographicCamera, Vector3 } from 'three';
import {
  chercherObjet,
  creerReperes,
  nomObjet,
  RAYON_MAX,
  RAYON_MIN,
  repereDeBoite,
  repereObjet,
} from './reperesTuto';

const ECRAN = { left: 0, top: 0, width: 400, height: 800 };
/** Projection identité : les coordonnées monde sont déjà normalisées (-1 à 1). */
const identite = (p: Vector3) => p;

describe('repères écran du tuto', () => {
  it('projette une boîte : centre en px CSS et demi-taille bornée', () => {
    const coins = [new Vector3(-0.1, -0.1, 0), new Vector3(0.1, 0.1, 0)];
    const r = repereDeBoite(coins, identite, ECRAN);
    expect(r.x).toBeCloseTo(200);
    expect(r.y).toBeCloseTo(400);
    expect(r.rayon).toBeCloseTo(40);
    expect(r.visible).toBe(true);
    const minuscule = repereDeBoite([new Vector3(0, 0, 0)], identite, ECRAN);
    expect(minuscule.rayon).toBe(RAYON_MIN);
    const enorme = repereDeBoite([new Vector3(-1, -1, 0), new Vector3(1, 1, 0)], identite, ECRAN);
    expect(enorme.rayon).toBe(RAYON_MAX);
  });

  it('hors de l’écran ou derrière la caméra : pas visible', () => {
    expect(repereDeBoite([new Vector3(1.5, 0, 0)], identite, ECRAN).visible).toBe(false);
    expect(repereDeBoite([new Vector3(0, 0, 1.2)], identite, ECRAN).visible).toBe(false);
  });

  it('nomme les objets de la scène (cochon précis, envie, préfixe du villageois)', () => {
    expect(nomObjet('popcorn', null)).toEqual({ nom: 'cochon-popcorn' });
    expect(nomObjet('cochon:bebe-1', null)).toEqual({ nom: 'cochon-bebe-1' });
    expect(nomObjet('cochonEnvie', null)).toBeNull();
    expect(nomObjet('cochonEnvie', 'chocolat')).toEqual({ nom: 'cochon-chocolat' });
    expect(nomObjet('villageois', null)).toEqual({ prefixe: 'villageois-' });
    expect(nomObjet('piquou', null)).toEqual({ nom: 'piquou-corps' });
  });

  it('trouve l’objet et calcule son repère avec une vraie caméra', () => {
    const racine = new Group();
    const v = new Mesh(new BoxGeometry(1, 1, 1));
    v.name = 'villageois-ines';
    racine.add(v);
    const cam = new OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
    cam.position.set(0, 0, 10);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
    racine.updateMatrixWorld();
    const o = chercherObjet(racine, { prefixe: 'villageois-' });
    expect(o).toBe(v);
    const r = repereObjet(o!, cam, ECRAN)!;
    expect(r.x).toBeCloseTo(200);
    expect(r.y).toBeCloseTo(400);
    // Le haut de l'objet (la bulle de Piquou s'y pose) : au-dessus du centre.
    expect(r.haut).toBeLessThan(r.y);
    expect(r.visible).toBe(true);
  });

  it('magasin : seuls les repères demandés existent ; une demande retirée efface le repère', () => {
    const m = creerReperes();
    const retirer = m.demander('cabane');
    expect(m.demandes()).toEqual(['cabane']);
    m.ecrire('cabane', { x: 1, y: 2, haut: 0, rayon: 40, visible: true });
    expect(m.lire('cabane')?.x).toBe(1);
    retirer();
    expect(m.demandes()).toEqual([]);
    expect(m.lire('cabane')).toBeNull();
  });
});
