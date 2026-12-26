// Runs before every build, so a broken repertoire file fails the deploy
// instead of reaching the phone.
import { readdirSync, readFileSync } from 'node:fs';
import { readRepertoire } from '../src/schema.js';

const dir = new URL('../content/repertoire/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
if (!files.length) console.warn('content/repertoire/ is empty: building with the PLACEHOLDER fixture.');

let failed = false;
for (const file of files) {
  try {
    const positions = readRepertoire(file.replace('.json', ''), JSON.parse(readFileSync(new URL(file, dir), 'utf8')));
    console.log(`${file}: ${positions.length} positions`);
    for (const p of positions) {
      if (p.explanation.length > 110) console.warn(`  node "${p.nodeId}": explanation may not fit on a phone (${p.explanation.length} characters)`);
    }
  } catch (error) {
    failed = true;
    console.error(`${file}: ${error.message}`);
  }
}
if (failed) process.exit(1);
