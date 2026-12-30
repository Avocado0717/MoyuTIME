import { copyFile } from 'node:fs/promises';
import './build.mjs';

await copyFile(new URL('../cloudflare/_routes.json', import.meta.url), new URL('../dist/_routes.json', import.meta.url));
