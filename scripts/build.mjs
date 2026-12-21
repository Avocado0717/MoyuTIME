import { cp, mkdir, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const siteFiles = [
  'index.html',
  'style.css',
  'game.js',
  'game-leaderboard.js',
  'language.js',
  'play-count.js',
  'home-recommendations.js',
  'catalog-game-counts.js',
  'game-registry.json',
  'casual',
  'daily',
];

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await Promise.all(siteFiles.map(file => cp(new URL(file, root), new URL(file, output), { recursive: true })));
