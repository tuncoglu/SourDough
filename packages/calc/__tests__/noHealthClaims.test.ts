/** The apps are calculators: their texts say how to ferment, not what it does for your health. */
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

const CLAIM =
  /probiotic|postbiotic|immun|digestib|digestion|digestive|diarrh|cancer|diabet|antioxid|bioactive|inflammat|cholesterol|glucose|\bIBS\b|\bgut\b|microbiome|clinical|satiat|polyphenol|sulforaphane|health(y|ier)? (benefit|evidence|note)|healthNote/i;

const ROOT = join(__dirname, '../../..');
const files = [
  ...['fermentPresets', 'vegetables', 'yogurtCultures'].map((f) => `packages/calc/src/data/${f}.ts`),
  ...['lactoCalculations', 'yogurtCalculations'].map((f) => `packages/calc/src/lib/${f}.ts`),
  ...['LactoScience', 'YogurtScience'].map((f) => `SourDoughMobile/src/components/${f}.tsx`),
  ...['yogurt', 'lacto'].flatMap((a) =>
    readdirSync(join(ROOT, `apps/${a}/src`))
      .filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'))
      .map((f) => `apps/${a}/src/${f}`),
  ),
];

it.each(files)('%s makes no health claims', (file) => {
  const lines = readFileSync(join(ROOT, file), 'utf8').split('\n');
  expect(lines.filter((l) => CLAIM.test(l))).toEqual([]);
});
