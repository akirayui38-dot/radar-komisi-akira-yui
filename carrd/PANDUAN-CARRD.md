# Membuat portofolio di Carrd

Hasil akhirnya satu halaman di `akirayui.carrd.co`. Link Carrd ini dipakai di radar Reddit (komentar dan DM), balasan radar X, tombol di kartu gambar `p/`, dan dashboard online. Halaman portofolio lama di GitHub (`portfolio/`) sekarang otomatis membuka Carrd.

> **Status (22 Desember 2026):** tampilan baru di bawah sudah tayang di https://akirayui.carrd.co/. Yang dipasang: latar gradasi biru, gambar karakter besar, nama Fredoka, tombol menu, Gallery dua kolom, tombol Fiverr per jasa, empat kartu harga, tiga kotak cara pesan, tiga tombol pesan (Fiverr, X, Reddit), dan animasi muncul saat dibuka dan digulir. Jumlah elemennya 46.
>
> Bedanya dengan contoh: kartu harga tersusun satu kolom ke bawah (Carrd tidak bisa menaruh kartu di dalam kolom kartu lain, jadi tidak bisa 2×2), nomor langkah memakai ①②③, dan font Fredoka dan Nunito baru dipakai di bagian atas. Animasi yang terus jalan (karakter melayang, titik berdenyut, kilau tombol) tidak dipasang karena butuh Embed di paket Pro.

## Tampilan baru (Desember 2026)

Contohnya ada di [contoh-tampilan.html](contoh-tampilan.html). Buka file itu di browser untuk melihatnya. Semua bagian di contoh memakai elemen yang ada di Carrd, jadi bisa dibangun ulang di editor tanpa kode.

Yang berubah dibanding situs sekarang:

| Sekarang | Tampilan baru |
|---|---|
| Foto profil kecil | Foto profil lingkaran karakter rambut pirang, sama dengan di dashboard (`carrd/site/img/avatar-baru.jpg`) |
| Font bawaan sistem | Judul pakai **Fredoka**, teks pakai **Nunito** |
| Tidak ada menu | Tombol menu bulat ke tiap bagian dan ke daftar harga |
| Gambar satu kolom, kecil | **Gallery** dua kolom; gambar pertama tiap bagian dibuat lebar |
| Daftar harga teks polos | Empat kartu harga dalam **Container** dua kolom |
| Langkah pesan berupa daftar | Tiga kotak bernomor berdampingan |

### Gambar tidak terpotong dan tanda "Client order"

Situs yang tayang sekarang memakai Carrd Pro Lite, jadi batas elemen akun gratis di bawah tidak berlaku lagi.

- **Saat mengunggah gambar**, Carrd membuka alat potong dengan bidang yang lebih kecil dari gambarnya. Klik ikon potong di kiri atas dua kali sampai bidangnya hilang, baru klik **Accept**. Kalau langsung Accept, pinggir gambar hilang.
- **Pengaturan Gallery**: style `Default`, ukuran gambar `15`. Dengan ukuran itu galeri tetap dua kolom di layar selebar 1280.
- **Tanda centang biru "Client order"** ditempel langsung di file gambar. Hasilnya ada di `carrd/site/order/`. Karya yang sudah ditandai: VTuber kelinci, PFP rambut ungu, PFP berkacamata, dan chibi bertanduk pink.
- **Video preview per jasa** (YouTube): VTuber `Dxiw3xLgCGo`, PNGTuber `h3hi7FZmzQc`, PFP `G4xDG02OYsk`, Chibi VTuber `uPr5kWl4CiM`. Masing-masing ada di bawah galeri jasanya.
- Ilustrasi berlatar penuh `7-illustration-01` (takhta ungu) dan `7-illustration-02` (naga di sungai) juga sudah ditandai.
- **Thumbnail VTuber, PNGTuber, PFP dan chibi** memakai desain dari folder `LAYOUT BARU` sejak 27 Desember 2026. Versi 1600x900 ada di `carrd/site/img/`, versi bertanda ada di `carrd/site/order/`. Di desain ini tanda "Client order" ada di kiri bawah, supaya logo di kiri atas tidak tertutup.
- Tanda ini hanya untuk karya yang benar-benar dipesan klien.

### Jasa Anime character

Bagiannya ada setelah Chibi & emotes, alamatnya `akirayui.carrd.co/#anime`. Harganya: bust-up $35, half body $55, full body $85. Add-on latar: sederhana +$80, detail +$150. Jasa ini belum punya gig di Fiverr, jadi tombolnya membuka profil. Kalau gig-nya sudah ada, ganti link di dua tombol "Custom order on Fiverr" (di bagian karya dan di kartu harga).

### Jasa Stream overlay

Bagiannya ada setelah Anime character, alamatnya `akirayui.carrd.co/#stream`. Isinya satu gambar paket dari pesanan Benjabun (`8-overlay-paket-order`), bertanda "Client order". Lima gambar lama masih ada di `carrd/site/order/`. Harga Stream package mulai $150, tombolnya "Custom order on Fiverr" ke profil.

### Bagian How I draw

Bagiannya ada setelah Stream overlay, alamatnya `akirayui.carrd.co/#process`. Isinya dua gambar tiga tahap (sketsa, line art + warna dasar, hasil jadi): `carrd/site/img/proses-chibi.jpg` dan `proses-pngtuber.jpg`. Sketsanya diambil dari folder layer "SKETSA" di file Clip Studio. Tambahkan hanya proses karya yang benar-benar kamu gambar dan sudah selesai.

### Batas elemen akun gratis

Akun gratis Carrd kabarnya dibatasi sekitar 50 elemen. Satu **Gallery** dihitung satu elemen walau berisi banyak gambar, jadi mengganti gambar-gambar satuan dengan Gallery justru menghemat. Kalau Carrd bilang elemen sudah penuh, buang dulu label kecil "01 · VTUBER" di atas judul tiap bagian, lalu garis pemisah.

Perkiraan jumlahnya: bagian atas 6, empat bagian karya masing-masing 5 sampai 6 (termasuk tombol Fiverr), harga sekitar 11 (15 dengan tombol di kartu), cara pesan 5, penutup 2. Totalnya sekitar 49 sampai 53, jadi tombol di kartu harga yang pertama dilewati kalau elemen penuh.

### Langkah 1. Latar dan halaman

Di **Settings** (ikon roda gigi) lalu **Page**:

| Pengaturan | Isi |
|---|---|
| Background | Gradient, atas ke bawah: `#BFE3FB` ke `#F6FBFF` |
| Container (kartu utama) | Warna `#FFFFFF`, Width `40rem`, Corners `2rem`, Shadow aktif, Padding atas dan bawah `0` |
| Font bawaan (Default text) | Nunito, warna `#2F4258` |

### Langkah 2. Bagian atas

1. Ganti foto profil dengan **Image** berisi `carrd/site/img/avatar-baru.jpg`, karakter yang sama dengan foto di dashboard. Bentuk lingkaran, Width `10rem`. Supaya fotonya tidak terpotong: ubah Shape ke Rectangle, matikan Crop di menu Edit, lalu kembalikan Shape ke Circle.
2. Taruh gambar itu, nama, dan tombol di dalam satu **Container** dengan latar Gradient `#9FD3F7` ke `#FFFFFF` (atas ke bawah), supaya karakternya berdiri di atas langit biru.
3. **Text** nama: `Akira Yui`, font Fredoka Bold, ukuran `3rem`.
4. **Text** keterangan: `Anime-style character artist for VTubers, PNGTubers, PFPs, chibi, emotes and furry characters`, warna `#6F8299`.
5. **Text** label: `● Commissions open`, warna `#1D8A63`, tebal. Kalau bisa diberi latar, pakai `#E3F7EE` dengan sudut bulat penuh.
6. **Buttons** kontak, lebar penuh, sudut `1rem`:
   - `💬 Message me on Reddit`, latar `#FF7A45`
   - `Order on Fiverr`, latar `#1DBF73`
   - `X @AkiraYui_12`, latar `#E8F4FD`, teks `#2F4258`
   - `Instagram @akirayui38`, latar `#FCE4EF`, teks `#B0246B`

### Langkah 3. Menu

Satu elemen **Buttons** dengan lima tombol kecil, sudut bulat penuh, latar putih, garis `#E6EEF6`, teks `#2F4258`:

| Tombol | Link |
|---|---|
| 🎭 VTuber | `#vtuber` |
| 🎙️ PNGTuber | `#pngtuber` |
| 🦊 PFP & furry | `#pfp` |
| 🧸 Chibi & emotes | `#chibi` |
| 💸 Prices | `#prices` |

Nama section break (`vtuber`, `pngtuber`, `pfp`, `chibi`, `prices`) **jangan diubah**, karena radar Reddit membuka alamat seperti `akirayui.carrd.co/#pngtuber`.

### Langkah 4. Tiap bagian karya

Untuk VTuber, PNGTuber, PFP & furry, dan Chibi & emotes:

1. (Pilihan) **Text** label kecil, misalnya `01 · VTUBER`: Fredoka, ukuran `0.8rem`, warna `#4AA8E8`, jarak huruf lebar.
2. **Text** judul: Fredoka Bold, ukuran `1.9rem`.
3. **Text** keterangan, warna `#6F8299`. Tambahkan harga awal di akhir kalimat, misalnya `From $150.`, supaya pengunjung langsung tahu kisaran harganya.
4. **Gallery**: hapus gambar-gambar satuan yang lama lalu masukkan ke sini. Atur 2 kolom, jarak `0.6rem`, sudut `1rem`, dan nyalakan **Lightbox** supaya gambar bisa diperbesar saat diketuk.
5. **Buttons** satu tombol hijau (`#1DBF73`, sudut `1rem`) yang langsung membuka gig Fiverr jasa itu. Teks dan link-nya ada di tabel "Tombol Fiverr per jasa" di bawah.
6. (Pilihan) **Divider** garis putus-putus warna `#E6EEF6` sebelum bagian berikutnya.

### Tombol Fiverr per jasa

| Bagian | Teks tombol | Link |
|---|---|---|
| VTuber | `Order VTuber model on Fiverr ↗` | `https://www.fiverr.com/akira_yui12/create-a-unique-live2d-vtuber-model-with-smooth-rigging` |
| PNGTuber | `Order PNGTuber on Fiverr ↗` | `https://www.fiverr.com/akira_yui12/draw-a-custom-anime-pngtuber-with-expressive-emotions` |
| PFP & furry | `Order PFP or furry art on Fiverr ↗` | `https://www.fiverr.com/akira_yui12/create-a-unique-anime-pfp-based-on-your-character` |
| Chibi & emotes | `Order chibi or emotes on Fiverr ↗` | `https://www.fiverr.com/akira_yui12/design-custom-anime-emotes-for-your-streaming-channel` |

Link ini sama dengan gig yang dipantau radar SEO Fiverr. Tombol "Order on Fiverr" di bagian atas tetap ke profil `fiverr.com/akira_yui12`. Di Carrd, nyalakan pilihan **Open in new tab** untuk tombol-tombol ini supaya halaman portofolio tetap terbuka.

Urutan gambar yang dipakai di contoh:

| Bagian | Gambar |
|---|---|
| VTuber | `1-vtuber-01` sampai `05` |
| PNGTuber | `2-pngtuber-01` sampai `05` |
| PFP & furry | `3-pfp-01`, `3-pfp-02`, `6-furry-01`, `3-pfp-03`, `6-furry-02`, `3-pfp-04`, `3-pfp-05` (merah berantai), `3-pfp-06` (serigala) |
| Chibi & emotes | `5-chibi-02` sampai `06`, `5-chibi-10` |

### Langkah 5. Daftar harga

1. Judul dan keterangan seperti bagian karya.
2. Empat **Container** biasa, satu per kartu, bertumpuk ke bawah. Tiap Container berisi satu **Text** dan satu **Buttons**. Isi Text seperti ini (baris pertama tebal, harga awal warna `#FF7A45`). Di situs, satu kartu dibuat dulu, lalu digandakan dengan Duplicate:

```
🎭 VTuber Live2D
$150 and up
Bust-up $150 · Half body $250 · Full body $350
```

```
🎙️ PNGTuber
$35 and up
Bust-up $35 · Half body $55 · Full body $80
```

```
🧸 Chibi VTuber
$40 and up
Model, ready to rig $40 · With rigging $150 · Rigging + toggle + PFP $200
```

```
🦊 PFP & furry
$25 and up
Headshot $25 · Bust-up $35 · Half body + simple bg $45
```

3. Appearance kartu: latar putih, garis `#DCEBF8` setebal 2px, sudut `1.25rem`, bayangan `#4AA8E81F`, padding `1.5rem`. Carrd menyimpan ini sebagai **Style** yang dipakai bersama, jadi mengubah satu kartu mengubah keempatnya.
4. Di bawah teks tiap kartu, tambahkan tombol kecil hijau `Order on Fiverr ↗` dengan link gig yang sama seperti di tabel "Tombol Fiverr per jasa" (kartu Chibi VTuber memakai link gig chibi). Kalau elemen sudah hampir penuh, lewati tombol di kartu harga ini, karena tiap bagian karya sudah punya tombolnya.
5. Di bawahnya satu **Text** kecil untuk tambahan (add-on VTuber, ekspresi PNGTuber, emote minta harga).

### Langkah 6. Cara pesan dan penutup

1. Judul `How to commission me`.
2. Tiga **Container** biasa bertumpuk, latar `#EAF5FD`, sudut `1.25rem`, tanpa bayangan. Pakai **Style** baru (pilih "Add Style" di Appearance), supaya warnanya tidak ikut mengubah kartu harga. Tiap kotak berisi satu **Text**: nomor (①②③), judul tebal, dan satu kalimat:

| Nomor | Judul | Kalimat |
|---|---|---|
| `1` | `Message me` | `Chat me on Fiverr, X, Reddit or Instagram, whichever you prefer` |
| `2` | `Share your brief` | `Send your references and project details: character, outfit, expressions, deadline` |
| `3` | `Tell me your budget` | `I suggest the best option for your budget, then we start` |

3. **Text** kecil Fredoka: `Message me on`.
4. **Buttons** empat tombol lebar penuh, sudut `1rem`, nyalakan **Open in new tab**:

| Tombol | Warna | Link |
|---|---|---|
| `🟢 Message me on Fiverr` | `#1DBF73` | `https://www.fiverr.com/akira_yui12` |
| `𝕏 Message me on X` | `#14171A` | `https://x.com/AkiraYui_12` |
| `💬 Message me on Reddit` | `#FF7A45` | `https://www.reddit.com/message/compose/?to=AkiraYui_12&subject=Commission%20inquiry` |
| `📷 Message me on Instagram` | `#C13584` | `https://www.instagram.com/akirayui38/` |

   Tombol Fiverr, X dan Instagram membuka profil, karena di sana ada tombol pesan (Contact me di Fiverr, ikon surat di X, Message di Instagram). Tombol Reddit langsung membuka halaman kirim pesan yang sudah terisi.
5. **Text** kecil hak cipta.

### Langkah 7. Animasi saat halaman dibuka

Di editor Carrd, animasi diatur dari tab **Animation** (halaman dan tiap elemen). Saya belum menemukan keterangan resmi apakah semua pilihan ini terbuka untuk akun gratis. Kalau ada yang terkunci, lewati saja; halaman tetap rapi tanpa animasi.

**Animasi halaman.** Pilih halaman (klik area kosong), buka **Animation**, lalu di **On load** pilih `Fade in`, durasi `0.6s`.

**Animasi bagian atas**, dibuka berurutan seperti di contoh. Pilih tiap elemen, buka **Animation**:

| Elemen | Animasi | Durasi | Delay |
|---|---|---|---|
| Container bagian atas (kartu) | Fade up | 0.8s | 0 |
| Gambar karakter | Fade up (atau Zoom in) | 1s | 0.25s |
| Nama "Akira Yui" | Fade up | 0.6s | 0.55s |
| Keterangan | Fade up | 0.6s | 0.7s |
| Label "Commissions open" | Zoom in | 0.5s | 0.85s |
| Tombol kontak | Fade up | 0.6s | 1s |
| Tombol menu | Zoom in | 0.5s | 1.3s |

Delay yang bertingkat membuat isi kepala halaman muncul satu per satu, bukan sekaligus. Jangan lebih dari sekitar 1,5 detik total supaya pengunjung tidak menunggu.

**Animasi saat digulir.** Untuk judul, keterangan, Gallery, tombol Fiverr dan kartu harga di tiap bagian, pilih pemicu **On visible** (muncul saat sampai di layar):

| Elemen | Animasi | Durasi | Delay |
|---|---|---|---|
| Judul bagian | Fade up | 0.6s | 0 |
| Keterangan | Fade up | 0.6s | 0.1s |
| Gallery | Zoom in | 0.7s | 0.2s |
| Tombol Fiverr jasa | Fade up | 0.6s | 0.3s |
| Kartu harga dan kotak cara pesan | Zoom in | 0.6s | 0.1s per kolom |

Kalau pilihan On visible tidak ada, pakai pemicu yang tersedia (misalnya **Section change** atau **Element load**) dengan animasi dan durasi yang sama.

**Ekstra (butuh paket Pro dengan Embed).** Contoh tampilan juga punya karakter yang melayang pelan, titik hijau "Commissions open" yang berdenyut, dan kilau yang lewat di tombol oranye dan tombol Fiverr. Ketiganya memakai kode CSS, jadi hanya bisa dipasang lewat elemen **Embed** di paket Pro. Kodenya ada di `contoh-tampilan.html`, di bagian `/* ---------- animasi ---------- */`. Tanpa Pro, lewati bagian ini.

### Langkah 8. Cek sebelum Publish

1. Lihat pratinjau HP di editor Carrd. Container tiga kolom otomatis bertumpuk di HP, jadi itu wajar.
2. Buka pratinjau dan muat ulang beberapa kali untuk melihat animasinya. Kalau terasa lambat, kurangi delay-nya.
3. Klik **Publish**, lalu buka `akirayui.carrd.co/#pngtuber` dan `akirayui.carrd.co/#prices` di HP. Keduanya harus langsung membuka bagian yang benar.

---

## Cara membuat versi pertama (catatan lama)

Semua gambar sudah disiapkan di folder `carrd/gambar`, diberi nomor sesuai urutan tampil:

| File | Bagian |
|---|---|
| `avatar-baru.jpg` | Foto profil di bagian atas |
| `1-vtuber-01` sampai `06` | VTuber model art |
| `2-pngtuber-01` sampai `07` | PNGTuber |
| `3-pfp-01` sampai `08` | PFP and icons |
| `4-sheet-01` sampai `04` | Character sheets |
| `5-chibi-01` sampai `10` | Chibi and emotes |
| `6-furry-01` sampai `03` | Furry characters |

Teks yang perlu ditempel ada di bagian "Teks siap tempel" di bawah. Teksnya berbahasa Inggris karena kliennya dari Reddit.

## Langkah 1. Daftar dan pilih template

1. Buka https://carrd.co dan klik **Choose a Starting Point**.
2. Pilih template kosong (**Blank**) atau template "Profile" yang sederhana. Template bisa diubah, jadi jangan terlalu lama memilih.
3. Saat Carrd meminta akun, daftar memakai email kamu sendiri. Bagian pendaftaran ini harus kamu yang mengisi.

## Langkah 2. Bagian atas (tampil di semua bagian)

Isi bagian paling atas dengan:

1. **Image**: unggah `avatar-baru.jpg`, bentuk lingkaran.
2. **Text** (judul): nama dan keterangan dari "Kepala halaman".
3. **Buttons**: tiga tombol dari "Tombol kontak".
4. **Buttons** kedua sebagai menu: VTuber, PNGTuber, PFP, Sheets, Chibi, Furry. Arahkan tiap tombol ke `#vtuber`, `#pngtuber`, `#pfp`, `#sheet`, `#chibi` dan `#furry`.

## Langkah 3. Satu bagian per jenis karya

Carrd memakai elemen **Section Break** untuk memecah halaman. Nama section break menjadi alamatnya. Section bernama `pngtuber`, misalnya, bisa dibuka lewat `akirayui.carrd.co/#pngtuber`. Radar memakai alamat seperti ini untuk langsung membuka jenis karya yang dicari klien.

Untuk tiap jenis, dengan urutan vtuber, pngtuber, pfp, sheet, chibi, furry:

1. Tambahkan **Section Break**. Isi namanya persis: `vtuber`, `pngtuber`, `pfp`, `sheet`, `chibi` atau `furry` (huruf kecil semua).
2. Tambahkan **Text** berisi judul dan kalimat pendek bagian itu dari "Teks per bagian".
3. Tambahkan **Gallery**, lalu unggah gambar bagian itu sesuai nomor urutnya. Kalau elemen Gallery terkunci untuk akun gratis, pakai beberapa elemen **Image** biasa.

Bagian pertama setelah bagian atas (vtuber) menjadi tampilan awal saat orang membuka link tanpa tanda `#`. Kalau kamu ingin tampilan awal berisi semua karya, pindahkan bagian PNGTuber atau PFP ke urutan pertama.

## Langkah 4. Bagian bawah (tampil di semua bagian)

Setelah section terakhir, tambahkan Section Break bernama `footer`, lalu:

1. **Text**: "How to commission me" beserta tiga langkahnya.
2. **Buttons**: "Message me on Reddit" dan link Fiverr.
3. **Text** kecil: kalimat hak cipta.

Section bernama `footer` ditampilkan di semua bagian. Kalau ternyata hanya muncul di satu bagian, cari opsi section break untuk menampilkannya di semua section.

## Langkah 5. Terbitkan

1. Klik **Publish**.
2. Pilih **carrd.co subdomain** dan isi `akirayui`. Kalau sudah dipakai, coba `akirayuiart` atau `akirayui-art`.
3. Buka link-nya di HP dan laptop, lalu coba tombol menu dan alamat `#pngtuber`.
4. Kirim link-nya ke saya. Saya akan mengganti link portofolio di radar Reddit dan template komentar.

## Teks siap tempel

### Kepala halaman

Judul:

    Akira Yui

Keterangan:

    Anime-style character artist: VTuber model art, PNGTuber, PFP, character sheets, chibi, emotes and furry

Label kecil:

    Commissions open

### Tombol kontak

| Teks tombol | Link |
|---|---|
| Message me on Reddit | `https://www.reddit.com/message/compose/?to=AkiraYui_12&subject=Commission%20inquiry` |
| Reddit profile u/AkiraYui_12 | `https://www.reddit.com/user/AkiraYui_12/` |
| X @AkiraYui_12 | `https://x.com/AkiraYui_12` |
| Instagram @akirayui38 | `https://www.instagram.com/akirayui38/` |

### Teks per bagian

VTuber:

    VTuber model art
    Anime-style VTuber model art for your debut or a new outfit.

PNGTuber:

    PNGTuber
    PNGTuber models with expressions for streaming.

PFP:

    PFP and icons
    Profile pictures and icons for Discord, Twitch, X and more.

Sheet:

    Character sheets and design
    Original character design, reference sheets, bust, half body and full body.

Chibi:

    Chibi and emotes
    Cute chibi art and emotes for your stream or server.

Furry:

    Furry characters
    Fursonas, anthro and kemonomimi characters in an anime style.

### Bagian bawah

    How to commission me

    1. Send me a message on Reddit with what you need: VTuber model art, PNGTuber, PFP, character sheet, chibi, emotes or a furry character.
    2. Share your references (your OC, outfit, colors, expressions) and your budget and deadline if you have one.
    3. I reply with the price and timeline for your project.

Tombol Fiverr:

| Teks tombol | Link |
|---|---|
| Prefer an order platform? Find me on Fiverr | `https://www.fiverr.com/akira_yui12` |

Hak cipta:

    All artwork © Akira Yui. Please do not reuse or trace.

### Pengaturan situs (Settings)

Title:

    Akira Yui, anime and furry character artist

Description:

    Portfolio of Akira Yui: anime-style VTuber model art, PNGTuber, PFP, character sheets, chibi, emotes and furry characters. Commissions open, message me on Reddit.

Untuk gambar pratinjau saat link dibagikan (Share image), pakai `2-pngtuber-01.jpg`.

## Warna, kalau ingin mirip halaman GitHub

| Bagian | Kode warna |
|---|---|
| Latar (gradasi atas ke bawah) | `#DFF0FC` ke `#FFFFFF` |
| Teks | `#2F4258` |
| Tombol utama (oranye) | `#FF7A45` |
| Tombol kedua (biru) | `#4AA8E8` |
| Label "Commissions open" | latar `#E3F7EE`, teks `#1D8A63` |
