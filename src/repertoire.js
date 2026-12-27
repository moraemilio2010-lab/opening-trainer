import mined from '../content/mistakes.json';
import { readMistakes } from './mistakes.js';
import { readRepertoire } from './schema.js';

// Adding an opening means adding a file here, nothing else.
const files = import.meta.glob('/content/repertoire/*.json', { eager: true, import: 'default' });

export const repertoires = Object.values(files).map(readRepertoire);

export const positions = repertoires.flatMap((r) => r.positions);

export const mistakes = readMistakes(mined);
