import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import questions from '../server/data/onepiece-questions.json' with { type: 'json' };

const root = new URL('../', import.meta.url);
const rootPath = fileURLToPath(root);
const output = new URL('dist/', root);
const outputPath = fileURLToPath(output);
const siteFiles = [
  'index.html',
  '404.html',
  'og-card.jpg',
  'robots.txt',
  'sitemap.xml',
  'llms.txt',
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

// Collect all files in dist/ so we can inject content-hash query strings into
// local CSS/JS/MJS references and prevent Cloudflare CDN stale-asset mismatches.
async function walkFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...await walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

async function fileExists(absPath) {
  try {
    const info = await stat(absPath);
    return info.isFile();
  } catch {
    return false;
  }
}

function isLocalAsset(spec) {
  if (!spec) return false;
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(spec)) return false;
  return true;
}

function resolveDistTarget(fromFile, spec) {
  if (!isLocalAsset(spec)) return null;
  const target = spec.startsWith('/')
    ? resolve(outputPath, spec.slice(1))
    : resolve(dirname(fromFile), spec);
  const rel = relative(outputPath, target);
  if (rel.startsWith('..')) return null;
  return target;
}

const hashCache = new Map();
const visiting = new Set();

function shortHash(bufferOrString) {
  return createHash('sha256').update(bufferOrString).digest('hex').slice(0, 8);
}

async function rewriteAsync(text, regex, replacer) {
  let result = '';
  let lastIndex = 0;
  for (const match of text.matchAll(regex)) {
    result += text.slice(lastIndex, match.index);
    result += await replacer(match);
    lastIndex = match.index + match[0].length;
  }
  result += text.slice(lastIndex);
  return result;
}

async function fingerprintFile(absPath) {
  if (hashCache.has(absPath)) return hashCache.get(absPath);
  if (visiting.has(absPath)) {
    const raw = await readFile(absPath);
    return shortHash(raw);
  }
  visiting.add(absPath);

  const ext = extname(absPath).toLowerCase();
  if (ext !== '.html' && ext !== '.css' && ext !== '.js' && ext !== '.mjs') {
    const raw = await readFile(absPath);
    const digest = shortHash(raw);
    hashCache.set(absPath, digest);
    visiting.delete(absPath);
    return digest;
  }

  let content = await readFile(absPath, 'utf8');
  const original = content;

  if (ext === '.js' || ext === '.mjs') {
    content = await rewriteAsync(
      content,
      /(\b(?:import|export)\b[^'"\n;]*?\bfrom\s*|\bimport\s*)(['"])(\.\.?\/[^'"?#]+\.(?:m?js))(?:\?[^'"#]*)?\2/g,
      async (match) => {
        const [, prefix, quote, spec] = match;
        const target = resolveDistTarget(absPath, spec);
        if (!target || !(await fileExists(target))) return match[0];
        const digest = await fingerprintFile(target);
        return `${prefix}${quote}${spec}?v=${digest}${quote}`;
      },
    );
  } else if (ext === '.css') {
    content = await rewriteAsync(
      content,
      /(@import\s+(?:url\(\s*)?['"])([^'"?#)]+\.css)(?:\?[^'"#)]*)?(['"])/g,
      async (match) => {
        const [, prefix, spec, suffix] = match;
        const target = resolveDistTarget(absPath, spec);
        if (!target || !(await fileExists(target))) return match[0];
        const digest = await fingerprintFile(target);
        return `${prefix}${spec}?v=${digest}${suffix}`;
      },
    );
  } else if (ext === '.html') {
    content = await rewriteAsync(
      content,
      /<link\b[^>]*\bhref=(["'])([^"'?#]+\.css)((?:\?[^"'#]*)?)\1[^>]*>/gi,
      async (match) => {
        const [tag, quote, spec, existingQuery] = match;
        const target = resolveDistTarget(absPath, spec);
        if (!target || !(await fileExists(target))) return tag;
        const digest = await fingerprintFile(target);
        return tag.replace(`href=${quote}${spec}${existingQuery}${quote}`, `href=${quote}${spec}?v=${digest}${quote}`);
      },
    );
    content = await rewriteAsync(
      content,
      /<script\b[^>]*\bsrc=(["'])([^"'?#]+\.(?:m?js))((?:\?[^"'#]*)?)\1[^>]*>/gi,
      async (match) => {
        const [tag, quote, spec, existingQuery] = match;
        const target = resolveDistTarget(absPath, spec);
        if (!target || !(await fileExists(target))) return tag;
        const digest = await fingerprintFile(target);
        return tag.replace(`src=${quote}${spec}${existingQuery}${quote}`, `src=${quote}${spec}?v=${digest}${quote}`);
      },
    );
  }

  if (content !== original) {
    await writeFile(absPath, content, 'utf8');
  }

  const digest = shortHash(content);
  hashCache.set(absPath, digest);
  visiting.delete(absPath);
  return digest;
}

const distFiles = await walkFiles(outputPath);
for (const file of distFiles) {
  if (extname(file).toLowerCase() === '.html') {
    await fingerprintFile(file);
  }
}

await writeFile(
  new URL('_headers', output),
  '/game-registry.json\n  Cache-Control: public, max-age=0, must-revalidate\n',
  'utf8',
);
