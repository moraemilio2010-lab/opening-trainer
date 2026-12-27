// Runs before every build, so a broken content file fails the deploy
// instead of reaching the phone.
import { readdirSync, readFileSync } from 'node:fs';
import { readMistakes } from '../src/mistakes.js';
import { readRepertoire } from '../src/schema.js';

const dir = new URL('../content/repertoire/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));

let failed = files.length === 0;
if (failed) console.error('content/repertoire/ has no JSON files.');
function check(name, read) {
  try {
    const positions = read();
    console.log(`${name}: ${positions.length} positions`);
    for (const p of positions) {
      if (p.explanation.length > 190) console.warn(`  node "${p.fen}": explanation may not fit on a phone (${p.explanation.length} characters)`);
    }
  } catch (error) {
    failed = true;
    console.error(`${name}: ${error.message}`);
  }
}
const load = (url) => JSON.parse(readFileSync(url, 'utf8'));
for (const file of files) check(file, () => readRepertoire(load(new URL(file, dir))).positions);
check('mistakes.json', () => readMistakes(load(new URL('../mistakes.json', dir))));
if (failed) process.exit(1);
