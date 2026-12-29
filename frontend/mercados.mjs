import { writeFile } from 'node:fs/promises';
import { fetchMarkets } from '../backend/src/markets.js';

await writeFile(new URL('./public/mercados.json', import.meta.url),
  JSON.stringify(await fetchMarkets(), null, 2));
