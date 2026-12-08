import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const CATALOG_PATH = join(dirname(fileURLToPath(import.meta.url)), 'catalog/persona-catalog-v6.json');
export const V6_CATALOG = JSON.parse(readFileSync(CATALOG_PATH, 'utf8'));
