/**
 * Background (Firefox: event page, bukan service worker).
 *
 * Menyimpan state pemutar YouTube Music, melakukan resolusi lagu -> tema anime
 * (dengan cache), dan membuka halaman pemutar dari ikon toolbar.
 */
import { ext, REQUIRED_ORIGINS } from './ext.js';
import { getCharacters } from './characters.js';
import {
  fetchArtistIndex,
  normalizeText,
  resolveMatches,
  searchLibrary,
  trackKey,
} from './matcher.js';

const YTM_URL_PATTERN = 'https://music.youtube.com/*';
const SESSION_STATE = 'ytmState';
const CACHE_KEY = 'themeCache';
const CACHE_VERSION = 2;
const PINS_KEY = 'pins';
const INDEX_KEY = 'artistIndex';
const CHARACTER_CACHE_KEY = 'characterCache';
const PAGE_FILE = 'newtab.html';
const PAGE_URL = ext.runtime.getURL(PAGE_FILE);

const DAY = 24 * 60 * 60 * 1000;
const CACHE_TTL = 45 * DAY;
const EMPTY_TTL = 3 * DAY;
const INDEX_TTL = 7 * DAY;
const CHARACTER_TTL = 30 * DAY;
const CHARACTER_EMPTY_TTL = 3 * DAY;
const CHARACTER_CACHE_MAX = 100;

let currentState = null;
let indexPromise = null;
const characterInflight = new Map();

/* ------------------------------------------------------------------ state */

function loadState() {
  if (currentState) return Promise.resolve(currentState);
  return ext.storage.session.get(SESSION_STATE).then((result) => {
    currentState = result[SESSION_STATE] || null;
    return currentState;
  });
}

async function saveState(state) {
  currentState = state;
  await ext.storage.session.set({ [SESSION_STATE]: state });
}

async function clearState() {
  currentState = null;
  await ext.storage.session.remove(SESSION_STATE);
}

function broadcast(message) {
  try {
    const pending = ext.runtime.sendMessage(message);
    if (pending && typeof pending.catch === 'function') pending.catch(() => {});
  } catch {
    /* tidak ada penerima */
  }
}

/* --------------------------------------------------------------- fetching */

async function getArtistIndex() {
  const stored = await ext.storage.local.get(INDEX_KEY);
  const cached = stored[INDEX_KEY];
  if (cached && Array.isArray(cached.list) && Date.now() - cached.at < INDEX_TTL) {
    return cached.list;
  }
  if (!indexPromise) {
    indexPromise = fetchArtistIndex()
      .then(async (list) => {
        await ext.storage.local.set({ [INDEX_KEY]: { at: Date.now(), list } });
        return list;
      })
      .finally(() => {
        indexPromise = null;
      });
  }
  try {
    return await indexPromise;
  } catch {
    return cached?.list || [];
  }
}

function trimCache(cache, max = 400) {
  const keys = Object.keys(cache);
  if (keys.length <= max) return;
  keys
    .sort((a, b) => (cache[a]?.at || 0) - (cache[b]?.at || 0))
    .slice(0, keys.length - max)
    .forEach((key) => delete cache[key]);
}

/* --------------------------------------------------------------- messaging */

async function pingTab(tabId) {
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), 1500));
  const request = ext.tabs
    .sendMessage(tabId, { type: 'GET_TRACK' })
    .catch(() => null);
  return Promise.race([request, timeout]);
}

async function injectContentScript(tabId) {
  try {
    await ext.scripting.executeScript({
      target: { tabId },
      files: ['src/content.js'],
    });
  } catch {
    /* izin situs belum diberikan, tab belum siap, dsb. */
  }
}

async function pingTabs() {
  let tabs = [];
  try {
    tabs = await ext.tabs.query({ url: YTM_URL_PATTERN });
  } catch {
    return { track: currentState, hasTab: Boolean(currentState) };
  }
  if (!tabs.length) {
    if (currentState) {
      await clearState();
      broadcast({ type: 'TRACK', track: null });
    }
    return { track: null, hasTab: false };
  }

  const results = await Promise.all(
    tabs.map(async (tab) => ({ tab, state: await pingTab(tab.id) })),
  );
  const hit = results.find((entry) => entry.state && entry.state.title);

  if (!hit) {
    await Promise.all(
      results.filter((entry) => !entry.state).map((entry) => injectContentScript(entry.tab.id)),
    );
    // Coba sekali lagi setelah injeksi (tab lama dari sebelum ekstensi dipasang).
    for (const entry of results.filter((result) => !result.state)) {
      const state = await pingTab(entry.tab.id);
      if (state && state.title) {
        await saveState({ ...state, tabId: entry.tab.id, receivedAt: Date.now() });
        broadcast({ type: 'TRACK', track: currentState });
        return { track: currentState, hasTab: true };
      }
    }
    return { track: currentState, hasTab: true };
  }

  const next = { ...hit.state, tabId: hit.tab.id, receivedAt: Date.now() };
  const changed =
    !currentState ||
    currentState.title !== next.title ||
    currentState.artist !== next.artist ||
    currentState.playing !== next.playing;
  await saveState(next);
  if (changed) broadcast({ type: 'TRACK', track: next });
  return { track: next, hasTab: true };
}

async function ensureFresh(force = false) {
  const state = await loadState();
  if (!force && state && Date.now() - (state.receivedAt || 0) < 2000) {
    return { track: state, hasTab: true };
  }
  return pingTabs();
}

/* ------------------------------------------------------------------ resolve */

async function resolveTrack(track) {
  const key = trackKey(track);
  if (!key || key === '|') return { matches: [], pinned: false };

  const [pinStore, cacheStore] = await Promise.all([
    ext.storage.local.get(PINS_KEY),
    ext.storage.local.get(CACHE_KEY),
  ]);
  const pins = pinStore[PINS_KEY] || {};
  if (pins[key]) return { matches: [pins[key]], pinned: true };

  const cache = cacheStore[CACHE_KEY] || {};
  const entry = cache[key];
  if (entry && entry.v === CACHE_VERSION) {
    const ttl = entry.matches?.length ? CACHE_TTL : EMPTY_TTL;
    if (Date.now() - entry.at < ttl) {
      return { matches: entry.matches, pinned: false, cached: true };
    }
  }

  const artistIndex = await getArtistIndex();
  const matches = await resolveMatches(track, artistIndex);

  cache[key] = { v: CACHE_VERSION, at: Date.now(), matches };
  trimCache(cache);
  await ext.storage.local.set({ [CACHE_KEY]: cache });
  return { matches, pinned: false };
}

async function pinMatch(track, match) {
  const key = trackKey(track);
  if (!key || !match) return { ok: false };
  const [pinStore, cacheStore] = await Promise.all([
    ext.storage.local.get(PINS_KEY),
    ext.storage.local.get(CACHE_KEY),
  ]);
  const pins = pinStore[PINS_KEY] || {};
  pins[key] = match;
  const cache = cacheStore[CACHE_KEY] || {};
  cache[key] = { at: Date.now(), matches: [match] };
  trimCache(cache);
  await ext.storage.local.set({ [PINS_KEY]: pins, [CACHE_KEY]: cache });
  return { ok: true };
}

async function unpinMatch(track) {
  const key = trackKey(track);
  const [pinStore, cacheStore] = await Promise.all([
    ext.storage.local.get(PINS_KEY),
    ext.storage.local.get(CACHE_KEY),
  ]);
  const pins = pinStore[PINS_KEY] || {};
  delete pins[key];
  const cache = cacheStore[CACHE_KEY] || {};
  delete cache[key];
  await ext.storage.local.set({ [PINS_KEY]: pins, [CACHE_KEY]: cache });
  return { ok: true };
}

async function manualSearch(query) {
  const artistIndex = await getArtistIndex().catch(() => []);
  const groups = await searchLibrary(query, artistIndex);
  return groups;
}

/* --------------------------------------------------------------- characters */

function characterCacheKey(match) {
  return `${normalizeText(match?.anime)}|${Number(match?.year) || 0}`;
}

async function resolveCharacters(match) {
  const anime = String(match?.anime || '').trim();
  if (!anime) return { characters: [] };

  const key = characterCacheKey(match);
  const stored = (await ext.storage.local.get(CHARACTER_CACHE_KEY))[CHARACTER_CACHE_KEY] || {};
  const entry = stored[key];
  if (entry) {
    const ttl = entry.characters?.length ? CHARACTER_TTL : CHARACTER_EMPTY_TTL;
    if (Date.now() - (entry.at || 0) < ttl) {
      return { characters: entry.characters || [] };
    }
  }

  // Satu permintaan per anime+tahun; permintaan yang sama menunggu hasil yang sama.
  const running = characterInflight.get(key);
  if (running) return running;

  const task = getCharacters(match)
    .then(async (characters) => {
      const latest = (await ext.storage.local.get(CHARACTER_CACHE_KEY))[CHARACTER_CACHE_KEY] || {};
      latest[key] = { at: Date.now(), characters };
      trimCache(latest, CHARACTER_CACHE_MAX);
      await ext.storage.local.set({ [CHARACTER_CACHE_KEY]: latest });
      return { characters };
    })
    .finally(() => {
      characterInflight.delete(key);
    });
  characterInflight.set(key, task);
  return task;
}

/* ---------------------------------------------------------------- listeners */

ext.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const type = message?.type;
  if (!type) return false;

  (async () => {
    try {
      switch (type) {
        case 'YTM_STATE': {
          const previous = await loadState();
          const next = {
            ...message.state,
            tabId: sender?.tab?.id,
            receivedAt: Date.now(),
          };
          await saveState(next);
          const changed =
            !previous ||
            previous.title !== next.title ||
            previous.artist !== next.artist ||
            previous.playing !== next.playing;
          if (changed) broadcast({ type: 'TRACK', track: next });
          sendResponse({ ok: true });
          break;
        }
        case 'GET_STATE': {
          sendResponse(await ensureFresh(message.force));
          break;
        }
        case 'RESOLVE': {
          sendResponse(await resolveTrack(message.track));
          break;
        }
        case 'SEARCH': {
          sendResponse({ groups: await manualSearch(message.query) });
          break;
        }
        case 'PIN': {
          sendResponse(await pinMatch(message.track, message.match));
          break;
        }
        case 'UNPIN': {
          sendResponse(await unpinMatch(message.track));
          break;
        }
        case 'CHARACTERS': {
          sendResponse(await resolveCharacters(message.match));
          break;
        }
        case 'CLEAR_CACHE': {
          await ext.storage.local.remove([CACHE_KEY, CHARACTER_CACHE_KEY]);
          sendResponse({ ok: true });
          break;
        }
        default:
          sendResponse({ error: 'Unknown message' });
      }
    } catch (error) {
      sendResponse({ error: error?.message || String(error) });
    }
  })();

  return true;
});

ext.tabs.onRemoved.addListener(async (tabId) => {
  const state = await loadState();
  if (!state || state.tabId !== tabId) return;
  let tabs = [];
  try {
    tabs = await ext.tabs.query({ url: YTM_URL_PATTERN });
  } catch {
    return;
  }
  if (!tabs.length) {
    await clearState();
    broadcast({ type: 'TRACK', track: null });
  }
});

ext.runtime.onInstalled.addListener(() => {
  // Tab YouTube Music yang sudah terbuka sebelum ekstensi dipasang.
  ext.tabs
    .query({ url: YTM_URL_PATTERN })
    .then((tabs) => tabs.forEach((tab) => injectContentScript(tab.id)))
    .catch(() => {});
});

/**
 * Firefox memperlakukan host permission sebagai izin yang bisa dicabut. Sejak
 * Firefox 127 izin ini sudah diminta saat pemasangan, tetapi kalau pengguna
 * mencabutnya content script tidak akan jalan — jadi minta ulang saat ikon
 * diklik (masih di dalam handler klik = user gesture).
 */
function requestHostAccess() {
  return ext.permissions
    .contains({ origins: REQUIRED_ORIGINS })
    .then((granted) => (granted ? true : ext.permissions.request({ origins: REQUIRED_ORIGINS })))
    .catch(() => false);
}

async function findPlayerTab() {
  try {
    const pages = await ext.tabs.query({ url: `${PAGE_URL}*` });
    return pages[0] || null;
  } catch {
    /* fallback: sapu semua tab */
  }
  try {
    const all = await ext.tabs.query({});
    return all.find((tab) => typeof tab.url === 'string' && tab.url.startsWith(PAGE_URL)) || null;
  } catch {
    return null;
  }
}

async function openPage() {
  let tab = await findPlayerTab();

  // Pakai kembali tab pemutar yang sudah terbuka supaya klik ikon tidak
  // menumpuk banyak tab.
  if (tab?.id != null) {
    try {
      await ext.tabs.update(tab.id, { active: true });
    } catch {
      tab = null;
    }
    if (tab?.windowId != null) {
      await ext.windows.update(tab.windowId, { focused: true }).catch(() => {});
    }
  }

  if (!tab) tab = await ext.tabs.create({ url: PAGE_URL });

  if (tab?.windowId == null) return;
  const stored = await ext.storage.local.get('settings');
  if (!stored.settings?.fullscreen) return;
  await ext.windows.update(tab.windowId, { state: 'fullscreen' }).catch(() => {});
}

ext.action.onClicked.addListener(() => {
  requestHostAccess()
    .catch(() => false)
    .then(() => openPage())
    .catch(() => {});
});
