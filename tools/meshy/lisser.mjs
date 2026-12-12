import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, normals, dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { execFileSync } from 'child_process';
import fs from 'fs';
const [,, entree, sortie, itStr] = process.argv;
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(entree);
await doc.transform(dequantize(), weld());
const it = Number(itStr ?? 10);
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  const pos = p.getAttribute('POSITION'); const n = pos.getCount();
  const ind = p.getIndices(); const idx = ind ? ind.getArray() : Uint32Array.from({ length: n }, (_, i) => i);
  // regroupe les sommets de même position (coutures UV) pour ne pas déchirer le maillage
  const cle = new Map(); const groupe = new Int32Array(n); const tmp = [];
  for (let i = 0; i < n; i++) { const e = pos.getElement(i, []); const k = e.map(v => Math.round(v * 1e5)).join(','); let g = cle.get(k); if (g === undefined) { g = tmp.length / 3; cle.set(k, g); tmp.push(...e); } groupe[i] = g; }
  const G = tmp.length / 3; const P = Float64Array.from(tmp);
  const vois = Array.from({ length: G }, () => new Set());
  for (let t = 0; t < idx.length; t += 3) { const a = groupe[idx[t]], b = groupe[idx[t+1]], c = groupe[idx[t+2]]; vois[a].add(b).add(c); vois[b].add(a).add(c); vois[c].add(a).add(b); }
  const V = vois.map(s => { s.delete(-1); return Int32Array.from(s); });
  const pas = (f) => { const Q = new Float64Array(P); for (let i = 0; i < G; i++) { const v = V[i]; if (!v.length) continue; let x=0,y=0,z=0; for (const j of v){x+=P[j*3];y+=P[j*3+1];z+=P[j*3+2];} x/=v.length;y/=v.length;z/=v.length; Q[i*3]+=f*(x-P[i*3]);Q[i*3+1]+=f*(y-P[i*3+1]);Q[i*3+2]+=f*(z-P[i*3+2]); } P.set(Q); };
  // 1) écrête les pointes : un sommet trop loin de la moyenne de ses voisins y est ramené
  const K = Number(process.env.K ?? 0.6);
  for (let r = 0; r < 40; r++) { let nb = 0; const Q = new Float64Array(P);
    for (let i = 0; i < G; i++) { const v = V[i]; if (v.length < 3) continue; let x=0,y=0,z=0,l=0; for (const j of v){x+=P[j*3];y+=P[j*3+1];z+=P[j*3+2];} x/=v.length;y/=v.length;z/=v.length;
      for (const j of v) l += Math.hypot(P[j*3]-x,P[j*3+1]-y,P[j*3+2]-z); l/=v.length;
      if (Math.hypot(P[i*3]-x,P[i*3+1]-y,P[i*3+2]-z) > K * l) { Q[i*3]=x;Q[i*3+1]=y;Q[i*3+2]=z; nb++; } }
    P.set(Q); if (r % 10 === 0) console.log('pointes', nb); }
  // 2) lissage de Taubin
  for (let k = 0; k < it; k++) { pas(0.5); pas(-0.53); }
  const arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const g = groupe[i]; arr[i*3]=P[g*3]; arr[i*3+1]=P[g*3+1]; arr[i*3+2]=P[g*3+2]; }
  const acc = doc.createAccessor().setType('VEC3').setArray(arr).setBuffer(pos.getBuffer());
  p.setAttribute('POSITION', acc);
  // normales lisses par groupe de position (pondérées par l'aire)
  const N = new Float64Array(G * 3);
  for (let t = 0; t < idx.length; t += 3) { const [a,b,c] = [groupe[idx[t]], groupe[idx[t+1]], groupe[idx[t+2]]];
    const ux=P[b*3]-P[a*3],uy=P[b*3+1]-P[a*3+1],uz=P[b*3+2]-P[a*3+2],vx=P[c*3]-P[a*3],vy=P[c*3+1]-P[a*3+1],vz=P[c*3+2]-P[a*3+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx; for (const g of [a,b,c]) { N[g*3]+=nx;N[g*3+1]+=ny;N[g*3+2]+=nz; } }
  const na = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const g = groupe[i]; const l = Math.hypot(N[g*3],N[g*3+1],N[g*3+2]) || 1; na[i*3]=N[g*3]/l; na[i*3+1]=N[g*3+1]/l; na[i*3+2]=N[g*3+2]/l; }
  p.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(na).setBuffer(pos.getBuffer()));
  // 2 bis) traits (roses, noir) lus une fois dans la texture, par sommet, puis lissés sur le
  // maillage : bords ronds, sans les points ni les bords rugueux peints par Meshy.
  const uvA = p.getAttribute('TEXCOORD_0'); const uvs = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const e = uvA.getElement(i, []); uvs[i*2]=e[0]; uvs[i*2+1]=e[1]; }
  const img = doc.getRoot().listTextures()[0];
  fs.writeFileSync('/tmp/tex-brut.bin', img.getImage()); fs.writeFileSync('/tmp/uv.bin', Buffer.from(uvs.buffer));
  console.log(execFileSync('python3', [new URL('./echantillon.py', import.meta.url).pathname, '/tmp/tex-brut.bin', '/tmp/uv.bin', '/tmp/trait.bin']).toString().trim());
  const ech = new Float32Array(fs.readFileSync('/tmp/trait.bin').buffer.slice(0));
  let T = new Float64Array(G * 3); const cpt = new Float64Array(G);
  for (let i = 0; i < n; i++) { const g = groupe[i]; for (let c = 0; c < 3; c++) T[g*3+c] += ech[i*3+c]; cpt[g]++; }
  for (let g = 0; g < G; g++) for (let c = 0; c < 3; c++) T[g*3+c] /= cpt[g] || 1;
  const PASSES = Number(process.env.PASSES_TRAIT ?? 8);
  for (let k = 0; k < PASSES; k++) { const U = new Float64Array(T); for (let i = 0; i < G; i++) { const v = V[i]; if (!v.length) continue; for (let c = 0; c < 3; c++) { let m = 0; for (const j of v) m += T[j*3+c]; U[i*3+c] = 0.5 * T[i*3+c] + 0.5 * m / v.length; } } T = U; }
  const tr = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const g = groupe[i]; tr[i*3]=T[g*3]; tr[i*3+1]=T[g*3+1]; tr[i*3+2]=T[g*3+2]; }
  p.setAttribute('_TRAIT', doc.createAccessor().setType('VEC3').setArray(tr).setBuffer(pos.getBuffer()));
  // 3) allègement maison, conscient des coutures (positions identiques), avec régularisation
  const CIBLE = Number(process.env.CIBLE ?? 0);
  if (CIBLE) { await MeshoptSimplifier.ready;
    const ix = Uint32Array.from(idx);
    const uv = p.getAttribute('TEXCOORD_0').getArray();
    const attr = new Float32Array(n * 6); for (let i = 0; i < n; i++) { attr.set(na.subarray(i*3,i*3+3), i*6); attr[i*6+3]=uv[i*2]; attr[i*6+4]=uv[i*2+1]; attr[i*6+5]=tr[i*3]; }
    const flags = (process.env.FLAGS ?? 'Regularize').split(',').filter(Boolean);
    const [res, err] = MeshoptSimplifier.simplifyWithAttributes(ix, arr, 3, attr, 6, [0.3,0.3,0.3,1,1,2], null, CIBLE * 3, Number(process.env.ERREUR ?? 0.05), flags);
    console.log('triangles', res.length / 3, 'erreur', err);
    const map = new Int32Array(n).fill(-1); let m2 = 0; const ni = new Uint32Array(res.length);
    for (let k = 0; k < res.length; k++) { let v = map[res[k]]; if (v < 0) { v = map[res[k]] = m2++; } ni[k] = v; }
    for (const [nom, a] of [['POSITION', p.getAttribute('POSITION')], ['NORMAL', p.getAttribute('NORMAL')], ['TEXCOORD_0', p.getAttribute('TEXCOORD_0')], ['_TRAIT', p.getAttribute('_TRAIT')]]) {
      const src = a.getArray(), sz = a.getElementSize(); const dst = new Float32Array(m2 * sz);
      for (let i = 0; i < n; i++) if (map[i] >= 0) for (let c = 0; c < sz; c++) dst[map[i]*sz+c] = src[i*sz+c] / (a.getNormalized() && !(src instanceof Float32Array) ? (src instanceof Uint16Array ? 65535 : src instanceof Uint8Array ? 255 : 1) : 1);
      p.setAttribute(nom, doc.createAccessor().setType(a.getType()).setArray(dst).setBuffer(pos.getBuffer()));
    }
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(ni).setBuffer(pos.getBuffer()));
  }
  // Décor : les traits ne servent qu'au cochon d'Inde (shader du pelage) ; TRAIT=0 les retire.
  if (process.env.TRAIT === '0') p.setAttribute('_TRAIT', null);
  console.log('sommets', n, 'groupes', G, 'indices', !!ind);
}
for (const e of doc.getRoot().listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.dispose();
await io.write(sortie, doc);
console.log('ok');
