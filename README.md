# YTMusic Video New Tab — Firefox

Tab video yang latarnya **berubah otomatis mengikuti lagu yang sedang diputar di YouTube Music**. Kalau lagunya adalah lagu opening/ending anime, latar akan memutar klip OP/ED-nya — misalnya memutar *Yukitoki* dari yanaginagi, latar berubah menjadi **Oregairu OP1**.

Ini adalah versi **Firefox** dari proyek `ytmusic-video-newtab` (Chromium). Fitur dan tampilannya sama; yang berbeda hanya pembungkus ekstensinya:

- **Event page** (`background.scripts`), bukan service worker — Firefox belum menjalankan `background.service_worker` untuk MV3.
- Semua API memakai namespace **`browser.*`** (Promise) lewat `src/ext.js`.
- **`chrome_url_overrides.newtab`**: halaman ini mengganti halaman tab baru Firefox, jadi `Ctrl+T` langsung membuka pemutar video. Ikon toolbar tetap berfungsi seperti versi Chrome (memfokuskan tab pemutar yang sudah ada, atau membukanya dalam layar penuh bila opsi itu aktif).
- Ada `browser_specific_settings.gecko` (id, `strict_min_version` 140, dan deklarasi `data_collection_permissions: none` yang diwajibkan AMO untuk add-on baru).

Tidak perlu mengimpor video secara manual: lagu dicocokkan dengan basis data [AnimeThemes](https://animethemes.moe) lewat API [themes.moe](https://themes.moe), lalu klipnya di-stream langsung. Data karakter utama anime diambil dari [AniList](https://anilist.co).

![Tampilan halaman video](docs/screenshot.png)

## Fitur

- **Otomatis**: membaca lagu dari Media Session YouTube Music (judul, artis, artwork, status putar) — tanpa login, tanpa API key.
- **Pencocokan pintar**: judul lagu **dan** nama artis dicocokkan secara fuzzy lalu digabung (tahan typo, urutan nama terbalik seperti `yanaginagi` ↔ `Nagi Yanagi`, nama ganda `LiSA & YOASOBI` / `feat.`, suffix `- TV Size`, dll).
- **Crossfade**: pergantian lagu memudar mulus ke klip baru; kalau klip gagal dimuat, dicoba kandidat berikutnya.
- **Sinkron pause**: video ikut berhenti saat musik dijeda.
- **Pencarian manual**: cari anime/artis lalu pilih OP/ED tertentu; pilihan disimpan per lagu.
- **Daftar karakter utama & kartu ID**: setelah tema cocok, karakter utama anime tampil sebagai avatar bulat di sisi kanan (maks. 6). Hover/fokus menampilkan nama; klik membuka kartu ID berisi foto, nama lengkap & nama Jepang, judul anime, gender, umur, ulang tahun, golongan darah, tinggi badan (bila tertulis di deskripsi AniList), seiyuu Jepang, dan deskripsi singkat. Kartu ditutup dengan tombol X, `Esc`, atau klik di luar kartu; panah kiri/kanan (`←`/`→`) berpindah karakter.
- **Layar penuh**: tekan `F` atau tombol layar penuh; aktifkan opsi layar penuh otomatis untuk membuka jendela langsung penuh dari ikon toolbar.
- **Tanpa tema?** Latar memakai artwork lagu yang diburamkan, jadi tetap enak dilihat.
- **Pengaturan**: on/off video, redup, blur, fit layar, jam, layar penuh, serta hapus cache.
- **Hemat & privat**: tidak ada server milik proyek ini; hanya permintaan ke `themes.moe` dan `graphql.anilist.co` (tanpa API key, tanpa akun). Hasil pencocokan dan daftar karakter di-cache lokal.
- **Satu tab pemutar**: klik ikon toolbar akan memfokuskan tab pemutar yang sudah terbuka, bukan menumpuk tab baru.
- **Tab baru Firefox**: `Ctrl+T` membuka halaman pemutar ini.

![Panel pencarian manual](docs/screenshot-search.png)

## Pemasangan

### Cara cepat (sementara, hilang saat Firefox ditutup)

1. Buka `about:debugging#/runtime/this-firefox`.
2. Klik **Load Temporary Add-on…**.
3. Pilih `manifest.json` di folder proyek ini (`D:\VSC\ytmusic-video-newtab-firefox`).
4. Sematkan ikon: klik ikon puzzle **Extensions** di toolbar → **Pin** di samping *YTMusic Video New Tab*.

### Permanen

Firefox hanya mengizinkan pemasangan permanen untuk add-on yang ditandatangani Mozilla. Dua pilihan:

- **Unggah ke addons.mozilla.org (AMO)** — jalankan `npm run package`, lalu unggah `dist/ytmusic-video-newtab-firefox-1.2.0.zip` di [AMO Developer Hub](https://addons.mozilla.org/developers/) (pilih *On your own* / unlisted bila tidak ingin publik). Setelah ditandatangani, unduh berkas `.xpi` dan pasang lewat `about:addons` → ikon gerigi → **Install Add-on From File…**.
- **Firefox Developer Edition / Nightly / ESR** — buka `about:config`, set `xpinstall.signatures.required` ke `false`, lalu `about:addons` → ikon gerigi → **Install Add-on From File…** dan pilih zip hasil `npm run package` (ubah ekstensinya menjadi `.xpi` bila perlu).

Setelah terpasang:

1. Saat pemasangan Firefox akan meminta izin **Access your data for music.youtube.com, themes.moe, dan graphql.anilist.co** — setujui.
2. Buka `music.youtube.com`, lalu **muat ulang tab YouTube Music** sekali jika tab itu sudah terbuka sebelum ekstensi dipasang.
3. Putar lagu, lalu buka tab baru (`Ctrl+T`) atau klik ikon ekstensi di toolbar.

### Catatan izin situs

Firefox memperlakukan `host_permissions` sebagai izin yang bisa dicabut. Kalau izinnya dicabut, content script tidak berjalan di YouTube Music dan daftar karakter tidak bisa diambil. Perbaikannya: buka `about:addons` → *YTMusic Video New Tab* → tab **Permissions** → aktifkan **Access your data for music.youtube.com, themes.moe, dan graphql.anilist.co**. Ekstensi juga mencoba meminta izin saat ikon toolbar diklik.

## Cara pakai

| Aksi | Cara |
| --- | --- |
| Buka halaman video | `Ctrl+T` (tab baru) atau klik ikon ekstensi di toolbar |
| Ganti tema manual | Tombol kaca pembesar / tekan `S` |
| Sembunyikan video | Ikon mata / tekan `V` |
| Blur cepat | Tekan `B` |
| Layar penuh | Tombol layar penuh / tekan `F` |
| Lihat kartu karakter | Klik avatar karakter di sisi kanan; `←`/`→` ganti karakter, `Esc`/X/klik luar menutup |
| Pengaturan | Ikon slider di kanan atas |
| Kembali ke otomatis | Badge “Dipilih manual · otomatis” atau tombol di pengaturan |

Pencarian manual mencari berdasarkan **judul anime** atau **nama artis** (basis data themes.moe tidak menyediakan pencarian judul lagu). Contoh: `Yahari Ore no Seishun` atau `Nagi Yanagi`.

## Cara kerja

```
music.youtube.com                    background (event page)          halaman video
┌──────────────────┐   YTM_STATE   ┌──────────────────────┐  RESOLVE   ┌──────────────┐
│ content script   │ ────────────► │ state + cache        │ ◄───────── │ HUD + video  │
│ (Media Session)  │ ◄──────────── │ themes.moe matcher   │ ─────────► │ crossfade    │
└──────────────────┘   GET_TRACK   │ AniList (CHARACTERS) │ ◄───────── │ avatar+kartu │
                                   └──────────┬───────────┘ CHARACTERS └──────────────┘
                                              │ POST graphql.anilist.co
                                              ▼
                                         ┌─────────┐
                                         │ AniList │
                                         └─────────┘
```

1. **Content script** di `music.youtube.com` membaca `navigator.mediaSession.metadata` + elemen `<video>` (fallback: scraping player bar), lalu mengirim state ke background.
2. **Background** (event page Firefox) menyimpan state, memasang cache, dan melakukan pencocokan:
   - ambil indeks artis (`GET /api/artists`, di-cache 7 hari) lalu cari hingga 3 kandidat terdekat,
   - kandidat mencakup nama ganda (`LiSA & YOASOBI`, `feat.`, `×`) dan bagian Latin dari nama campuran seperti `TK from 凛として時雨`,
   - ambil tema tiap kandidat (`GET /api/artists/{id}`),
   - pilih tema dengan skor gabungan judul + artis (Dice + token, ambang adaptif); artis yang sangat mirip diprioritaskan supaya judul pendek yang sama tidak salah anime,
   - kalau tidak ada satu pun judul yang lolos ambang (mis. judul resmi versi Inggris berbeda jauh dari judul tema di themes.moe), otomatis pakai **kecocokan terdekat**: tema dengan skor gabungan judul + artis tertinggi dari kandidat artis terdekat, sehingga lagu tetap mendapat tema alih-alih kosong. Perubahan algoritme ini ditandai versi cache agar hasil lama ikut diperbarui.
3. **Halaman video** meminta state secara berkala (tahan terhadap timer throttling di tab background), menampilkan info lagu, dan memutar video klip hasil pencocokan dengan dua elemen `<video>` untuk crossfade.
4. **Karakter utama** (`CHARACTERS`): setelah tema cocok, halaman meminta karakter utama anime itu lewat pesan `CHARACTERS`. `src/characters.js` mencari medianya di AniList (`search` + `type: ANIME`), menyaring kandidat yang **tahunnya sama** dengan tema lalu memilih judul yang paling mirip (romaji/english/sinonim, memakai `textSimilarity`), dan menolak kandidat di bawah ambang kemiripan. Karakter diambil dari `characters(role: MAIN, sort: [ROLE, RELEVANCE, ID], perPage: 6)` beserta seiyuu Jepangnya. Deskripsi dibersihkan dari blok spoiler `~! … !~` dan sintaks markdown lalu dipotong ±300 karakter; tinggi badan hanya diambil jika tertulis di deskripsi.
5. **Cache karakter** disimpan di `storage.local` per anime+tahun selama 30 hari (hasil kosong 3 hari, maksimal 100 entri). Permintaan AniList diantrikan dengan jarak minimum, permintaan identik yang sedang berjalan digabung, header `Retry-After` dihormati saat HTTP 429, dan hasil gagal tidak pernah di-cache. Tombol **Hapus cache pencarian** ikut menghapus cache ini.

Karena timer di tab background bisa di-throttle browser, halaman video memancing state lewat background (`tabs.sendMessage`) sehingga lagu tetap terdeteksi walau tab YouTube Music tidak aktif.

## Batasan yang perlu diketahui

- **Hanya lagu anime** yang ada di AnimeThemes. Lagu non-anime akan menampilkan artwork yang diburamkan (bukan video).
- **Data karakter dari AniList** bisa tidak lengkap: baris yang kosong (mis. ulang tahun atau golongan darah) disembunyikan, dan tinggi badan hanya tampil kalau tercantum di deskripsi karakter. Kalau anime tidak ditemukan dengan tahun dan judul yang cukup mirip, daftar karakter sengaja dikosongkan agar tidak salah anime.
- Pencocokan otomatis memakai kecocokan terdekat, jadi lagu yang tidak ada di AnimeThemes tetap bisa dipetakan ke tema terdekat dari artisnya. Nama artis yang seluruhnya memakai aksara Jepang tanpa bagian Latin, atau artis yang sama sekali tidak ada di indeks themes.moe, tetap tidak cocok; gunakan pencarian manual.
- Video di-stream dari `v.animethemes.moe` dan **bisa berukuran besar** (puluhan MB per klip). Matikan “Video latar” jika kuota terbatas.
- Tidak memutar audio klip (selalu mute) supaya tidak bertabrakan dengan musik.
- Butuh koneksi internet dan tab YouTube Music yang terbuka.
- Karena mengganti halaman tab baru, setiap `Ctrl+T` memuat halaman ini. Kalau tidak diinginkan, hapus `chrome_url_overrides` dari `manifest.json` lalu pasang ulang; halaman tetap bisa dibuka dari ikon toolbar.
- Minimal **Firefox 140** (ESR 140+). Kode sebenarnya cukup butuh Firefox 115+, tetapi manifest memakai `data_collection_permissions` yang dikenali sejak Firefox 140 dan diwajibkan AMO.
- Untuk Chromium (Chrome/Edge/Brave), gunakan proyek `ytmusic-video-newtab`.

## Pengembangan

```bash
npm run check    # validasi manifest + sintaks
npm run icons    # buat ulang ikon PNG
npm run preview  # pratinjau UI tanpa memasang ekstensi
npm run package  # kemas zip untuk AMO -> dist/
```

Opsional, bila punya `npx`: `npx web-ext lint` untuk validasi tambahan ala Mozilla, dan `npx web-ext run` untuk menjalankan Firefox dengan add-on sementara.

`npm run preview` menjalankan server statis; buka `http://localhost:4173/newtab.html?preview=1`. Mode ini memakai data contoh (tanpa API ekstensi). Parameter tambahan:

- `?track=0..5` — pilih contoh lagu
- `?still` — hentikan rotasi lagu contoh
- `?idle` — tampilkan keadaan tanpa YouTube Music
- `?panel=search` / `?panel=settings` — buka panel

### Struktur

```
manifest.json        manifest MV3 Firefox (event page, gecko id, newtab override)
newtab.html          halaman pemutar (tab baru / dibuka dari ikon toolbar)
src/background.js    event page: state, cache, izin situs, buka halaman
src/content.js       pembaca Media Session di music.youtube.com
src/ext.js           pemilih namespace browser.* / chrome.*
src/matcher.js       normalisasi + pencocokan + klien themes.moe
src/characters.js    klien AniList GraphQL + pembersih data karakter
src/newtab.js        UI halaman video (video, crossfade, HUD, panel, avatar & kartu karakter)
src/newtab.css
src/api.js           adapter WebExtension ↔ mode preview
src/preview.js       data contoh untuk mode preview
src/settings.js      pengaturan bawaan
scripts/             check, make-icons, serve, package
icons/               ikon PNG (dibuat oleh scripts/make-icons.js)
docs/                tangkapan layar
```

## Kredit & lisensi

- Data tema & klip video: [AnimeThemes](https://animethemes.moe) melalui [themes.moe](https://themes.moe). Semua hak klip tetap milik pemegang haknya; ekstensi ini hanya menautkan/men-stream, tidak menyalin atau meng-host video.
- Data karakter utama anime: [AniList](https://anilist.co) GraphQL API (`https://graphql.anilist.co`). Ekstensi hanya membaca data publik tanpa akun dan tanpa API key.
- Kode proyek ini bebas dipakai dan dimodifikasi untuk keperluan pribadi.
