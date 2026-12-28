/**
 * Chaque phrase de chaque jeu existe dans les quatre autres langues. Une phrase ajoutée ou changée
 * fait échouer ce test, qui la cite : il reste à l'écrire dans `textes/<langue>/<jeu>.json`.
 */
import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { ecouter, LANGUES } from './index';

const RACINE = fileURLToPath(new URL('../../../', import.meta.url));
const lire = (f: string): string => readFileSync(RACINE + f, 'utf8');
const JEUX = [
  'commun',
  'farm',
  'metal',
  'pop',
  'guard',
  'tricycle',
  'machine',
  'steam',
  'cannon',
] as const;
type Jeu = (typeof JEUX)[number];

const dictionnaire = (l: string, jeu: Jeu): Record<string, string> =>
  JSON.parse(lire(`packages/langues/src/textes/${l}/${jeu}.json`)) as Record<string, string>;

/** Les `t('…')` écrits dans le code. */
function phrasesDuCode(motif: string): string[] {
  return globSync(motif, { cwd: RACINE })
    .filter((f) => !/\.test\.|node_modules|dist\//.test(f))
    .flatMap((f) => [...lire(f).matchAll(/\bt\(\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g)])
    .map(([, brut]) => new Function(`return ${brut}`)() as string);
}

/** Ce que `traduirePage` trouve dans une page. */
function phrasesDeLaPage(f: string): string[] {
  const corps = lire(f)
    .replace(/<!--[\s\S]*?-->|<script[\s\S]*?<\/script>/g, '')
    .replace(/[\s\S]*<body>/, '');
  const attributs = [...corps.matchAll(/\b(?:aria-label|alt|title|placeholder)="([^"]+)"/g)];
  return [...corps.replace(/<[^>]+>/g, '\n\n').split(/\n\s*\n/), ...attributs.map(([, a]) => a!)]
    .map((p) => p.trim().replace(/\s+/g, ' '))
    .filter((p) => /\p{L}/u.test(p) && !p.startsWith('&'));
}

/** Les constantes passent par `traduire` à l'ouverture de leur fichier. */
async function phrasesDesConstantes(charger: () => Promise<unknown>): Promise<string[]> {
  const vues: string[] = [];
  ecouter((p) => vues.push(p));
  await charger();
  ecouter(null);
  return vues;
}

const CONTENT = 'packages/content/src';
/** Les textes que la page des jeux et tous les jeux partagent. */
const PARTAGES = [
  'autocollants',
  'compte',
  'jeux',
  'champions',
  'cadeauJour',
  'lettres',
  'invitation',
  'notifications',
  'defis',
  'amisPortail',
  'parents',
];

async function phrasesDe(jeu: Jeu): Promise<Set<string>> {
  if (jeu === 'commun') {
    const vues = [];
    for (const f of PARTAGES)
      vues.push(
        ...(await phrasesDesConstantes(() => import(`${RACINE}${CONTENT}/${f}.ts?commun`))),
      );
    return new Set(vues);
  }
  if (jeu === 'farm')
    return new Set([
      ...(await phrasesDesConstantes(() => import(`${RACINE}${CONTENT}/index.ts?farm`))),
      ...phrasesDuCode('packages/game-core/src/**/*.ts'),
      ...phrasesDuCode('apps/web/src/**/*.{ts,tsx}'),
      ...phrasesDeLaPage('apps/web/farm/index.html'),
    ]);
  const modules =
    jeu === 'metal'
      ? ['menus/index', 'menus/classement', 'menus/jour', 'menus/defis', 'rendu/hud']
      : ['textes'];
  return new Set([
    ...(await phrasesDesConstantes(() =>
      Promise.all(modules.map((m) => import(`${RACINE}apps/${jeu}/src/${m}.ts?${jeu}`))),
    )),
    ...phrasesDuCode(`apps/${jeu}/src/**/*.ts`),
    ...phrasesDeLaPage(`apps/${jeu}/index.html`),
  ]);
}

/** `{nom}`, `{n}`… : les valeurs qu'une phrase attend. */
const valeurs = (p: string): string[] =>
  [...new Set([...p.matchAll(/\{(\w+)/g)].map(([, v]) => v!))].sort();

afterEach(() => ecouter(null));

describe.each(JEUX)('textes de %s', async (jeu) => {
  const phrases = await phrasesDe(jeu);

  it('trouve les phrases du jeu', () => {
    expect(phrases.size).toBeGreaterThan(20);
  });

  it.each(LANGUES.filter((l) => l !== 'fr'))('sont tous traduits en %s', (l) => {
    const commun = dictionnaire(l, 'commun');
    const siens = dictionnaire(l, jeu);
    const connus = { ...commun, ...siens };
    expect([...phrases].filter((p) => !Object.hasOwn(connus, p))).toEqual([]);
    // Rien de trop : une phrase changée en français laisse sinon l'ancienne derrière elle.
    expect(Object.keys(siens).filter((p) => !phrases.has(p))).toEqual([]);
    for (const [fr, traduit] of Object.entries(siens)) {
      expect(traduit.trim(), fr).not.toBe('');
      expect(valeurs(traduit), fr).toEqual(valeurs(fr));
    }
  });
});
