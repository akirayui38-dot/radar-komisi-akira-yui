# Dashboard Akira Yui (ekstensi Chrome)

Klik ikon Radar di toolbar Chrome, dashboard langsung terbuka di tab sendiri. Halaman awalnya **Portofolio**. Pindah ke **Radar** atau **Review** lewat menu kiri; notifikasi lead langsung membuka Radar. Halaman Radar berisi orang yang sedang cari jasa VTuber art, PNGtuber, PFP, chibi, character design atau fursona.

Pemindai jalan di latar belakang selama Chrome terbuka. Tab X dan tab dashboard tidak perlu dibuka. Kalau ada calon klien baru, muncul notifikasi desktop dan angka merah muda di ikon Radar.

Setiap tweet diberi label:

- Beneran cari artist (hijau)
- Waspada (kuning). Ada tanda mencurigakan, cek dulu alasannya.
- Cuma cari engagement (ungu). Akunnya bisa saja asli, tapi postingannya dibuat untuk mengumpulkan balasan, follow atau RT. Masuk tab terpisah.
- Bot atau pancingan (merah). Masuk tab terpisah.

Label ungu dan merah tidak muncul di "Perlu dibalas", tidak memicu notifikasi, dan tidak dihitung di angka ikon Radar.

Alasannya ditulis di kartu, misalnya "Akun baru dibuat 25 hari lalu" atau "40 balasan padahal follower 18 (pola pancingan)".

## Pasang (sekali saja, sekitar 2 menit)

1. Simpan folder `radar-komisi-extension` di tempat yang tidak akan kamu hapus, misalnya `Documents`. Chrome membaca ekstensi langsung dari folder itu.
2. Buka Chrome, ketik `chrome://extensions` di kolom alamat, lalu tekan Enter.
3. Nyalakan **Developer mode** di kanan atas.
4. Klik **Load unpacked**, lalu pilih folder `radar-komisi-extension`.
5. Klik ikon puzzle di toolbar, lalu klik pin di sebelah "Dashboard Akira Yui" supaya ikonnya selalu terlihat.
6. Pastikan kamu sudah login ke x.com di Chrome yang sama.
7. Klik ikon Radar. Dashboard terbuka dan pindaian pertama jalan dalam beberapa detik.

Kalau dulu kamu sempat memasang skrip Tampermonkey "Radar Komisi", matikan skrip itu supaya tidak dobel.

## Pakai harian

1. Biarkan Chrome terbuka. Pemindai membaca 7 pencarian bergantian, satu pencarian tiap 45 detik.
2. Begitu ada notifikasi atau angka di ikon Radar, klik ikonnya.
3. Di tab "Perlu dibalas", tekan salah satu tombol Balas. Jendela balasan X terbuka dengan teks sudah terisi. Cek sebentar, lalu tekan Post sendiri.
4. Tweet yang tidak cocok, tekan Buang.

## Yang bisa kamu atur di dashboard

- Pencarian: centang atau hapus, dan tambah sendiri (misalnya emote atau maskot).
- Template balasan: ada tiga bawaan dengan nada bio kamu dan link Fiverr. Tulis ulang dengan kata-kata kamu sendiri.
- Pengaturan penyaring: kata jasa, kata niat mencari, kata penanda sesama artist, dan jasa yang tidak kamu kerjakan seperti model 3D.
- Ekspor CSV untuk dibuka di Excel.

## Hanya yang benar-benar cari jasa kamu

Tweet baru masuk dashboard kalau memenuhi tiga syarat:

1. Ada kalimat permintaan yang jelas dari pembeli, misalnya "looking to commission", "looking for a ... artist", "need an artist", "#wtb", "lagi cari", "butuh artist", atau "!art".
2. Yang dicari termasuk jasa kamu: VTuber model atau art, PNGTuber, chibi, PFP atau icon, emote, furry atau fursona, dan character design (OC, ref sheet, bust, half body, full body, yume).
3. Tweet itu bukan iklan artist ("lf client", "Looking for a new PFP?", "open for commissions", promo, jual model), bukan balasan di utas orang, dan bukan ajakan cari teman atau moots.

Permintaan yang hanya berisi jasa di luar yang kamu kerjakan langsung dibuang, misalnya model 3D, VRM, rigging, animasi, logo, poster, background, editor video, NFT, atau komik. Kalau satu tweet minta jasa kamu sekaligus jasa lain (misalnya PFP dan logo), tweet itu tetap masuk, tapi skornya turun dan kartunya diberi keterangan "Juga minta di luar jasa kamu".

Setiap kartu menampilkan keterangan hijau "Cari jasa kamu: ...", jadi kamu langsung tahu jenis pesanannya.

Setelah pembaruan ini, lead lama yang tidak memenuhi syarat otomatis dipindah ke tab Dibuang, kecuali yang sudah kamu balas.
## Cara menilai bot atau pancingan

Skor naik kalau akun di bawah 30 hari (+30) atau di bawah 90 hari (+18), postingan di bawah 30 (+15), follower di bawah 20 (+10), follow ratusan akun tapi follower sedikit (+10), foto profil bawaan (+15), bio kosong (+10), username diakhiri 4 angka atau lebih (+10), permintaan umum tanpa budget atau referensi (+8 sampai +15), balasan lebih banyak dari follower (+15), atau menyebut Telegram, WhatsApp, link bio, crypto atau bayar di depan (+20).

Skor turun kalau akun lebih dari setahun, follower di atas 500, bio menyebut VTuber, streaming atau fursona, ada angka budget, atau ada gambar referensi.

Skor 55 ke atas masuk merah, 30 sampai 54 kuning. Umur akun dihitung dari ID akun X, karena hasil pencarian X tidak lagi mencantumkan tanggal pembuatan akun.

## Cara menilai "cuma cari engagement"

Penilaian ini terpisah dari skor bot dan melihat isi postingannya. Tanda yang menaikkan skor:

- Teks yang sama persis diposting beberapa akun berbeda (+35). Ini tanda paling kuat. Di X ada banyak akun yang memakai template "Looking for a talented Live2D artist... Budget isn't an issue... please follow me or share your portfolio".
- Ajakan pamer karya ramai-ramai, misalnya "artists drop your art", "show me your art", atau #artshare (+45).
- Minta like, RT atau follow, misalnya "please follow me", "RTs appreciated", atau "support each other" (+25).
- Bilang "budget isn't an issue" atau "money is no object" (+25).
- Janji "nanti saya cek semua dan hubungi yang cocok" atau "will rate" (+20).
- Balasan lebih banyak dari follower, padahal akunnya kecil (+20). Kalau akunnya juga baru atau budgetnya besar, ditambah lagi (+10).
- Minta artist menaruh portofolio atau rate di balasan (+15). Bobotnya kecil karena pembeli asli juga sering menulis ini.
- Memuji "talented artist" atau menyapa "artists" ramai-ramai tanpa detail proyek (+10).
- Bio akun promosi, giveaway, atau follow-back (+15).

Skor turun kalau postingannya menjelaskan proyek sendiri (karakter, model, debut, referensi, deadline) atau menyebut budget yang wajar.

Skor engagement 45 ke atas masuk ungu, 25 sampai 44 kuning.

Tweet curhat, tips, atau balasan di utas orang lain juga tidak lagi dihitung sebagai calon klien, walaupun menyebut "commission an artist".

## Postingan cari art moots dibuang total

Postingan yang mencari art moots, mutual, atau teman sesama artist tidak masuk dashboard sama sekali, termasuk tidak masuk tab ungu. Contohnya "looking for artmoots", "looking for more artist friends", "need more mutuals", "cari moots artist", atau tagar #artmoots, #artshare dan #artistsupport. Semua pencarian bawaan juga sudah mengecualikan kata moots, artmoots dan mutuals.

## Contoh karya ikut terlampir otomatis

Waktu kamu menekan tombol Balas, radar membaca jenis jasa yang dicari orang itu, lalu memilih 2 layout yang cocok. Layout dari folder `LAYOUT` didahulukan:

- VTuber model atau Live2D: layout 1 sampai 4 (VTuber Model), lalu template VTuber lama
- Chibi atau chibi VTuber: layout 5 sampai 11 (Chibi VTuber), lalu template layout chibi
- Furry, fursona, kemonomimi, catgirl: layout 7, 5, 6 dan 10, lalu PFP furry
- PFP atau icon: layout 12 sampai 15 (PFP Commission), lalu PFP lama
- PNGTuber: layout 16 sampai 18 (PNGTuber Model), lalu template PNGTuber
- Emote: layout 11 dan lembar emote
- Character design, ref sheet, ilustrasi: layout Fiverr, lalu layout 1 dan 3

Layout dipakai bergantian. Yang paling jarang dikirim belakangan ini dipilih duluan, jadi dua orang berturut-turut tidak menerima gambar yang sama. Gambar kecil di kartu lead adalah gambar yang benar-benar akan dikirim. Kalau jenisnya kurang pas, ganti lewat pilihan di kartu itu, atau pilih "Tanpa gambar".

**Di laptop** gambar langsung terlampir di jendela balasan X.

**Di HP** layout ikut sebagai kartu gambar. Radar menambahkan satu link portofolio di akhir teks balasan, dan X menampilkannya sebagai gambar besar di bawah balasanmu. Kamu tidak perlu menyimpan apa pun ke galeri:
1. Ketuk **Balas** di kartu lead. Lembar penawaran menunjukkan layout yang dipilih dan teks balasannya.
2. Ketuk **Balas di X**. Teks dan link sudah terisi.
3. Tunggu sebentar sampai kartu gambar muncul di bawah teks, lalu tekan Post.

Link itu membuka halaman portofolio berisi layout tadi, layout lain dari jenis yang sama, dan tombol order Fiverr. Karena link portofolio sudah ada, balasan dari HP selalu menulis Fiverr sebagai "link in bio". Tombol **Simpan gambar juga** tetap ada kalau kamu mau melampirkan gambarnya langsung.

Halaman portofolio ada di folder `p` dan dibuat oleh `tools\buat-portofolio.ps1`. Kalau set layout berubah, skrip itu perlu dijalankan ulang.
Gambar disalin dari folder `LAYOUT` dan `ASET BARU` ke `radar-komisi-extension\img\samples`, sudah diperkecil supaya cepat diunggah. Folder `Order` tidak dipakai karena isinya karakter klien. Kalau kamu menambah layout baru, kabari saya untuk memasukkannya ke set yang sesuai.
Tombol Post tetap kamu tekan sendiri setelah mengecek teks dan gambarnya. Fitur ini bisa dimatikan di Pengaturan penyaring.

## Supaya tidak ketinggalan lead (notifikasi)

Peluang dapat order paling besar di menit-menit awal, sebelum puluhan artist lain ikut membalas. Radar membantu begini:

- Pemindai membaca satu pencarian tiap 45 detik. Ketujuh pencarian bawaan selesai diputar sekitar tiap 5 menit.
- Setiap calon klien baru yang asli atau perlu dicek muncul sebagai notifikasi desktop terpisah, berjudul "Perlu dibidding: @nama". Isinya potongan tweet, umur tweet, dan dua tombol: Buka dashboard dan Buka tweet. Notifikasinya tidak hilang sendiri sampai kamu klik.
- Hanya tweet yang umurnya di bawah 2 jam yang dibunyikan. Tweet lama yang baru ketemu tetap masuk dashboard, tapi tanpa notifikasi.
- Kalau lead bagus belum kamu buka setelah 15 menit, muncul pengingat "⏰ N calon klien belum kamu balas".
- Di dashboard, kartu yang tweetnya belum 30 menit diberi tanda merah berkedip "SEGERA".
- Lead bot dan "cuma cari engagement" tidak pernah dibunyikan.

### Notifikasi ke HP

Supaya tetap tahu saat jauh dari laptop:

1. Pasang aplikasi **ntfy** di HP (Play Store atau App Store, gratis, tanpa daftar akun).
2. Di dashboard, buka kotak **Notifikasi**, klik **Buat nama acak**, lalu **Simpan**.
3. Di aplikasi ntfy, tekan **+**, lalu ketik nama topik yang sama persis.
4. Klik **Kirim tes** di dashboard. Notifikasinya harus muncul di laptop dan di HP.

Nama topik berfungsi seperti kata sandi: siapa pun yang tahu namanya bisa ikut membaca notifikasinya, jadi jangan dibagikan. Isi notifikasi HP hanya potongan tweet publik dan link-nya.

Catatan: saat diuji pada 18 Desember 2026, server ntfy.sh menolak kiriman yang datang dari halaman web dan dari ekstensi browser (balasan 403 "blocked"). Kalau **Kirim tes** menulis "HP gagal", penyebabnya kemungkinan ini. Pakai dashboard online di bawah untuk memantau dari HP.

### Supaya notifikasi benar-benar muncul

- Laptop menyala dan Chrome terbuka. Tab dashboard tidak perlu dibuka.
- Di Windows, buka Settings, System, Notifications, lalu pastikan Google Chrome diizinkan. Matikan Do not disturb atau Focus kalau sedang menunggu order.
- Di Chrome, buka `chrome://settings/system`, lalu nyalakan "Continue running background apps when Google Chrome is closed" supaya pemindai tetap jalan walau jendela Chrome tertutup.
- Saat laptop sleep atau mati, pemindai berhenti dan HP juga tidak dapat notifikasi.

## Dashboard online (HP dan laptop lain)

Ekstensi di laptop utama tetap menjadi pemindainya. Setiap lead yang ditemukan ikut dikirim ke database Supabase milikmu, lalu bisa dibuka dari HP atau laptop mana pun di:

https://akirayui38-dot.github.io/radar-komisi-akira-yui/web/

Tanda "sudah dibalas" dan "buang" tersinkron dua arah. Balasan dari HP juga ikut dihitung di batas aman laptop, begitu juga sebaliknya.

### Menyiapkan Supabase (sekali saja, sekitar 10 menit)

1. Buka supabase.com, daftar gratis, lalu klik **New project**. Isi nama bebas (misalnya radar-komisi), buat database password, pilih region Singapore, lalu tunggu sampai project siap.
2. Buka menu **SQL Editor**, klik **New query**, tempel seluruh isi file `supabase-setup.sql` dari folder ini, lalu klik **Run**. Harus muncul "Success".
3. Buka **Authentication**, lalu **Users**, klik **Add user**, pilih **Create new user**. Isi email dan password untuk login radar, centang **Auto Confirm User**.
4. Supaya orang lain tidak bisa ikut mendaftar: di **Authentication**, buka **Sign In / Providers**, lalu matikan **Allow new users to sign up**.
5. Buka **Project Settings**, lalu **API Keys** (atau **Data API**). Salin **Project URL** dan **Publishable key** (di project lama namanya **anon public key**). Jangan pakai secret key atau service_role key.

### Menghubungkan ekstensi

1. Di dashboard ekstensi, klik **ONLINE** di bar atas.
2. Isi Project URL, Publishable key, email dan password dari langkah 3, lalu klik **Hubungkan**.
3. Kalau berhasil, kotaknya menulis "Terhubung sebagai ...". Lead yang sudah ada ikut terkirim dalam beberapa menit.
4. Klik **Salin link untuk HP**, kirim link itu ke HP kamu (misalnya lewat WhatsApp ke diri sendiri), buka, lalu login dengan email dan password yang sama.
5. Di HP, pilih **Add to Home Screen** dari menu browser supaya dashboard bisa dibuka seperti aplikasi.

### Yang perlu kamu tahu

- Password tidak disimpan di mana pun. Yang disimpan hanya token login, jadi kamu tidak perlu login ulang setiap hari.
- Laptop utama harus menyala dan Chrome terbuka supaya pemindaian jalan. Dashboard online menulis peringatan merah kalau laptop tidak memberi kabar lebih dari 6 menit.
- Dashboard punya empat halaman. Yang pertama terbuka adalah **Portofolio** (folder karya per jasa dan folder WIP, masing-masing dengan tombol Upload dan tempel Ctrl+V, ditambah link Carrd; video preview ada di dalam folder jasanya). Lead X, Reddit dan Fiverr SEO ada di **Radar** (akhiran alamat `#radar`), dan notifikasi lead langsung membuka halaman itu.
- Folder di Portofolio memperbarui diri sendiri selama halamannya terbuka: hasil upload muncul di dashboard lain dalam sekitar 15 detik, karya yang ditambahkan lewat proyek (`radar-komisi-extension/karya.json`) dalam sekitar 1 menit setelah online.
- Link konten planning ada di halaman **Planning** (akhiran alamat `#plan`), tepat di atas Review. Kotak **Difa** (Reddit dan Instagram) berganti setiap Selasa sampai Senin. Kotak **Juan** (Twitter dan Discord) berisi 7 hari posting; Minggu dan libur nasional tidak dihitung. Geser minggu dengan tombol panah, tempel link, lalu tekan Simpan. Daftar libur nasional ada di `plan.js` dan baru sampai 2027.
- Review klien ada di halaman sendiri: ketuk **Review** di bagian atas dashboard, atau buka alamat dashboard dengan akhiran `#review`. Angka di tombolnya menunjukkan review baru yang belum disetujui.
- Review yang disetujui terpasang sendiri di Carrd. Ekstensi membuka jendela kecil editor Carrd sekitar satu menit, menaruh review di urutan teratas, publish, lalu menutupnya. Syaratnya: Chrome di laptop menyala, sudah login di carrd.com, dan tidak ada tab editor Carrd yang terbuka. Kalau gagal, alasannya tertulis di bawah review dan dicoba lagi 30 menit kemudian. Menyembunyikan review tidak menghapusnya dari Carrd.
- Tombol **Balas** di HP membuka X dengan teks balasan yang sudah terisi dan sekaligus menyalinnya. Contoh karya tidak bisa ikut terlampir otomatis di HP. Tahan gambar contoh di kartu untuk menyimpannya, lalu lampirkan sendiri. Kalau tidak melampirkan gambar, hapus kalimat "attached" dari teks balasan.
- Lead disimpan 14 hari dan riwayat balasan 30 hari, setelah itu dihapus otomatis. Paket gratis Supabase lebih dari cukup untuk ini.
- Data di Supabase hanya bisa dibaca akun yang login. Halaman web-nya sendiri publik, tapi tidak berisi data apa pun sebelum login.

## Pengaman supaya tidak terlihat seperti bot promosi

Akun yang membalas banyak orang dalam waktu singkat dengan teks, gambar dan link yang sama gampang dibatasi X. Radar menjaga ini:

- Jeda minimal 4 menit antar balasan, maksimal 6 per jam dan 20 per hari. Kalau batasnya tercapai, tombol Balas jadi abu-abu dan muncul keterangan kapan boleh membalas lagi. Statusnya tampil di kotak "Batas aman" di sidebar.
- Orang yang sama tidak dibalas lagi dalam 7 hari.
- Tweet yang lebih tua dari 48 jam dilewati.
- Kalimat balasan dipilih acak dari beberapa variasi, dan tidak akan persis sama dengan 15 balasan terakhir. Di template, tulis pilihan kata seperti {Hi|Hello|Hey}.
- Link Fiverr hanya ikut di 1 dari tiap 3 balasan. Sisanya menulis "my Fiverr (link in bio)", karena balasan yang selalu berisi link lebih cepat ditandai spam. Di template, pakai {link}.
- Gambar yang dilampirkan bergantian. Yang paling jarang dikirim belakangan ini dipilih duluan, jadi tiap balasan memakai gambar berbeda.

Semua angka bisa diubah di Pengaturan penyaring, bagian "Batas aman membalas". Satu balasan dihitung saat jendela balasan dibuka, jadi kalau kamu batal memposting, balasan itu tetap terhitung.

Supaya makin aman, ubah sedikit kalimatnya sebelum menekan Post, misalnya sebut nama karakternya atau detail dari permintaannya.

## Radar Reddit (calon klien dari Reddit)

Buka lewat tombol REDDIT di bagian atas dashboard. Radar ini mencari orang di Reddit yang sedang cari artist untuk enam jasa: anime art (termasuk chibi), furry (fursona, anthro, protogen, dan sejenisnya), VTuber, PNGTuber, PFP, dan character sheet atau ref sheet.

Yang digambar harus karakter bergaya anime atau karakter furry:

- Postingan yang menyebut gaya lain dibuang, misalnya realistic, semi-realistic, potret dari foto, hewan peliharaan, pixel art, gaya Disney atau kartun Barat, dan logo. Pengecualiannya kalau postingan itu juga menyebut anime atau furry, misalnya "semi-realistic anime" atau "realistic furry portrait". Postingan seperti itu tetap masuk, dengan catatan supaya kamu cek gayanya.
- Semua permintaan furry ikut masuk, termasuk furry VTuber, furry PNGTuber, fursona ref sheet, dan art full body untuk sona. Kartunya diberi keterangan "Karakter furry". Subreddit furrycommissions juga ikut dibaca.
- VTuber dan PNGTuber boleh masuk tanpa kata "anime", karena hampir semuanya bergaya anime.
- PFP atau character sheet yang tidak menyebut gaya tetap masuk kalau jelas soal karakter (OC, karakter, persona). Kartunya diberi tanda "Gaya belum disebut, cek dulu apakah anime", dan skornya sedikit lebih rendah.
- PFP yang tidak menyebut karakter sama sekali, misalnya "Need a new PFP", dibuang.

Lead lama yang tidak lolos aturan ini otomatis hilang setelah ekstensi dimuat ulang, kecuali yang sudah kamu balas.

Syaratnya cuma satu: kamu sudah login di reddit.com di Chrome yang sama. Radar membaca Reddit memakai login itu, satu permintaan per menit, jadi aman dari batas Reddit.

Reddit sering menolak permintaan yang datang langsung dari ekstensi. Kalau itu terjadi, radar membaca Reddit dari dalam tab reddit.com. Tab reddit.com yang sedang kamu buka dipakai kalau ada. Kalau tidak ada, radar membuka satu jendela old.reddit.com yang diminimalkan. Biarkan jendela itu terbuka. Kalau ditutup, radar membukanya lagi di pindai berikutnya. Kalau Reddit masih menolak, radar membaca halaman old.reddit.com biasa, lalu mengambil isi postingan dari feed RSS Reddit. Catatan pindai menulis berapa isi postingan yang didapat dari RSS, misalnya "isi 25 postingan dari RSS". Kalau tertulis "judul saja", RSS juga gagal dan hanya judul yang terbaca, jadi jauh lebih sedikit postingan yang lolos.

Yang dibaca radar:

- Subreddit cari artist (HungryArtists, commissions, hireanartist, artcommissions, dan beberapa lainnya), dicek tiap 2 menit.
- Subreddit VTuber dan PNGTuber (vtubers, VirtualYoutubers, PNGTuber, NewTubers, dan lainnya), dicek tiap 5 menit.
- Subreddit karakter (characterdrawing, DrawForMe, OCs, forhire), dicek tiap 6 menit.
- Empat pencarian Reddit untuk VTuber, PNGTuber, PFP atau anime, dan character sheet, masing-masing tiap 15 menit.

Daftar ini bisa kamu ubah di kotak Sumber. Subreddit ditulis seperti `/r/HungryArtists+commissions/new`, pencarian ditulis seperti `/search?q=pngtuber commission`.

Postingan yang dibuang:

- Artist yang menawarkan jasa, misalnya judul [For Hire] atau [FH], atau tulisan "comms open".
- Permintaan gratis, revenue share, atau bayar pakai exposure.
- Permintaan di luar jasa kamu, misalnya model 3D, VRM, logo, tattoo, atau web.
- Postingan pamer karya, diskusi, dan NSFW (NSFW bisa dinyalakan di Pengaturan).
- Postingan yang lebih tua dari 72 jam.
- Postingan yang komentarnya sudah lebih dari 20. Klien seperti itu sudah dibanjiri tawaran artist lain. Jumlah komentar dicek ulang setiap pindai, jadi lead yang tadinya sepi lalu jadi ramai juga ikut hilang, kecuali yang sudah kamu balas. Postingan dengan 10 sampai 20 komentar tetap masuk, tapi skornya turun dan kartunya diberi tanda "mulai ramai artist". Batas 20 bisa diubah di Pengaturan. Isi 0 kalau tidak mau ada batas.

Setiap kartu menunjukkan jasa yang dicari, budget kalau disebut, cara klien ingin dihubungi (komentar atau DM), umur dan karma akun pemosting, dan jumlah komentar. Akun yang baru dibuat beberapa hari, karma sangat kecil, atau yang menyebut Telegram, WhatsApp, kripto atau cek turun skornya, karena itu pola penipu yang sering muncul di Reddit.

Cara membalas:

1. Klik Salin komentar dan buka post. Komentar dari template sudah tersalin, tinggal tempel di kolom komentar Reddit lalu kirim.
2. Atau klik Kirim DM. Halaman kirim pesan Reddit terbuka dengan teks yang sudah terisi. Kamu tetap yang menekan Send.
3. Baca dulu aturan subredditnya. Beberapa subreddit melarang artist mengirim DM kalau klien tidak memintanya.

### Halaman portofolio untuk Reddit

Banyak subreddit menghapus komentar yang berisi link Fiverr. Karena itu komentar dan DM dari radar Reddit memakai link halaman portofolio di Carrd:

https://akirayui.carrd.co/

Halaman ini berbahasa Inggris dan diubah lewat editor Carrd (akun Carrd kamu). Isinya galeri karya per jenis (VTuber, PNGTuber, PFP dan furry, chibi dan emote), tombol "Order on Fiverr" ke gig tiap jasa, empat kartu harga sesuai paket Fiverr, tiga kotak cara pesan, dan tombol "Message me on" Fiverr, X dan Reddit. Link Fiverr hanya ada di dalam halaman, jadi tidak pernah tertulis di komentarmu. Halaman lama di GitHub Pages (`portfolio/`) sekarang otomatis membuka Carrd, termasuk bagian yang dituju (misalnya `#pngtuber`).

Link Carrd juga dipakai di tempat lain:

- **Balasan radar X.** Setiap balasan yang membawa link Fiverr ditutup dengan `· Portfolio: akirayui.carrd.co/#bagian`, bagiannya sesuai jenis contoh karya yang dilampirkan. Balasan tanpa link ("link in bio") tidak diberi link Carrd.
- **Kartu gambar di folder `p/`.** Setiap halaman punya tombol "See portfolio & prices" ke bagian Carrd yang cocok, di samping "Order on Fiverr" dan "DM on X". Halaman ini dibuat ulang dengan `tools/buat-portofolio.ps1`.

Link bisa langsung membuka bagian tertentu dengan tambahan di belakangnya: `#vtuber`, `#pngtuber`, `#pfp`, `#chibi` atau `#prices` (daftar harga). Radar memilih bagiannya sendiri sesuai jasa yang dicari klien. Permintaan furry dibuka di `#pfp`, karena karya furry ada di bagian PFP and furry. Permintaan character sheet dibuka di `#vtuber`, karena bagian character sheet sudah dihapus.

Di halaman Radar Reddit:

- Kotak "Portofolio untuk Reddit" berisi link tiap bagian, masing-masing dengan tombol Salin.
- Setiap kartu lead punya tombol "Salin link portofolio" yang menyalin link ke bagian yang cocok.
- Di template, {link} berarti link portofolio, dan {fiverr} berarti link Fiverr kalau suatu saat kamu perlu.
- Template bawaan lama yang menyebut "prices" otomatis diganti template baru, kecuali kalau kamu pernah mengubahnya sendiri.

### Subreddit aman dan ketat

Setiap subreddit diberi label di kartu lead dan di kotak "Subreddit":

- **Aman**: aturannya sedikit dan tidak ada batasan berat.
- **Sedang**: ada larangan yang perlu diingat, misalnya dilarang DM tanpa diminta, dilarang promosi, atau komentar wajib format tertentu.
- **Ketat**: ada batasan link portofolio, syarat umur akun atau karma, atau artist wajib flair, atau AutoModerator pernah menghapus komentarmu di sana.
- **Belum dicek**: aturannya belum dibaca.

Label ini diambil dari tiga sumber:

1. Aturan resmi subreddit. Radar membacanya dua subreddit sekali pindai, lalu mengulanginya seminggu sekali.
2. Balasan AutoModerator ke komentarmu, dicek tiap 10 menit. Kalau AutoModerator menghapus komentarmu, subreddit itu langsung jadi ketat, dan alasannya ditulis di kartu. Radar membaca kotak balasan tanpa menandainya sudah dibaca, jadi notifikasi Reddit-mu tetap ada.
3. Pilihanmu sendiri. Di kotak "Subreddit", ganti "Otomatis" menjadi Aman, Sedang, Ketat atau Sembunyikan. Pilihanmu selalu menang.

r/HungryArtists dulu ditandai ketat karena AutoModerator di sana pernah menghapus komentarmu. Sejak portofolio pindah ke Carrd, situs yang disarankan subreddit itu, radar menandainya Aman, jadi lead-nya tampil dan dibunyikan lagi. Kalau AutoModerator ternyata masih menghapus komentar dengan link Carrd, subreddit itu otomatis kembali Ketat. Kamu juga bisa mengubahnya sendiri di kotak Subreddit, dan pilihanmu tidak ditimpa radar.

Subreddit ketat disembunyikan dan tidak dibunyikan. Untuk melihat lead-nya, matikan "Sembunyikan subreddit ketat" di atas daftar lead. Subreddit yang kamu pilih "Sembunyikan" tidak disimpan sama sekali.

Halaman portofolio sekarang sudah di Carrd, yang diterima r/HungryArtists. Kalau subreddit ketat lain meminta situs berbeda (misalnya ArtStation), isi di Pengaturan, di "Link portofolio untuk subreddit ketat". Komentar dan DM di subreddit ketat lalu memakai link itu. Subreddit lain tetap memakai halaman portofolio biasa.

Sebelum menempel komentar, cek link-nya sekali lagi. Komentar yang dihapus di r/HungryArtists berisi link beranda Reddit, bukan link portofolio.

Gambar di Carrd diganti lewat editor Carrd. Contoh karya untuk balasan X dan kartu gambar `p/` diambil dari `radar-komisi-extension/img/samples`. Kalau kamu menambah gambar baru, kabari saya supaya gambarnya masuk ke jenis yang sesuai dan kartu `p/` dibuat ulang.

Tiap 10 menit radar membaca komentar terbaru dari akun u/AkiraYui_12. Postingan yang sudah kamu komentari otomatis pindah ke Sudah dibalas. Username bisa diganti di Pengaturan.

Notifikasi Reddit muncul di desktop dengan judul "Reddit r/nama: jenis jasa", dan ikut terkirim ke HP lewat dashboard online dan ntfy kalau keduanya sudah dinyalakan. Mengetuk notifikasi di HP langsung membuka postingan Reddit. Lead Reddit yang belum dilihat juga ikut dihitung di angka pada ikon ekstensi.

Lead Reddit belum ikut tampil di dashboard online. Untuk sekarang semuanya ada di halaman Radar Reddit di laptop.

## Radar SEO Fiverr (posisi gig dan riset kata kunci)

Buka dashboard, lalu klik **FIVERR SEO** di menu atas. Setelah memuat ulang ekstensi (versi 3.10.0), radar mulai bekerja sendiri:

- **Hanya gig yang ada di Fiverr.** Ada 26 kata kunci bawaan untuk 4 gig di fiverr.com/akira_yui12: VTuber Live2D, Chibi VTuber, PNGTuber, dan Furry art (link gig ini masih "anime pfp", tapi judul dan tagnya sekarang furry). Kata kunci yang kamu tambahkan sendiri ikut gig yang kamu pilih; kalau belum dipasangkan ke gig, masuk kelompok "Lainnya".
- **Dashboard per gig.** Satu kartu untuk tiap gig (dengan link ke gignya): ramai atau tidak, persaingan, posisi terbaik, berapa kata kunci yang sudah di halaman 1, skor SEO gig, kata kunci terbaik, dan saran singkat. Klik kartu untuk melihat kata kunci gig itu saja.
- **Peta peluang.** Grafik semua kata kunci: makin ke atas makin ramai, makin ke kanan makin ketat. Kotak hijau kiri atas ("Kejar dulu") berisi kata yang paling layak dipakai di judul dan tag. Warna titik: biru = gigmu sudah di halaman 1, oranye = punya gig tapi belum di halaman 1, hijau = belum dipasangkan ke gig. Di sampingnya ada daftar 8 kata kunci yang paling layak dikejar.
- **Peta posisi.** Untuk tiap kata kunci, radar membuka halaman pencarian Fiverr di jendela Chrome yang diminimalkan, mencari gig akira_yui12 sampai halaman 3, mencatat posisinya, lalu menutup jendelanya. Kata kunci yang belum dipasangkan ke gig cukup halaman 1. Satu halaman tiap 20 menit, dan tiap kata kunci dicek ulang setiap 36 jam, jadi putaran pertama butuh sekitar setengah sampai satu hari. Kolom Riwayat menunjukkan naik turunnya posisi.
- **Ramai atau tidak.** Dari halaman 1 radar menghitung jumlah gig pesaing, apakah Fiverr menganggapnya kata populer, jumlah gig iklan (ada iklan berarti ada pembeli), ulasan gig teratas, dan berapa banyak gig dengan ulasan sedikit yang masih bisa masuk halaman 1. Hasilnya: Ramai, Sedang atau Sepi, dengan saran apakah layak dikejar.
- **Audit SEO.** Klik baris kata kunci untuk melihat apakah gig yang diukur sudah memuat kata itu di judul, tag dan deskripsi, apakah kategorinya sama dengan gig teratas, dan kata apa yang dipakai pesaing tapi belum ada di gigmu.
- **Ide kata kunci.** Saran pencarian Fiverr dan frasa dari judul gig teratas. Klik untuk menambahkannya ke riset.
- **Saran judul dan SEO.** Untuk tiap gig: 3 saran judul (sudah dihitung maksimal 80 huruf), 5 tag, dan kalimat pembuka deskripsi, semuanya disusun dari kata kunci gig itu yang paling ramai saat terakhir dicek. Ada tombol Salin untuk menempelkannya di halaman edit gig Fiverr, dan daftar yang perlu dibenahi (kata ramai yang belum ada di judul, slot tag kosong, deskripsi yang tidak menyebut kata utama, subkategori yang berbeda dari gig teratas). Ganti judul sekali saja lalu tunggu beberapa hari sebelum menilai hasilnya.
- **Gig saya.** Judul, tag dan deskripsi dibaca saat halaman gig terbuka. Kalau belum terbaca, buka gignya sekali atau isi sendiri.

Setiap pencarian yang kamu buka sendiri di Fiverr juga ikut dicatat.

Kalau Fiverr menampilkan halaman verifikasi ("It needs a human touch"), radar langsung berhenti dan memberi notifikasi. Klik notifikasinya, selesaikan verifikasinya sendiri, lalu radar lanjut. Radar tidak pernah mengisi verifikasi itu. Kalau verifikasi sering muncul, naikkan jeda di Pengaturan (misalnya 40 menit).

Posisi di Fiverr berbeda untuk tiap pembeli (negara, riwayat, login), jadi anggap angkanya perkiraan. Yang penting arah naik turunnya.

## Batasan

- Pemindai hanya jalan di Chrome (atau Edge) di laptop atau PC. Dari HP, pakai dashboard online.
- Pemindai berhenti kalau Chrome ditutup, dan jalan lagi saat Chrome dibuka.
- Tanpa dashboard online, semua data tersimpan di Chrome kamu sendiri. Dengan dashboard online, lead juga tersimpan di project Supabase milikmu.
- Ekstensi tidak memposting balasan sendiri. X cepat membatasi akun yang membalas otomatis dengan teks promosi.
- Label adalah perkiraan. Baca alasannya sebelum memutuskan.
- Kalau dashboard menulis "Login X dulu di Chrome ini" padahal kamu sudah login, atau X mengubah formatnya lagi dan radar berhenti menangkap tweet, kabari saya untuk disesuaikan.
