/**
 * Pemeriksaan ringan: manifest Firefox valid, file yang dirujuk ada, dan semua
 * JS lolos parse. Jalankan: npm run check
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];

function fail(message) {
  errors.push(message);
  console.error('✗', message);
}

// Manifest
let manifest;
try {
  manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
  console.log('✓ manifest.json valid (v' + manifest.version + ')');
} catch (error) {
  fail('manifest.json tidak valid: ' + error.message);
}

if (manifest) {
  const referenced = new Set([
    ...(manifest.background?.scripts || []),
    manifest.background?.page,
    manifest.chrome_url_overrides?.newtab,
    'newtab.html',
    'src/newtab.css',
    ...Object.values(manifest.icons || {}),
    ...(manifest.content_scripts || []).flatMap((entry) => entry.js || []),
  ]);
  for (const file of referenced) {
    if (!file) continue;
    if (!existsSync(join(root, file))) fail('file tidak ditemukan: ' + file);
  }
  if (referenced.size) console.log('✓ file manifest ditemukan');

  // Kekhasan Firefox: service worker MV3 belum didukung, harus event page.
  if (!manifest.background?.scripts?.length) {
    fail('manifest.background.scripts wajib ada untuk Firefox (event page)');
  }
  if (manifest.background?.service_worker) {
    fail('manifest.background.service_worker tidak didukung Firefox');
  }
  if (!manifest.browser_specific_settings?.gecko?.id) {
    fail('browser_specific_settings.gecko.id wajib ada untuk Firefox');
  }
  if (manifest.manifest_version !== 3) {
    fail('manifest_version harus 3');
  }
}

// JavaScript
const sources = [
  'src/background.js',
  'src/content.js',
  'src/ext.js',
  'src/matcher.js',
  'src/characters.js',
  'src/api.js',
  'src/settings.js',
  'src/preview.js',
  'src/newtab.js',
  'scripts/make-icons.js',
  'scripts/serve.js',
  'scripts/package.js',
];
for (const file of sources) {
  try {
    execFileSync(process.execPath, ['--check', join(root, file)], { stdio: 'pipe' });
    console.log('✓ sintaks', file);
  } catch (error) {
    fail('sintaks ' + file + ': ' + (error.stderr?.toString() || error.message));
  }
}

if (errors.length) {
  console.error(`\n${errors.length} masalah ditemukan.`);
  process.exit(1);
}
console.log('\nSemua pemeriksaan lolos.');
