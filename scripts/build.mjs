import { cp, mkdir, rm } from 'node:fs/promises';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import questions from '../server/data/onepiece-questions.json' with { type: 'json' };

const root = new URL('../', import.meta.url);
const rootPath = fileURLToPath(root);
const output = new URL('dist/', root);
const siteFiles = [
  'index.html',
  'style.css',
  'game.js',
  'game-leaderboard.js',
  'language.js',
  'site-drawer.js',
  'play-count.js',
  'home-recommendations.js',
  'catalog-game-counts.js',
  'game-registry.json',
  'about',
  'shared',
  'casual',
  'daily',
  'world',
];

// Retired games excluded from published dist/ output.
const excludedPaths = new Set([
  'casual/elevator',
  'casual/paper',
  'casual/circle',
  'casual/fish',
  'casual/betel',
  'casual/order',
  'casual/progress',
  'casual/beach',
  'daily/undercover',
  'daily/eyeball',
  'daily/bubble',
  'daily/odd-color',
]);

function shouldInclude(src) {
  const rel = relative(rootPath, src).replace(/\\/g, '/');
  for (const prefix of excludedPaths) {
    if (rel === prefix || rel.startsWith(`${prefix}/`)) return false;
  }
  return true;
}

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await Promise.all(siteFiles.map(file => cp(new URL(file, root), new URL(file, output), {
  recursive: true,
  filter: shouldInclude,
})));

// Only publish images used by the live bank. Drafts and answer keys stay private.
const images = new Set(questions.map(q => q.image).filter(Boolean));
await Promise.all([...images].map(path => {
  if (!/^\/quiz-screenshots\/\d+\.webp$/.test(path)) throw new Error(`Invalid quiz image: ${path}`);
  return cp(new URL(path.slice(1), root), new URL(path.slice(1), output));
}));
