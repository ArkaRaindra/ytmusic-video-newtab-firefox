/**
 * Lapisan tipis di atas WebExtension API supaya halaman video bisa juga
 * dijalankan sebagai preview biasa (tanpa ekstensi).
 *
 * Firefox memakai `browser.*` (Promise), Chromium memakai `chrome.*`; `ext`
 * di src/ext.js memilih namespace yang benar. Skema `moz-extension:` maupun
 * `chrome-extension:` sama-sama dikenali sebagai halaman ekstensi.
 */

import { ext } from './ext.js';
import { DEFAULT_SETTINGS } from './settings.js';

export { DEFAULT_SETTINGS };

async function send(message) {
  const response = await ext.runtime.sendMessage(message);
  if (response && response.error) throw new Error(response.error);
  return response || {};
}

function createExtensionApi() {
  return {
    async getState() {
      return send({ type: 'GET_STATE', force: true });
    },
    async resolve(track) {
      const response = await send({ type: 'RESOLVE', track });
      return {
        matches: Array.isArray(response.matches) ? response.matches : [],
        pinned: Boolean(response.pinned),
      };
    },
    async search(query) {
      const response = await send({ type: 'SEARCH', query });
      const groups = response.groups || {};
      return { anime: groups.anime || [], artists: groups.artists || [] };
    },
    async pin(track, match) {
      await send({ type: 'PIN', track, match });
    },
    async unpin(track) {
      await send({ type: 'UNPIN', track });
    },
    async getCharacters(match) {
      const response = await send({ type: 'CHARACTERS', match });
      return Array.isArray(response.characters) ? response.characters : [];
    },
    async clearCache() {
      await send({ type: 'CLEAR_CACHE' });
    },
    async getSettings() {
      const stored = await ext.storage.local.get('settings');
      return { ...DEFAULT_SETTINGS, ...(stored.settings || {}) };
    },
    async saveSettings(settings) {
      await ext.storage.local.set({ settings });
    },
    onTrack(callback) {
      ext.runtime.onMessage.addListener((message) => {
        if (message && message.type === 'TRACK') callback(message.track || null);
      });
    },
    openMusic() {
      ext.tabs.create({ url: 'https://music.youtube.com/' });
    },
    openExternal(url) {
      ext.tabs.create({ url });
    },
  };
}

export async function createApi() {
  const isExtension =
    Boolean(ext?.runtime?.id) && /-extension:$/.test(location.protocol);
  if (isExtension) return createExtensionApi();
  const { createPreviewApi } = await import('./preview.js');
  return createPreviewApi();
}
