/**
 * Membuat paket .zip siap unggah ke addons.mozilla.org (AMO).
 * Jalankan: npm run package  ->  dist/ytmusic-video-newtab-firefox-<versi>.zip
 *
 * Zip dibuat tanpa dependensi eksternal (deflate via node:zlib).
 */
import { deflateRawSync } from 'node:zlib';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));

// Yang ikut dikemas: hanya berkas yang dibutuhkan add-on.
const INCLUDE_FILES = ['manifest.json', 'newtab.html', 'README.md'];
const INCLUDE_DIRS = ['src', 'icons'];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(relative(root, full).split(sep).join('/'));
  }
  return out;
}

function buildZip(files) {
  const chunks = [];
  const central = [];
  let offset = 0;

  for (const name of files) {
    const data = readFileSync(join(root, name));
    const nameBuffer = Buffer.from(name, 'utf8');
    const deflated = deflateRawSync(data, { level: 9 });
    const useDeflate = deflated.length < data.length;
    const body = useDeflate ? deflated : data;
    const method = useDeflate ? 8 : 0;
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // versi minimum
    local.writeUInt16LE(0x0800, 6); // nama file UTF-8
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0, 10); // jam
    local.writeUInt16LE(0x21, 12); // tanggal: 1980-01-01
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuffer.length, 26);
    local.writeUInt16LE(0, 28);
    chunks.push(local, nameBuffer, body);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4); // dibuat oleh
    entry.writeUInt16LE(20, 6); // versi minimum
    entry.writeUInt16LE(0x0800, 8);
    entry.writeUInt16LE(method, 10);
    entry.writeUInt16LE(0, 12);
    entry.writeUInt16LE(0x21, 14);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(body.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(nameBuffer.length, 28);
    entry.writeUInt32LE(0, 30); // extra + komentar
    entry.writeUInt32LE(0, 34); // disk
    entry.writeUInt32LE(0, 38); // atribut
    entry.writeUInt32LE(offset, 42);
    central.push(entry, nameBuffer);

    offset += local.length + nameBuffer.length + body.length;
  }

  const centralBuffer = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuffer.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...chunks, centralBuffer, end]);
}

const files = [
  ...INCLUDE_FILES,
  ...INCLUDE_DIRS.flatMap((dir) => walk(join(root, dir))),
].sort();

const distDir = join(root, 'dist');
mkdirSync(distDir, { recursive: true });
const target = join(distDir, `ytmusic-video-newtab-firefox-${manifest.version}.zip`);
writeFileSync(target, buildZip(files));

console.log(`✓ ${files.length} berkas dikemas`);
for (const file of files) console.log('  ', file);
console.log('→', target);
