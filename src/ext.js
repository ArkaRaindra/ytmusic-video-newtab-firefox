/**
 * Namespace WebExtension.
 *
 * Firefox mengekspos `browser.*` (semua API mengembalikan Promise) dan
 * `chrome.*` (gaya callback, tidak cocok untuk `await`). Chromium modern
 * menyediakan keduanya. Jadi selalu pakai `ext`, jangan `chrome` langsung.
 */
export const ext = globalThis.browser ?? globalThis.chrome;

/** True saat berjalan di Firefox (namespace `browser` asli). */
export const IS_FIREFOX = typeof globalThis.browser !== 'undefined';

/** Origins yang dibutuhkan: tab YouTube Music + API themes.moe + AniList. */
export const REQUIRED_ORIGINS = [
  'https://music.youtube.com/*',
  'https://themes.moe/*',
  'https://graphql.anilist.co/*',
];
