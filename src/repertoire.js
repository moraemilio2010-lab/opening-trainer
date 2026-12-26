import { readRepertoire } from './schema.js';

const own = import.meta.glob('/content/repertoire/*.json', { eager: true, import: 'default' });
const fixture = import.meta.glob('/content/fixtures/*.json', { eager: true, import: 'default' });

// The fixture is used only while content/repertoire/ is empty.
const files = Object.keys(own).length ? own : fixture;

export const positions = Object.entries(files).flatMap(([path, data]) =>
  readRepertoire(path.split('/').pop().replace('.json', ''), data),
);
