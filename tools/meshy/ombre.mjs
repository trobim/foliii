// Jeu léger : fabrique la « silhouette d'ombre » d'un modèle (`<slug>-ombre.glb`).
//
// Le soleil redessine chaque objet qui porte une ombre une deuxième fois, dans la carte d'ombre.
// Pour ce passage-là, une silhouette très allégée (seulement les positions, sans texture ni
// normales) suffit : la carte d'ombre est floue (PCF) et l'erreur d'allègement reste bien plus
// petite qu'un de ses pixels. Le modèle complet reste celui qu'on voit à l'écran.
//
// Usage (depuis un dossier où @gltf-transform/core, extensions, functions 4.5.1 et
// meshoptimizer 1.1.1 sont installés, comme pour lisser.mjs) :
//   node tools/meshy/ombre.mjs apps/web/public/modeles/cloture.glb apps/web/public/modeles/cloture-ombre.glb 0.15
// Le dernier nombre est la part de triangles gardée (0,15 = 15 %).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const [, , entree, sortie, partStr] = process.argv;
if (!entree || !sortie) {
  console.error('usage : node ombre.mjs <entree.glb> <sortie.glb> [part]');
  process.exit(1);
}
const part = Number(partStr ?? 0.15);
// Erreur tolérée, relative à la taille du modèle (0,2 %) : invisible dans une ombre floue.
const ERREUR = 0.002;

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(entree);
await doc.transform(dequantize());

// Seules les positions servent à l'ombre : textures, matières et autres attributs partent.
for (const m of doc.getRoot().listMeshes()) {
  for (const p of m.listPrimitives()) {
    for (const nom of p.listSemantics()) if (nom !== 'POSITION') p.setAttribute(nom, null);
    p.setMaterial(null);
  }
}
for (const t of doc.getRoot().listTextures()) t.dispose();
for (const mat of doc.getRoot().listMaterials()) mat.dispose();
await doc.transform(weld(), prune());

for (const m of doc.getRoot().listMeshes()) {
  for (const p of m.listPrimitives()) {
    const pos = p.getAttribute('POSITION');
    const ind = p.getIndices();
    const positions = Float32Array.from(pos.getArray());
    const indices = Uint32Array.from(ind.getArray());
    const cible = Math.floor((indices.length * part) / 3) * 3;
    const [res, err] = MeshoptSimplifier.simplify(indices, positions, 3, cible, ERREUR);
    console.log(
      `${entree} : ${indices.length / 3} → ${res.length / 3} triangles (erreur ${(err * 100).toFixed(3)} %)`,
    );
    ind.setArray(res);
  }
}
await doc.transform(prune());
// Rangement et compression comme les autres modèles (meshopt).
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(sortie, doc);
