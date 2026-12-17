/**
 * Mode preview: dipakai saat newtab.html dibuka di browser biasa (mis.
 * `npm run preview`). Meniru API ekstensi dengan data contoh.
 */
import { DEFAULT_SETTINGS } from './settings.js';
import { normalizeText, trackKey } from './matcher.js';

const SETTINGS_KEY = 'ytmvt:settings';
const PINS_KEY = 'ytmvt:pins';

function cover(initials, palette) {
  const [top, bottom, glow] = palette;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/>
      </linearGradient>
      <radialGradient id="r" cx="0.72" cy="0.18" r="0.85">
        <stop offset="0" stop-color="${glow}" stop-opacity="0.85"/>
        <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="600" height="600" fill="url(#g)"/>
    <rect width="600" height="600" fill="url(#r)"/>
    <circle cx="486" cy="474" r="196" fill="#ffffff" opacity="0.055"/>
    <circle cx="112" cy="118" r="128" fill="#000000" opacity="0.14"/>
    <text x="46" y="520" font-family="Segoe UI, Inter, sans-serif" font-size="118" font-weight="700" fill="#ffffff" opacity="0.92">${initials}</text>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const FIXTURES = [
  {
    title: 'Yukitoki',
    artist: 'yanaginagi',
    album: 'Yukitoki',
    artwork: cover('Y', ['#2a1746', '#7d2948', '#ff9ab5']),
    matches: [
      {
        videoUrl: 'https://v.animethemes.moe/OreGairu-OP1.webm',
        themeName: 'Yukitoki',
        themeType: 'OP1',
        anime: 'Yahari Ore no Seishun Love Comedy wa Machigatteiru',
        year: 2013,
        artist: 'Nagi Yanagi',
        source: 'themes.moe',
      },
    ],
  },
  {
    title: 'Harumodoki',
    artist: 'yanaginagi',
    album: 'Harumodoki',
    artwork: cover('H', ['#102a3c', '#2f6f7d', '#9be8ff']),
    matches: [
      {
        videoUrl: 'https://v.animethemes.moe/OreGairuS2-OP1.webm',
        themeName: 'Harumodoki',
        themeType: 'OP1',
        anime: 'Yahari Ore no Seishun Love Comedy wa Machigatteiru. Zoku',
        year: 2015,
        artist: 'Nagi Yanagi',
        source: 'themes.moe',
      },
    ],
  },
  {
    title: 'Gurenge',
    artist: 'LiSA',
    album: 'Gurenge',
    artwork: cover('G', ['#3d1020', '#8a2a1c', '#ffb35c']),
    matches: [
      {
        videoUrl: 'https://v.animethemes.moe/KimetsuNoYaiba-OP1-NCBD1080.webm',
        themeName: 'Gurenge',
        themeType: 'OP1',
        anime: 'Kimetsu no Yaiba',
        year: 2019,
        artist: 'LiSA',
        source: 'themes.moe',
      },
    ],
  },
  {
    title: 'Idol',
    artist: 'YOASOBI',
    album: 'Idol',
    artwork: cover('I', ['#1b1040', '#5c2a8a', '#ffd0f0']),
    matches: [
      {
        videoUrl: 'https://v.animethemes.moe/OshiNoKo-OP1-NCBD1080.webm',
        themeName: 'Idol',
        themeType: 'OP1',
        anime: 'Oshi no Ko',
        year: 2023,
        artist: 'YOASOBI',
        source: 'themes.moe',
      },
    ],
  },
  {
    title: 'Blue Bird',
    artist: 'Ikimonogakari',
    album: 'Blue Bird',
    artwork: cover('B', ['#0b2440', '#1f5f8b', '#8fd8ff']),
    matches: [
      {
        videoUrl: 'https://v.animethemes.moe/NarutoShippuuden-OP3.webm',
        themeName: 'Blue Bird',
        themeType: 'OP3',
        anime: 'Naruto: Shippuuden',
        year: 2007,
        artist: 'Ikimonogakari',
        source: 'themes.moe',
      },
    ],
  },
  {
    title: 'KICK BACK',
    artist: 'Kenshi Yonezu',
    album: 'KICK BACK',
    artwork: cover('K', ['#2b0f0f', '#7a1e2a', '#ff8a6b']),
    matches: [
      {
        videoUrl: 'https://v.animethemes.moe/ChainsawMan-OP1-NCBD1080.webm',
        themeName: 'KICK BACK',
        themeType: 'OP1',
        anime: 'Chainsaw Man',
        year: 2022,
        artist: 'Kenshi Yonezu',
        source: 'themes.moe',
      },
    ],
  },
];

function characterArt(initials, palette, width, height) {
  const [top, bottom, glow] = palette;
  const cx = width / 2;
  const headR = width * 0.17;
  const headY = height * 0.38;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/>
      </linearGradient>
      <radialGradient id="r" cx="0.5" cy="0.22" r="0.85">
        <stop offset="0" stop-color="${glow}" stop-opacity="0.75"/>
        <stop offset="1" stop-color="${glow}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${width}" height="${height}" fill="url(#g)"/>
    <rect width="${width}" height="${height}" fill="url(#r)"/>
    <circle cx="${cx}" cy="${headY}" r="${headR}" fill="#ffffff" opacity="0.82"/>
    <path d="M ${width * 0.16} ${height} Q ${width * 0.2} ${height * 0.64} ${cx} ${height * 0.6} Q ${width * 0.8} ${height * 0.64} ${width * 0.84} ${height} Z" fill="#ffffff" opacity="0.78"/>
    <text x="${width * 0.06}" y="${height * 0.955}" font-family="Segoe UI, Inter, sans-serif" font-size="${Math.round(height * 0.13)}" font-weight="700" fill="#ffffff" opacity="0.9">${initials}</text>
  </svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function characterFixture(initials, palette, fields) {
  return {
    id: fields.id,
    name: fields.name,
    nativeName: fields.nativeName || '',
    image: characterArt(initials, palette, 420, 566),
    gender: fields.gender || '',
    age: fields.age || '',
    birthday: fields.birthday || '',
    bloodType: fields.bloodType || '',
    height: fields.height || '',
    voiceActor: fields.voiceActor || '',
    voiceActorNative: fields.voiceActorNative || '',
    description: fields.description || '',
    siteUrl: fields.siteUrl || `https://anilist.co/character/${fields.id}`,
  };
}

const CHARACTER_FIXTURES = {
  'Yahari Ore no Seishun Love Comedy wa Machigatteiru|2013': [
    characterFixture('HH', ['#1c2a3a', '#3f5f7a', '#9fd6ff'], {
      id: 67065,
      name: 'Hachiman Hikigaya',
      nativeName: '比企谷八幡',
      gender: 'Laki-laki',
      age: '16–17 tahun',
      birthday: '8 Agustus',
      bloodType: 'A',
      height: '172 cm',
      voiceActor: 'Takuya Eguchi',
      voiceActorNative: '江口拓也',
      description:
        'Hachiman is an isolated, friendless boy who is pragmatic to a fault. He firmly believes that "youth" is simply an illusion created by hypocrites, for hypocrites, born from the ashes of past failures.',
    }),
    characterFixture('YY', ['#2a1c3a', '#6f4a86', '#e2b6ff'], {
      id: 67067,
      name: 'Yukino Yukinoshita',
      nativeName: '雪ノ下雪乃',
      gender: 'Perempuan',
      age: '16–17 tahun',
      birthday: '3 Januari',
      bloodType: 'B',
      height: '158 cm',
      voiceActor: 'Saori Hayami',
      voiceActorNative: '早見沙織',
      description:
        'Yukino is the leader of the Service Club and is nicknamed the "Ice-cold Beauty" for her icy demeanor. She holds herself and others to exacting standards.',
    }),
    characterFixture('YY', ['#3a2419', '#8a5230', '#ffd29a'], {
      id: 67069,
      name: 'Yui Yuigahama',
      nativeName: '由比ヶ浜結衣',
      gender: 'Perempuan',
      age: '16–17 tahun',
      birthday: '18 Juni',
      bloodType: 'O',
      height: '159 cm',
      voiceActor: 'Nao Touyama',
      voiceActorNative: '東山奈央',
      description:
        'Yui is a cheerful, outgoing girl who becomes the Service Club\'s first "customer", asking them to help her bake cookies for a certain someone.',
    }),
  ],
  'Yahari Ore no Seishun Love Comedy wa Machigatteiru. Zoku|2015': [
    characterFixture('HH', ['#16212e', '#35526b', '#8fc7f2'], {
      id: 67065,
      name: 'Hachiman Hikigaya',
      nativeName: '比企谷八幡',
      gender: 'Laki-laki',
      age: '16–17 tahun',
      birthday: '8 Agustus',
      bloodType: 'A',
      height: '172 cm',
      voiceActor: 'Takuya Eguchi',
      voiceActorNative: '江口拓也',
      description:
        'Hachiman continues to search for something genuine while the Service Club takes on new requests from his classmates.',
    }),
    characterFixture('YY', ['#221733', '#5e3f78', '#d8b0ff'], {
      id: 67067,
      name: 'Yukino Yukinoshita',
      nativeName: '雪ノ下雪乃',
      gender: 'Perempuan',
      age: '16–17 tahun',
      birthday: '3 Januari',
      bloodType: 'B',
      height: '158 cm',
      voiceActor: 'Saori Hayami',
      voiceActorNative: '早見沙織',
      description:
        'Yukino faces her family expectations and her growing bond with the other Service Club members.',
    }),
    characterFixture('YY', ['#33201a', '#7d4a2c', '#ffc68f'], {
      id: 67069,
      name: 'Yui Yuigahama',
      nativeName: '由比ヶ浜結衣',
      gender: 'Perempuan',
      age: '16–17 tahun',
      birthday: '18 Juni',
      bloodType: 'O',
      height: '159 cm',
      voiceActor: 'Nao Touyama',
      voiceActorNative: '東山奈央',
      description: 'Yui tries to keep the Service Club together as the trio\'s relationships grow more complicated.',
    }),
  ],
  'Kimetsu no Yaiba|2019': [
    characterFixture('TK', ['#1d2b1a', '#3f6b2e', '#b9f28a'], {
      id: 126517,
      name: 'Tanjirou Kamado',
      nativeName: '竈門炭治郎',
      gender: 'Laki-laki',
      age: '13–15 tahun',
      birthday: '14 Juli',
      bloodType: 'B',
      height: '165 cm',
      voiceActor: 'Natsuki Hanae',
      voiceActorNative: '花江夏樹',
      description:
        'Tanjirou is a kind-hearted boy who sells charcoal for a living. After his family is slaughtered and his sister is turned into a demon, he joins the Demon Slayer Corps.',
    }),
    characterFixture('NK', ['#2b1a22', '#6b2e45', '#ffb0c8'], {
      id: 126519,
      name: 'Nezuko Kamado',
      nativeName: '竈門禰豆子',
      gender: 'Perempuan',
      age: '12–14 tahun',
      birthday: '28 Desember',
      bloodType: 'B',
      height: '153 cm',
      voiceActor: 'Akari Kitou',
      voiceActorNative: '鬼頭明里',
      description:
        'Nezuko is Tanjirou\'s younger sister. She was turned into a demon, yet she retains her human emotions and protects her brother.',
    }),
    characterFixture('ZA', ['#2b2410', '#6b5520', '#ffe58a'], {
      id: 126521,
      name: 'Zenitsu Agatsuma',
      nativeName: '我妻善逸',
      gender: 'Laki-laki',
      age: '16 tahun',
      birthday: '3 September',
      bloodType: 'AB',
      height: '164,5 cm',
      voiceActor: 'Hiro Shimono',
      voiceActorNative: '下野紘',
      description: 'Zenitsu is a Demon Slayer who is cowardly and often cries, but he is capable of great speed when he sleeps.',
    }),
  ],
  'Oshi no Ko|2023': [
    characterFixture('AI', ['#241638', '#6b3aa8', '#ffd0f0'], {
      id: 149101,
      name: 'Ai Hoshino',
      nativeName: '星野アイ',
      gender: 'Perempuan',
      age: '18 tahun',
      birthday: '2 November',
      bloodType: '',
      height: '158 cm',
      voiceActor: 'Rie Takahashi',
      voiceActorNative: '高橋李依',
      description:
        'Ai is a charismatic idol and the center of B-Komachi. Her bright smile hides the complicated feelings she carries about love and lies.',
    }),
    characterFixture('AQ', ['#16243a', '#2f5a8a', '#9fd0ff'], {
      id: 149103,
      name: 'Aqua Hoshino',
      nativeName: '星野アクア',
      gender: 'Laki-laki',
      age: '',
      birthday: '2 November',
      bloodType: 'O',
      height: '172 cm',
      voiceActor: 'Takeo Ootsuki',
      voiceActorNative: '大塚剛央',
      description:
        'Aqua is Ai\'s son. He is calm and calculating, and he enters the entertainment industry with a single goal in mind.',
    }),
    characterFixture('RB', ['#381626', '#a83a5e', '#ffb0c8'], {
      id: 149105,
      name: 'Ruby Hoshino',
      nativeName: '星野ルビー',
      gender: 'Perempuan',
      age: '',
      birthday: '2 November',
      bloodType: 'O',
      height: '156 cm',
      voiceActor: 'Yumi Iguchi',
      voiceActorNative: '伊駒ゆりえ',
      description:
        'Ruby is Ai\'s daughter. Cheerful and determined, she dreams of following in her mother\'s footsteps and becoming an idol.',
    }),
  ],
  'Naruto: Shippuuden|2007': [
    characterFixture('NU', ['#2b1a0c', '#b85a1a', '#ffd08a'], {
      id: 17,
      name: 'Naruto Uzumaki',
      nativeName: 'うずまきナルト',
      gender: 'Laki-laki',
      age: '16–17 tahun',
      birthday: '10 Oktober',
      bloodType: 'B',
      height: '166 cm',
      voiceActor: 'Junko Takeuchi',
      voiceActorNative: '竹内順子',
      description:
        'Naruto is an energetic ninja of Konohagakure who dreams of becoming Hokage so that the village will acknowledge him.',
    }),
    characterFixture('SU', ['#141a2b', '#2b3f6b', '#9fb8ff'], {
      id: 13,
      name: 'Sasuke Uchiha',
      nativeName: 'うちはサスケ',
      gender: 'Laki-laki',
      age: '16–17 tahun',
      birthday: '23 Juli',
      bloodType: 'AB',
      height: '168 cm',
      voiceActor: 'Noriaki Sugiyama',
      voiceActorNative: '杉山紀彰',
      description:
        'Sasuke is the last surviving member of the Uchiha clan. He is driven by the desire to avenge his family and restore his clan\'s honor.',
    }),
    characterFixture('SH', ['#2b1420', '#8a2b4a', '#ffb0c8'], {
      id: 14,
      name: 'Sakura Haruno',
      nativeName: '春野サクラ',
      gender: 'Perempuan',
      age: '16–17 tahun',
      birthday: '28 Maret',
      bloodType: 'O',
      height: '165 cm',
      voiceActor: 'Chie Nakamura',
      voiceActorNative: '中村千絵',
      description:
        'Sakura is a medical ninja and one of Naruto\'s teammates. She is kind, determined, and extraordinarily strong both mentally and physically.',
    }),
  ],
  'Chainsaw Man|2022': [
    characterFixture('DN', ['#2b1414', '#7a2a24', '#ffb38a'], {
      id: 146753,
      name: 'Denji',
      nativeName: 'デンジ',
      gender: 'Laki-laki',
      age: '',
      birthday: '',
      bloodType: '',
      height: '170 cm',
      voiceActor: 'Kikunosuke Toya',
      voiceActorNative: '戸谷菊之介',
      description:
        'Denji is a young man living in poverty who merges with the Chainsaw Devil and becomes Chainsaw Man. He is motivated by simple, honest desires.',
    }),
    characterFixture('MK', ['#2b1a1a', '#8a3a3a', '#ffc0a8'], {
      id: 146755,
      name: 'Makima',
      nativeName: 'マキマ',
      gender: 'Perempuan',
      age: '',
      birthday: '',
      bloodType: '',
      height: '',
      voiceActor: 'Tomori Kusunoki',
      voiceActorNative: '楠木ともり',
      description:
        'Makima is a high-ranking Public Safety Devil Hunter who takes Denji in. She is calm, mysterious, and always in control.',
    }),
    characterFixture('PR', ['#1a2b1a', '#4a7a3a', '#d0ffb0'], {
      id: 146757,
      name: 'Power',
      nativeName: 'パワー',
      gender: 'Perempuan',
      age: '',
      birthday: '',
      bloodType: '',
      height: '',
      voiceActor: 'Ai Fairouz',
      voiceActorNative: 'ファイルーズあい',
      description:
        'Power is the Blood Fiend and a Public Safety Devil Hunter. She is loud, selfish, and surprisingly loyal to her friends.',
    }),
  ],
};

const CHARACTER_INDEX = new Map();
for (const [key, list] of Object.entries(CHARACTER_FIXTURES)) {
  const separator = key.lastIndexOf('|');
  const anime = key.slice(0, separator);
  const year = key.slice(separator + 1);
  CHARACTER_INDEX.set(`${normalizeText(anime)}|${year}`, list);
}

function lookupCharacters(match) {
  const anime = String(match?.anime || '').trim();
  if (!anime) return [];
  const key = normalizeText(anime);
  const year = Number(match?.year) || 0;
  const exact = CHARACTER_INDEX.get(`${key}|${year}`);
  if (exact) return exact;
  for (const [entryKey, list] of CHARACTER_INDEX) {
    if (entryKey.startsWith(`${key}|`)) return list;
  }
  return [];
}

function readPins() {
  try {
    return JSON.parse(localStorage.getItem(PINS_KEY) || '{}');
  } catch {
    return {};
  }
}

function writePins(pins) {
  localStorage.setItem(PINS_KEY, JSON.stringify(pins));
}

function groupFixtures() {
  const groups = new Map();
  for (const fixture of FIXTURES) {
    for (const match of fixture.matches) {
      const key = `${match.anime}|${match.year}`;
      if (!groups.has(key)) {
        groups.set(key, { kind: 'anime', anime: match.anime, year: match.year, themes: [] });
      }
      groups.get(key).themes.push(match);
    }
  }
  return [...groups.values()];
}

export function createPreviewApi() {
  const params = new URLSearchParams(location.search);
  const startIndex = Math.max(0, Math.min(FIXTURES.length - 1, Number(params.get('track') || 0)));
  let index = startIndex;
  let startedAt = Date.now();
  let listeners = [];
  let current = params.has('idle') ? null : FIXTURES[index];
  const pins = readPins();

  const cycle = !params.has('still') && !params.has('idle');

  function makeState() {
    return {
      title: current.title,
      artist: current.artist,
      album: current.album,
      artwork: current.artwork,
      playing: true,
      position: ((Date.now() - startedAt) / 1000) % 240,
      duration: 240,
      receivedAt: Date.now(),
    };
  }

  const seconds = setInterval(() => {
    if (!cycle) return;
    index = (index + 1) % FIXTURES.length;
    current = FIXTURES[index];
    startedAt = Date.now();
    listeners.forEach((callback) => callback(makeState()));
  }, 24000);

  const settings = {
    get() {
      try {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
      } catch {
        return { ...DEFAULT_SETTINGS };
      }
    },
    save(next) {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    },
  };

  return {
    async getState() {
      return { track: current ? makeState() : null, hasTab: true };
    },
    async resolve(track) {
      await new Promise((resolve) => setTimeout(resolve, 650));
      const key = trackKey(track);
      if (pins[key]) return { matches: [pins[key]], pinned: true };
      const fixture = FIXTURES.find(
        (item) => normalizeText(item.title) === normalizeText(track.title) &&
          normalizeText(item.artist) === normalizeText(track.artist),
      );
      if (fixture) return { matches: fixture.matches, pinned: false };
      // Fallback: cocokkan judul saja
      const byTitle = FIXTURES.find((item) => normalizeText(item.title) === normalizeText(track.title));
      return { matches: byTitle ? byTitle.matches : [], pinned: false };
    },
    async search(query) {
      const q = normalizeText(query);
      if (q.length < 2) return { anime: [], artists: [] };
      const groups = groupFixtures().filter((group) => {
        if (normalizeText(group.anime).includes(q)) return true;
        return group.themes.some(
          (theme) =>
            normalizeText(theme.themeName).includes(q) ||
            normalizeText(theme.artist).includes(q),
        );
      });
      return { anime: groups, artists: [] };
    },
    async getCharacters(match) {
      await new Promise((resolve) => setTimeout(resolve, 420));
      return lookupCharacters(match).slice(0, 6);
    },
    async pin(track, match) {
      pins[trackKey(track)] = match;
      writePins(pins);
    },
    async unpin(track) {
      delete pins[trackKey(track)];
      writePins(pins);
    },
    async clearCache() {},
    async getSettings() {
      return settings.get();
    },
    async saveSettings(next) {
      settings.save(next);
    },
    onTrack(callback) {
      listeners.push(callback);
    },
    openMusic() {
      window.open('https://music.youtube.com/', '_blank', 'noopener');
    },
    openExternal(url) {
      window.open(url, '_blank', 'noopener');
    },
    stop() {
      clearInterval(seconds);
      listeners = [];
    },
  };
}
