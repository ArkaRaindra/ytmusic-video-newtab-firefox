/**
 * Karakter utama anime lewat AniList GraphQL.
 *
 * Alur:
 *   1. cari media dengan judul anime (beberapa variasi kueri, karena pencarian
 *      AniList bisa meleset untuk judul panjang),
 *   2. saring kandidat yang tahunnya sama dengan tema yang cocok, lalu pilih
 *      judul yang paling mirip (romaji/english/sinonim),
 *   3. ambil karakter ber-role MAIN beserta seiyuu Jepangnya.
 *
 * Kalau tidak ada kandidat yang cukup mirip, hasilnya kosong — lebih baik tidak
 * menampilkan apa pun daripada menampilkan karakter anime yang salah.
 */
import { normalizeText, prettyAnime, textSimilarity } from './matcher.js';

export const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
export const CHARACTER_LIMIT = 6;

/** Ambang kemiripan judul agar kandidat media diterima. */
const SIMILARITY_MIN = 0.8;
/** Jarak minimum antar permintaan (AniList membatasi ±30 permintaan/menit). */
const MIN_INTERVAL = 800;
const MAX_ATTEMPTS = 3;
const MAX_RETRY_WAIT = 60000;

const MEDIA_QUERY = `query ($search: String) {
  Page(page: 1, perPage: 10) {
    media(search: $search, type: ANIME, isAdult: false) {
      id
      title { romaji english }
      synonyms
      seasonYear
      startDate { year }
      popularity
    }
  }
}`;

const CHARACTERS_QUERY = `query ($id: Int) {
  Media(id: $id, type: ANIME) {
    id
    title { romaji english }
    characters(role: MAIN, sort: [ROLE, RELEVANCE, ID], perPage: 6) {
      edges {
        role
        voiceActors(language: JAPANESE) {
          name { full native }
        }
        node {
          id
          name { full native }
          image { large medium }
          gender
          age
          dateOfBirth { month day }
          bloodType
          description
          siteUrl
        }
      }
    }
  }
}`;

/* ------------------------------------------------------------- rate limit */

let chain = Promise.resolve();
let nextAt = 0;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Jalankan satu permintaan pada satu waktu dengan jarak minimum. */
function schedule(task) {
  const run = chain.then(async () => {
    const wait = nextAt - Date.now();
    if (wait > 0) await sleep(wait);
    nextAt = Date.now() + MIN_INTERVAL;
    return task();
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function retryAfter(value) {
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(MAX_RETRY_WAIT, seconds * 1000);
  const date = Date.parse(String(value || ''));
  if (Number.isFinite(date)) return Math.min(MAX_RETRY_WAIT, Math.max(0, date - Date.now()));
  return 5000;
}

function graphql(query, variables) {
  return schedule(async () => {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      let response;
      try {
        response = await fetch(ANILIST_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          credentials: 'omit',
          body: JSON.stringify({ query, variables }),
        });
      } catch (error) {
        if (attempt === MAX_ATTEMPTS) throw error;
        await sleep(MIN_INTERVAL * attempt);
        continue;
      }

      if (response.status === 429) {
        const wait = retryAfter(response.headers.get('Retry-After'));
        nextAt = Date.now() + wait;
        await sleep(wait);
        continue;
      }
      if (!response.ok) throw new Error(`AniList HTTP ${response.status}`);

      const payload = await response.json().catch(() => null);
      if (!payload) throw new Error('AniList: respons tidak valid');
      if (Array.isArray(payload.errors) && payload.errors.length) {
        throw new Error(payload.errors[0]?.message || 'AniList: kesalahan GraphQL');
      }
      return payload.data;
    }
    throw new Error('AniList: permintaan ditolak (429)');
  });
}

/* ---------------------------------------------------------------- mencari */

/** Variasi kueri pencarian, dari yang paling spesifik. */
function searchTerms(anime) {
  const base = String(anime || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) return [];

  const terms = [];
  const seen = new Set();
  const push = (value) => {
    const term = String(value || '')
      .replace(/\s+/g, ' ')
      .trim();
    const key = normalizeText(term);
    if (term.length < 3 || !key || seen.has(key)) return;
    seen.add(key);
    terms.push(term);
  };

  push(base);
  const main = base.split(/\s*[:：]\s*/)[0].trim();
  // "Re:Zero" jangan sampai menyisakan "Re" sebagai kata kunci.
  if (main !== base && main.length >= 5 && main.split(' ').length >= 2) push(main);

  const words = (main || base).split(' ');
  if (words.length > 5) push(words.slice(0, 5).join(' '));
  if (words.length > 4) push(words.slice(0, 4).join(' '));

  return terms;
}

/** Kemiripan judul media dengan judul anime; sinonim sedikit di bawah judul utama. */
function titleScore(media, anime) {
  let score = 0;
  for (const title of [media?.title?.romaji, media?.title?.english]) {
    if (title) score = Math.max(score, textSimilarity(anime, prettyAnime(title)));
  }
  for (const title of media?.synonyms || []) {
    if (title) score = Math.max(score, textSimilarity(anime, prettyAnime(title)) * 0.97);
  }
  return score;
}

/**
 * Pilih kandidat media dengan tahun yang sama dan judul paling mirip.
 * `year` 0 berarti tahun tidak diketahui (dari tema), jadi tidak disaring.
 */
export function pickMedia(candidates, anime, year) {
  let best = null;
  for (const media of candidates || []) {
    if (!media?.id) continue;
    const mediaYear = Number(media.seasonYear || media.startDate?.year || 0);
    if (year) {
      if (!mediaYear || mediaYear !== year) continue;
    }
    const score = titleScore(media, anime);
    const popularity = Number(media.popularity) || 0;
    if (
      !best ||
      score > best.score + 1e-9 ||
      (Math.abs(score - best.score) <= 1e-9 && popularity > best.popularity)
    ) {
      best = { media, score, popularity };
    }
  }
  if (!best || best.score < SIMILARITY_MIN) return null;
  return best.media;
}

async function findMedia(anime, year) {
  for (const term of searchTerms(anime)) {
    const data = await graphql(MEDIA_QUERY, { search: term });
    const media = pickMedia(data?.Page?.media, anime, year);
    if (media) return media;
  }
  return null;
}

/* -------------------------------------------------------------- pembersih */

const MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const GENDERS = {
  male: 'Laki-laki',
  female: 'Perempuan',
  'non-binary': 'Non-biner',
};

function formatGender(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  return GENDERS[text.toLowerCase()] || text;
}

function formatAge(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (/^\d+(?:\s*[-–~]\s*\d+)?$/.test(text)) return `${text.replace(/\s*[-~]\s*/, '–')} tahun`;
  return text;
}

function formatBirthday(dob) {
  const month = Number(dob?.month);
  const day = Number(dob?.day);
  if (!month || !day || month < 1 || month > 12) return '';
  return `${day} ${MONTHS[month - 1]}`;
}

/** Tinggi badan hanya ada di teks deskripsi (mis. "__Height:__ 160 cm"). */
export function extractHeight(description) {
  const match = String(description || '').match(
    /height\s*:?\s*_*\s*([0-9]{1,3}(?:[.,][0-9]+)?)\s*(cm|m)\b/i,
  );
  if (!match) return '';
  const value = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0) return '';
  if (match[2].toLowerCase() === 'm') return `${Math.round(value * 100)} cm`;
  return `${match[1].replace(',', '.')} cm`;
}

/**
 * Buang blok spoiler `~! ... !~`, sintaks markdown, dan potong ±`limit` karakter.
 */
export function cleanDescription(raw, limit = 300) {
  let text = String(raw || '');
  if (!text) return '';

  text = text.replace(/~![\s\S]*?!~/g, ' ');
  text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ');
  text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  text = text.replace(/<br\s*\/?>/gi, ' ');
  text = text.replace(/<\/?[a-z][^>]*>/gi, ' ');
  text = text.replace(/^\s*>\s?/gm, '');
  text = text.replace(/^\s*#{1,6}\s*/gm, '');
  text = text.replace(/^\s*[-*+]\s+/gm, '');
  text = text.replace(/(\*\*|__|~~|`)/g, '');
  text = text.replace(/[*_]/g, '');
  text = text.replace(/\s+/g, ' ').trim();

  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const space = cut.lastIndexOf(' ');
  const trimmed = space > limit * 0.6 ? cut.slice(0, space) : cut;
  return `${trimmed.replace(/[\s,;:.\-–—]+$/, '')}…`;
}

function toCharacter(edge) {
  const node = edge?.node;
  if (!node?.id) return null;

  const name = String(node.name?.full || node.name?.native || '').trim();
  if (!name) return null;

  const nativeName = String(node.name?.native || '').trim();
  const voice = Array.isArray(edge.voiceActors) ? edge.voiceActors[0] : null;
  const description = String(node.description || '');

  return {
    id: node.id,
    name,
    nativeName: nativeName && nativeName !== name ? nativeName : '',
    image: node.image?.large || node.image?.medium || '',
    gender: formatGender(node.gender),
    age: formatAge(node.age),
    birthday: formatBirthday(node.dateOfBirth),
    bloodType: String(node.bloodType || '').trim(),
    height: extractHeight(description),
    voiceActor: String(voice?.name?.full || '').trim(),
    voiceActorNative: String(voice?.name?.native || '').trim(),
    description: cleanDescription(description),
    siteUrl: /^https:\/\/anilist\.co\//.test(node.siteUrl || '') ? node.siteUrl : '',
  };
}

/* ------------------------------------------------------------------ publik */

const inflight = new Map();

async function resolveCharacters(anime, year) {
  const media = await findMedia(anime, year);
  if (!media) return [];
  const data = await graphql(CHARACTERS_QUERY, { id: media.id });
  const edges = data?.Media?.characters?.edges || [];
  return edges
    .map(toCharacter)
    .filter(Boolean)
    .slice(0, CHARACTER_LIMIT);
}

/** Ambil karakter utama untuk `match` ({ anime, year }). Hasil bisa kosong. */
export function getCharacters(match) {
  const anime = String(match?.anime || '').trim();
  if (!anime) return Promise.resolve([]);
  const year = Number(match?.year) || 0;
  const key = `${normalizeText(anime)}|${year}`;

  const running = inflight.get(key);
  if (running) return running;

  const task = resolveCharacters(anime, year).finally(() => inflight.delete(key));
  inflight.set(key, task);
  return task;
}
