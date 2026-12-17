import { createApi } from './api.js';
import { normalizeText, trackKey } from './matcher.js';

const $ = (id) => document.getElementById(id);
const PAGE_TITLE = 'YTMusic Video';

const els = {
  art: $('artLayer'),
  videoA: $('videoA'),
  videoB: $('videoB'),
  clock: $('clock'),
  date: $('date'),
  idleCard: $('idleCard'),
  idleHint: $('idleHint'),
  cover: $('cover'),
  coverImg: $('coverImg'),
  statusText: $('statusText'),
  eyebrow: document.querySelector('.eyebrow'),
  trackTitle: $('trackTitle'),
  trackArtist: $('trackArtist'),
  badges: $('badges'),
  progress: $('progress'),
  progressFill: $('progressFill'),
  toast: $('toast'),
  btnVideo: $('btnVideo'),
  btnSearch: $('btnSearch'),
  btnFullscreen: $('btnFullscreen'),
  btnSettings: $('btnSettings'),
  btnOpenMusic: $('btnOpenMusic'),
  btnIdleSearch: $('btnIdleSearch'),
  searchDialog: $('searchDialog'),
  searchForm: $('searchForm'),
  searchInput: $('searchInput'),
  searchResults: $('searchResults'),
  searchSpinner: $('searchSpinner'),
  searchHint: $('searchHint'),
  settingsDialog: $('settingsDialog'),
  setVideo: $('setVideo'),
  setPause: $('setPause'),
  setClock: $('setClock'),
  setFit: $('setFit'),
  setFullscreen: $('setFullscreen'),
  setDim: $('setDim'),
  setBlur: $('setBlur'),
  dimLabel: $('dimLabel'),
  blurLabel: $('blurLabel'),
  btnResetOverride: $('btnResetOverride'),
  btnClearCache: $('btnClearCache'),
  cast: $('cast'),
  characterDialog: $('characterDialog'),
  characterPhoto: $('characterPhoto'),
  characterName: $('characterName'),
  characterNative: $('characterNative'),
  characterAnime: $('characterAnime'),
  characterFacts: $('characterFacts'),
  characterDesc: $('characterDesc'),
  characterLink: $('characterLink'),
  characterNav: $('characterNav'),
  characterCount: $('characterCount'),
  btnCharacterClose: $('btnCharacterClose'),
  btnCharacterPrev: $('btnCharacterPrev'),
  btnCharacterNext: $('btnCharacterNext'),
};

const api = await createApi();
let settings = await api.getSettings();

let track = null;
let match = null;
let matches = [];
let matchIndex = 0;
let pinned = false;
let generation = 0;
let videoToken = 0;
let currentUrl = '';
let activeVideo = els.videoA;
let idleVideo = els.videoB;
let statusOverride = '';
let hasTab = true;
let toastTimer = null;
let searchTimer = null;
let searchToken = 0;
let saveTimer = null;
let characters = [];
let characterKey = '';
let characterToken = 0;
let cardIndex = -1;

/* ------------------------------------------------------------------ format */

function prettyType(type) {
  return String(type || '')
    .replace(/([A-Za-z]+)(\d+)/g, '$1 $2')
    .replace(/(\d)\s*(v\d)/gi, '$1 $2')
    .toUpperCase();
}

function isEd(type) {
  return /^ed/i.test(String(type || ''));
}

function coverUrl(url) {
  if (!url) return '';
  return url.replace(/=w\d+-h\d+/, '=w544-h544').replace(/=s\d+(-c)?$/, '=s544');
}

function escapeQuote(value) {
  return String(value).replace(/["\\]/g, '\\$&');
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 3200);
}

/* ---------------------------------------------------------------- playback */

function renderStatus() {
  const playing = Boolean(track?.playing);
  els.statusText.textContent = statusOverride || (playing ? 'Sedang diputar' : 'Dijeda');
  els.eyebrow.classList.toggle('paused', !playing && !statusOverride);
}

function renderTrack() {
  if (!track) return;
  els.trackTitle.textContent = track.title || 'Tanpa judul';
  els.trackArtist.textContent = track.artist || track.album || 'Artis tidak diketahui';

  const art = coverUrl(track.artwork);
  if (art) {
    els.coverImg.src = art;
    els.cover.hidden = false;
    els.art.style.setProperty('--art', `url("${escapeQuote(art)}")`);
  } else {
    els.coverImg.removeAttribute('src');
    els.cover.hidden = true;
  }

  renderStatus();
  document.title = track.title ? `${track.title} · ${track.artist || 'YouTube Music'}` : PAGE_TITLE;
}

function updateProgress() {
  if (!track || !track.duration) {
    els.progress.hidden = true;
    return;
  }
  const elapsed = track.playing ? (Date.now() - (track.receivedAt || Date.now())) / 1000 : 0;
  const ratio = Math.min(1, Math.max(0, ((track.position || 0) + elapsed) / track.duration));
  els.progress.hidden = false;
  els.progressFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
}

function syncPlayback() {
  if (!match || !activeVideo.getAttribute('src')) return;
  if (document.hidden) {
    activeVideo.pause();
    return;
  }
  const shouldPlay = settings.video && (track?.playing || !settings.pauseWithMusic);
  if (shouldPlay) {
    document.body.classList.remove('no-video');
    activeVideo.classList.add('active');
    activeVideo.play().catch(() => {});
  } else {
    activeVideo.pause();
  }
}

function showArtwork() {
  videoToken += 1;
  currentUrl = '';
  els.videoA.pause();
  els.videoB.pause();
  els.videoA.classList.remove('active');
  els.videoB.classList.remove('active');
  if (track?.artwork) {
    els.art.classList.add('show');
  } else {
    els.art.classList.remove('show');
  }
  document.body.classList.add('no-video');
}

function prepareVideo(player, url) {
  return new Promise((resolve, reject) => {
    let settled = false;

    function finish(error) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      player.removeEventListener('loadeddata', onReady);
      player.removeEventListener('canplay', onReady);
      player.removeEventListener('error', onError);
      if (error) reject(error);
      else resolve();
    }

    const timer = setTimeout(() => {
      // Jaringan lambat: tampilkan saja kalau sudah ada frame/data.
      if (player.readyState >= 1) finish();
      else finish(new Error('timeout'));
    }, 10000);

    function onReady() {
      finish();
    }

    function onError() {
      finish(new Error('video-error'));
    }

    player.addEventListener('loadeddata', onReady, { once: true });
    player.addEventListener('canplay', onReady, { once: true });
    player.addEventListener('error', onError, { once: true });
    player.src = url;
    player.load();
  });
}

async function loadVideo(url, token) {
  const gen = generation;
  const player = idleVideo;
  statusOverride = 'Memuat video…';
  renderStatus();
  try {
    await prepareVideo(player, url);
    if (gen !== generation || token !== videoToken) return;

    player.currentTime = 0;
    player.muted = true;
    await player.play().catch(() => {});

    const old = activeVideo;
    activeVideo = player;
    idleVideo = old;
    player.classList.add('active');
    currentUrl = url;
    document.body.classList.remove('no-video');
    els.art.classList.remove('show');
    statusOverride = '';
    renderStatus();
    syncPlayback();

    setTimeout(() => {
      if (old === activeVideo) return;
      old.classList.remove('active');
      old.pause();
      old.removeAttribute('src');
      old.load();
    }, 950);
  } catch {
    if (gen !== generation || token !== videoToken) return;
    statusOverride = '';
    renderStatus();
    if (matchIndex + 1 < matches.length) {
      matchIndex += 1;
      applyMatch(matches[matchIndex]);
    } else {
      showArtwork();
      showToast('Video tema tidak bisa dimuat — menampilkan sampul.');
    }
  }
}

function renderMatchBadge(theme) {
  const fragment = document.createDocumentFragment();

  const badge = document.createElement('div');
  badge.className = 'badge';
  badge.dataset.kind = isEd(theme.themeType) ? 'ed' : 'op';
  badge.title = `${theme.anime} — ${theme.themeName} (${theme.themeType})`;

  const type = document.createElement('span');
  type.className = 'type';
  type.textContent = prettyType(theme.themeType) || 'TEMA';

  const name = document.createElement('span');
  name.textContent = `${theme.anime}${theme.year ? ` · ${theme.year}` : ''}`;

  badge.append(type, name);
  fragment.append(badge);

  if (theme.themeName && normalizeText(theme.themeName) !== normalizeText(track?.title)) {
    const ghost = document.createElement('div');
    ghost.className = 'badge ghost';
    ghost.textContent = `“${theme.themeName}”`;
    fragment.append(ghost);
  }

  if (pinned) {
    const manual = document.createElement('div');
    manual.className = 'badge ghost';
    manual.textContent = 'Dipilih manual';
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.textContent = 'otomatis';
    reset.addEventListener('click', resetOverride);
    manual.append(' · ', reset);
    fragment.append(manual);
  }

  els.badges.replaceChildren(fragment);
  els.btnResetOverride.hidden = !pinned;
}

function renderNoMatch(message) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'badge ghost';
  button.textContent = message || 'Tema tidak ditemukan · cari manual';
  button.addEventListener('click', openSearch);
  els.badges.replaceChildren(button);
}

async function applyMatch(theme) {
  match = theme;
  renderMatchBadge(theme);
  syncCharacters();
  if (!settings.video || !theme?.videoUrl) {
    showArtwork();
    return;
  }
  if (currentUrl === theme.videoUrl && activeVideo.getAttribute('src')) {
    document.body.classList.remove('no-video');
    activeVideo.classList.add('active');
    els.art.classList.remove('show');
    syncPlayback();
    return;
  }
  const token = ++videoToken;
  await loadVideo(theme.videoUrl, token);
}

async function resolveFor(currentTrack) {
  const gen = ++generation;
  statusOverride = 'Mencari tema…';
  renderStatus();
  match = null;
  matches = [];
  matchIndex = 0;
  els.badges.replaceChildren();
  clearCharacters();

  try {
    const result = await api.resolve(currentTrack);
    if (gen !== generation) return;
    matches = result.matches || [];
    pinned = Boolean(result.pinned);
    if (!matches.length) {
      showArtwork();
      statusOverride = '';
      renderStatus();
      renderNoMatch();
      return;
    }
    statusOverride = '';
    renderStatus();
    await applyMatch(matches[0]);
  } catch (error) {
    if (gen !== generation) return;
    showArtwork();
    statusOverride = '';
    renderStatus();
    renderNoMatch('Tidak bisa memuat data tema · coba lagi');
    console.error(error);
  }
}

function applyTrack(next, { force = false } = {}) {
  if (!next || !next.title) {
    if (force) setIdle(hasTab);
    return;
  }

  const previousKey = track ? trackKey(track) : '';
  next.receivedAt = Date.now();
  const wasIdle = !track;
  track = next;
  hasTab = true;

  document.body.classList.remove('no-track');
  els.idleCard.hidden = true;
  renderTrack();
  updateProgress();
  syncPlayback();

  const key = trackKey(track);
  if (force || wasIdle || key !== previousKey) {
    resolveFor(track);
  }
}

function setIdle(withTab = true) {
  track = null;
  match = null;
  matches = [];
  generation += 1;
  showArtwork();
  clearCharacters();
  els.badges.replaceChildren();
  els.progress.hidden = true;
  els.cover.hidden = true;
  els.art.classList.remove('show');
  document.body.classList.add('no-track');
  els.idleCard.hidden = false;

  const heading = els.idleCard.querySelector('h2');
  const text = els.idleCard.querySelector('p');
  if (withTab) {
    heading.textContent = 'Belum ada lagu diputar';
    text.textContent = 'Putar lagu di YouTube Music. Latar dan info di sini akan menyesuaikan otomatis.';
    els.idleHint.textContent = 'Jika lagu belum terdeteksi, muat ulang tab YouTube Music.';
  } else {
    heading.textContent = 'YouTube Music belum terbuka';
    text.textContent = 'Buka YouTube Music dan putar lagu. Latar halaman ini akan otomatis menyesuaikan.';
    els.idleHint.textContent = 'Tip: pencarian manual tetap bisa dipakai tanpa YouTube Music.';
  }
  document.title = PAGE_TITLE;
}

async function resetOverride() {
  if (!track) return;
  await api.unpin(track);
  pinned = false;
  els.btnResetOverride.hidden = true;
  await resolveFor(track);
  showToast('Kembali ke pencocokan otomatis.');
}

/* -------------------------------------------------------------------- poll */

async function poll() {
  try {
    const state = await api.getState();
    if (state?.track) {
      applyTrack(state.track);
    } else if (state && state.hasTab === false) {
      hasTab = false;
      setIdle(false);
    } else {
      hasTab = true;
      if (!track) setIdle(true);
    }
  } catch {
    /* diam saja; coba lagi di polling berikutnya */
  }
}

/* -------------------------------------------------------------- search UI */

function openSearch() {
  if (els.searchDialog.open) return;
  els.searchInput.value = '';
  els.searchResults.replaceChildren(emptySearchState('Ketik judul anime atau nama artis.', 'Contoh: “Yahari Ore no Seishun”, “Nagi Yanagi”.'));
  els.searchHint.textContent = 'Hasil akan muncul di sini.';
  els.searchDialog.showModal();
  setTimeout(() => els.searchInput.focus(), 60);
}

function emptySearchState(text, small) {
  const wrapper = document.createElement('div');
  wrapper.className = 'empty-state';
  const p = document.createElement('p');
  p.textContent = text;
  wrapper.append(p);
  if (small) {
    const hint = document.createElement('small');
    hint.textContent = small;
    wrapper.append(hint);
  }
  return wrapper;
}

function groupNode(group, label) {
  const wrapper = document.createElement('div');
  wrapper.className = 'result-group';

  const head = document.createElement('div');
  head.className = 'result-head';
  const name = document.createElement('h3');
  name.textContent = group.anime;
  const meta = document.createElement('span');
  meta.textContent = [label, group.year].filter(Boolean).join(' · ');
  head.append(name, meta);

  const chips = document.createElement('div');
  chips.className = 'chips';

  for (const theme of group.themes || []) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.dataset.kind = isEd(theme.themeType) ? 'ed' : 'op';

    const type = document.createElement('span');
    type.className = 'type';
    type.textContent = prettyType(theme.themeType);

    const title = document.createElement('span');
    title.textContent = theme.themeName;

    chip.append(type, title);
    chip.addEventListener('click', () => selectTheme(theme));
    chips.append(chip);
  }

  wrapper.append(head, chips);
  return wrapper;
}

function renderSearchResults(animeGroups, artistGroups) {
  const container = document.createDocumentFragment();
  if (animeGroups.length) {
    const heading = document.createElement('div');
    heading.className = 'eyebrow';
    heading.textContent = 'Anime';
    container.append(heading);
    animeGroups.forEach((group) => container.append(groupNode(group, 'anime')));
  }
  if (artistGroups.length) {
    const heading = document.createElement('div');
    heading.className = 'eyebrow';
    heading.textContent = 'Dari artis';
    container.append(heading);
    artistGroups.forEach((group) => container.append(groupNode(group, 'artis')));
  }
  if (!animeGroups.length && !artistGroups.length) {
    container.append(emptySearchState('Tidak ada hasil.', 'Coba judul lengkap anime atau nama artis lain.'));
  }
  els.searchResults.replaceChildren(container);
}

async function runSearch(query) {
  const token = ++searchToken;
  els.searchSpinner.hidden = false;
  try {
    const result = await api.search(query);
    if (token !== searchToken) return;
    renderSearchResults(result.anime || [], result.artists || []);
    const total = (result.anime?.length || 0) + (result.artists?.length || 0);
    els.searchHint.textContent = total ? `${total} judul ditemukan.` : 'Tidak ada hasil.';
  } catch {
    if (token !== searchToken) return;
    els.searchResults.replaceChildren(emptySearchState('Pencarian gagal.', 'Periksa koneksi lalu coba lagi.'));
    els.searchHint.textContent = 'Gagal memuat hasil. Coba lagi.';
  } finally {
    if (token === searchToken) els.searchSpinner.hidden = true;
  }
}

async function selectTheme(theme) {
  if (!track) {
    showToast('Putar lagu di YouTube Music dulu untuk memakai tema ini.');
    return;
  }
  try {
    await api.pin(track, theme);
    pinned = true;
    matchIndex = 0;
    matches = [theme];
    generation += 1;
    statusOverride = '';
    await applyMatch(theme);
    els.searchDialog.close();
    showToast(`Tema manual dipakai: ${theme.anime} ${prettyType(theme.themeType)}.`);
  } catch (error) {
    console.error(error);
    showToast('Gagal menyimpan pilihan tema.');
  }
}

/* ------------------------------------------------------- karakter utama */

function characterKeyFor(theme) {
  return `${normalizeText(theme?.anime)}|${theme?.year || ''}`;
}

function clearCharacters() {
  characterToken += 1;
  characterKey = '';
  characters = [];
  closeCharacterCard();
  els.cast.replaceChildren();
  els.cast.hidden = true;
  document.body.classList.remove('has-cast');
}

function syncCharacters() {
  const theme = match;
  if (!theme?.anime) {
    clearCharacters();
    return;
  }

  const key = characterKeyFor(theme);
  if (key === characterKey) return;

  characterKey = key;
  characterToken += 1;
  characters = [];
  closeCharacterCard();
  renderCast();

  const token = characterToken;
  const gen = generation;
  api
    .getCharacters({ anime: theme.anime, year: theme.year })
    .then((list) => {
      if (token !== characterToken || gen !== generation) return;
      characters = Array.isArray(list) ? list.slice(0, 6) : [];
      renderCast();
    })
    .catch(() => {
      if (token !== characterToken || gen !== generation) return;
      characters = [];
      characterKey = '';
      renderCast();
    });
}

function avatarNode(character, index) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cast-avatar';
  button.setAttribute('aria-label', character.name || 'Karakter');

  const frame = document.createElement('span');
  frame.className = 'cast-photo';

  const initial = document.createElement('span');
  initial.className = 'cast-initial';
  initial.setAttribute('aria-hidden', 'true');
  initial.textContent = (character.name || '?').trim().charAt(0).toUpperCase() || '?';
  frame.append(initial);

  if (character.image) {
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('load', () => frame.classList.add('has-image'));
    img.addEventListener('error', () => img.remove());
    img.src = character.image;
    frame.append(img);
  }

  const label = document.createElement('span');
  label.className = 'cast-name';
  label.textContent = character.name || '';

  button.append(frame, label);
  button.addEventListener('click', () => openCharacterCard(index));
  return button;
}

function renderCast() {
  const list = characters.slice(0, 6);
  if (!list.length) {
    els.cast.replaceChildren();
    els.cast.hidden = true;
    document.body.classList.remove('has-cast');
    if (els.characterDialog.open) closeCharacterCard();
    return;
  }

  const fragment = document.createDocumentFragment();
  list.forEach((character, index) => fragment.append(avatarNode(character, index)));
  els.cast.replaceChildren(fragment);
  els.cast.hidden = false;
  document.body.classList.add('has-cast');

  if (els.characterDialog.open) {
    if (cardIndex < 0 || cardIndex >= list.length) closeCharacterCard();
    else renderCharacterCard();
  }
}

function openCharacterCard(index) {
  if (!characters.length) return;
  const safe = Number.isInteger(index) && index >= 0 && index < characters.length ? index : 0;
  cardIndex = safe;
  renderCharacterCard();
  if (!els.characterDialog.open) els.characterDialog.showModal();
}

function closeCharacterCard() {
  cardIndex = -1;
  if (els.characterDialog.open) els.characterDialog.close();
}

function stepCharacter(delta) {
  if (characters.length < 2) return;
  cardIndex = (cardIndex + delta + characters.length) % characters.length;
  renderCharacterCard();
}

function renderCharacterCard() {
  const character = characters[cardIndex];
  if (!character) return;

  els.characterName.textContent = character.name || '';

  els.characterNative.textContent = character.nativeName || '';
  els.characterNative.hidden = !character.nativeName;

  const animeLine = [match?.anime, match?.year].filter(Boolean).join(' · ');
  els.characterAnime.textContent = animeLine;
  els.characterAnime.hidden = !animeLine;

  const photo = els.characterPhoto;
  if (character.image) {
    photo.src = character.image;
    photo.alt = character.name ? `Foto ${character.name}` : '';
    photo.hidden = false;
  } else {
    photo.removeAttribute('src');
    photo.alt = '';
    photo.hidden = true;
  }

  const facts = document.createDocumentFragment();
  const addFact = (label, value, extra) => {
    if (!value) return;
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    if (extra) {
      const small = document.createElement('span');
      small.className = 'id-fact-extra';
      small.textContent = extra;
      dd.append(' ', small);
    }
    facts.append(dt, dd);
  };
  addFact('Jenis kelamin', character.gender);
  addFact('Umur', character.age);
  addFact('Ulang tahun', character.birthday);
  addFact('Golongan darah', character.bloodType);
  addFact('Tinggi badan', character.height);
  addFact('Pengisi suara', character.voiceActor, character.voiceActorNative);
  els.characterFacts.replaceChildren(facts);
  els.characterFacts.hidden = !els.characterFacts.childElementCount;

  els.characterDesc.textContent = character.description || '';
  els.characterDesc.hidden = !character.description;

  const linkable =
    typeof character.siteUrl === 'string' && /^https:\/\/anilist\.co\//.test(character.siteUrl);
  if (linkable) els.characterLink.href = character.siteUrl;
  else els.characterLink.removeAttribute('href');
  els.characterLink.hidden = !linkable;

  const many = characters.length > 1;
  els.characterNav.hidden = !many;
  els.characterCount.textContent = `${cardIndex + 1} / ${characters.length}`;
}

/* ------------------------------------------------------------------- boot */

function applySettings() {
  document.body.classList.toggle('fit-contain', settings.fit === 'contain');
  document.body.classList.toggle('fit-cover', settings.fit !== 'contain');
  document.body.classList.toggle('hide-clock', !settings.clock);
  document.documentElement.style.setProperty('--dim', String((Number(settings.dim) || 0) / 100));
  document.documentElement.style.setProperty('--bg-blur', `${Number(settings.blur) || 0}px`);

  els.setVideo.checked = Boolean(settings.video);
  els.setPause.checked = Boolean(settings.pauseWithMusic);
  els.setClock.checked = Boolean(settings.clock);
  els.setFit.checked = settings.fit !== 'contain';
  els.setFullscreen.checked = Boolean(settings.fullscreen);
  els.setDim.value = String(settings.dim);
  els.setBlur.value = String(settings.blur);
  els.dimLabel.textContent = `${settings.dim}%`;
  els.blurLabel.textContent = `${settings.blur} px`;

  els.btnVideo.classList.toggle('is-off', !settings.video);
  els.btnVideo.title = settings.video ? 'Sembunyikan video (V)' : 'Tampilkan video (V)';
}

function saveSettings(next) {
  settings = { ...settings, ...next };
  applySettings();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    api.saveSettings(settings).catch(() => {});
  }, 250);
}

function toggleVideo() {
  saveSettings({ video: !settings.video });
  if (settings.video) {
    if (matches.length) applyMatch(match || matches[0]);
    else showArtwork();
  } else {
    showArtwork();
  }
}

function updateFullscreenButton() {
  const active = Boolean(document.fullscreenElement);
  els.btnFullscreen.setAttribute('aria-pressed', String(active));
  els.btnFullscreen.title = active ? 'Keluar layar penuh (F)' : 'Layar penuh (F)';
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    showToast('Layar penuh tidak tersedia di jendela ini.');
  }
}

function tickClock() {
  const now = new Date();
  els.clock.textContent = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  els.date.textContent = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);
}

/* ------------------------------------------------------------------ events */

function bindEvents() {
  els.btnVideo.addEventListener('click', toggleVideo);
  els.btnSearch.addEventListener('click', openSearch);
  els.btnFullscreen.addEventListener('click', toggleFullscreen);
  els.btnSettings.addEventListener('click', () => els.settingsDialog.showModal());
  els.btnOpenMusic.addEventListener('click', () => api.openMusic());
  els.btnIdleSearch.addEventListener('click', openSearch);

  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', () => {
      const dialog = $(button.dataset.close);
      if (dialog?.open) dialog.close();
    });
  });

  [els.searchDialog, els.settingsDialog].forEach((dialog) => {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
  });

  els.btnCharacterClose.addEventListener('click', closeCharacterCard);
  els.btnCharacterPrev.addEventListener('click', () => stepCharacter(-1));
  els.btnCharacterNext.addEventListener('click', () => stepCharacter(1));
  els.characterDialog.addEventListener('click', (event) => {
    if (event.target === els.characterDialog) closeCharacterCard();
  });
  els.characterDialog.addEventListener('close', () => {
    cardIndex = -1;
  });
  els.characterDialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      stepCharacter(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      stepCharacter(1);
    }
  });

  els.searchForm.addEventListener('submit', (event) => event.preventDefault());

  els.searchInput.addEventListener('input', () => {
    const query = els.searchInput.value.trim();
    clearTimeout(searchTimer);
    if (query.length < 2) {
      searchToken += 1;
      els.searchSpinner.hidden = true;
      els.searchResults.replaceChildren(
        emptySearchState('Ketik judul anime atau nama artis.', 'Contoh: “Yahari Ore no Seishun”, “Nagi Yanagi”.'),
      );
      els.searchHint.textContent = 'Hasil akan muncul di sini.';
      return;
    }
    searchTimer = setTimeout(() => runSearch(query), 320);
  });

  els.searchInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      clearTimeout(searchTimer);
      const query = els.searchInput.value.trim();
      if (query.length >= 2) runSearch(query);
    }
  });

  els.setVideo.addEventListener('change', () => {
    saveSettings({ video: els.setVideo.checked });
    if (settings.video) {
      if (matches.length) applyMatch(match || matches[0]);
      else showArtwork();
    } else {
      showArtwork();
    }
  });
  els.setPause.addEventListener('change', () => {
    saveSettings({ pauseWithMusic: els.setPause.checked });
    syncPlayback();
  });
  els.setClock.addEventListener('change', () => saveSettings({ clock: els.setClock.checked }));
  els.setFit.addEventListener('change', () => saveSettings({ fit: els.setFit.checked ? 'cover' : 'contain' }));
  els.setFullscreen.addEventListener('change', () => {
    saveSettings({ fullscreen: els.setFullscreen.checked });
    showToast(
      els.setFullscreen.checked
        ? 'Ikon toolbar akan membuka halaman dalam layar penuh.'
        : 'Layar penuh otomatis dimatikan.',
    );
  });
  els.setDim.addEventListener('input', () => saveSettings({ dim: Number(els.setDim.value) }));
  els.setBlur.addEventListener('input', () => saveSettings({ blur: Number(els.setBlur.value) }));

  els.btnResetOverride.addEventListener('click', resetOverride);
  els.btnClearCache.addEventListener('click', async () => {
    await api.clearCache();
    showToast('Cache pencarian dihapus.');
    if (track) resolveFor(track);
  });

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (target instanceof HTMLElement && target.closest('input, textarea, [contenteditable]')) return;
    if (document.querySelector('dialog[open]')) return;

    switch (event.key.toLowerCase()) {
      case 's':
        event.preventDefault();
        openSearch();
        break;
      case 'v':
        event.preventDefault();
        toggleVideo();
        break;
      case 'f':
        event.preventDefault();
        toggleFullscreen();
        break;
      case 'b': {
        event.preventDefault();
        const blurred = Number(settings.blur) > 0;
        saveSettings({ blur: blurred ? 0 : 12 });
        showToast(blurred ? 'Blur dimatikan.' : 'Blur 12 px.');
        break;
      }
      default:
        break;
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      poll();
      if (settings.video && (track?.playing || !settings.pauseWithMusic)) {
        activeVideo.play().catch(() => {});
      }
    } else {
      activeVideo.pause();
    }
  });

  document.addEventListener('fullscreenchange', updateFullscreenButton);
}

/* -------------------------------------------------------------------- start */

applySettings();
bindEvents();
updateFullscreenButton();
tickClock();
setInterval(tickClock, 15000);
setInterval(updateProgress, 400);
setInterval(poll, 3000);

api.onTrack((next) => {
  if (next) applyTrack(next);
  else setIdle(hasTab);
});

const initial = await api.getState();
hasTab = Boolean(initial?.hasTab);
if (initial?.track) {
  applyTrack(initial.track, { force: true });
} else {
  setIdle(hasTab);
}

// Membuka panel lewat URL, berguna untuk mode preview.
const panel = new URLSearchParams(location.search).get('panel');
if (panel === 'search') openSearch();
if (panel === 'settings') els.settingsDialog.showModal();
