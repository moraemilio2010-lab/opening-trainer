import { readRepertoire } from './schema.js';

const own = import.meta.glob('/content/repertoire/*.json', { eager: true, import: 'default' });
const fixture = import.meta.glob('/content/fixtures/*.json', { eager: true, import: 'default' });

// The fixture is used only while content/repertoire/ is empty.
export const repertoires = Object.values(Object.keys(own).length ? own : fixture).map(readRepertoire);

export const positions = repertoires.flatMap((r) => r.positions);
