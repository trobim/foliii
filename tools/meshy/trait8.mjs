// Range l'attribut _TRAIT de popcorn.glb en octets normalisés (0-255) : 625 Ko → 476 Ko.
// Usage : node trait8.mjs entree.glb sortie.glb (dépendances : voir lisser.mjs).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const [,, e, s] = process.argv; const doc = await io.read(e);
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  const a = p.getAttribute('_TRAIT'); const src = a.getArray(); const u = new Uint8Array(src.length);
  for (let i = 0; i < src.length; i++) u[i] = Math.round(Math.min(1, Math.max(0, src[i])) * 255);
  a.setArray(u).setNormalized(true);
}
await io.write(s, doc); console.log('ok');
