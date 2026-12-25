import { creerNiveau, type Niveau } from './regles';

/** Les niveaux fabriqués d'avance, pendant qu'on regarde la carte ou qu'on joue. */
const prets = new Map<number, Niveau>();
const demandes = new Set<number>();
/** Assez pour le niveau en cours, le suivant et le puzzle du jour. */
const GARDES = 4;

function ouvrir(): Worker | null {
  try {
    const w = new Worker(new URL('./fabrique.ts', import.meta.url), { type: 'module' });
    w.addEventListener('message', (e: MessageEvent<Niveau>) => garder(e.data));
    return w;
  } catch {
    return null;
  }
}
const fabrique = ouvrir();

function garder(n: Niveau): void {
  demandes.delete(n.numero);
  prets.delete(n.numero);
  prets.set(n.numero, n);
  for (const vieux of prets.keys()) {
    if (prets.size <= GARDES) break;
    prets.delete(vieux);
  }
}

/** Demande un niveau pour plus tard, sans jamais bloquer l'écran. */
export function preparer(numero: number): void {
  if (!fabrique || prets.has(numero) || demandes.has(numero)) return;
  demandes.add(numero);
  fabrique.postMessage(numero);
}

/** Le niveau, prêt d'avance ou fabriqué sur-le-champ (le même dans les deux cas). */
export function prendre(numero: number): Niveau {
  const n = prets.get(numero) ?? creerNiveau(numero);
  garder(n);
  return n;
}
