import { TRACE_TRICYCLE, type TraceTricycle } from '@foliii/protocol';
import { servis } from './partie';
import type { Partie } from './types';

const { pas, max } = TRACE_TRICYCLE;

const instant = (p: Partie): TraceTricycle[number] => [
  Math.max(0, Math.round(p.s)),
  Math.round(p.x),
  servis(p),
];

/** Note où en est la partie à cet instant (en secondes de jeu) : un point tous les quarts de seconde. */
export function tracer(trace: TraceTricycle, p: Partie, temps: number): void {
  while (trace.length < max && trace.length * pas <= temps) trace.push(instant(p));
}
/** Le trajet fini, avec le compte exact des clients servis à la fin. */
export const conclure = (trace: TraceTricycle, p: Partie): TraceTricycle => [
  ...trace.slice(0, max - 1),
  instant(p),
];

/** Où était l'ami à cet instant, et combien il avait servi de clients. Après la fin, il attend là. */
export function fantome(
  trace: TraceTricycle,
  temps: number,
): { s: number; x: number; servis: number; penche: number } {
  const i = Math.min(trace.length - 1, Math.floor(temps / pas));
  const [s, x, servis] = trace[i]!;
  const [s2, x2] = trace[i + 1] ?? trace[i]!;
  const part = Math.min(1, temps / pas - i);
  return {
    s: s + (s2 - s) * part,
    x: x + (x2 - x) * part,
    servis,
    penche: s2 > s ? Math.atan2(x2 - x, s2 - s) : 0,
  };
}
