// Radar Reddit: logika inti. Membaca daftar postingan Reddit (format .json), lalu memilih yang benar-benar
// mencari artist untuk anime art, VTuber, PNGTuber, PFP atau character sheet.
// Dipakai oleh reddit-bg.js (pemindai), reddit.js (halaman) dan tools/test-reddit.js (uji).
(function (g) {
  'use strict';

  const ME = 'AkiraYui_12';
  const FIVERR_LINK = 'fiverr.com/akira_yui12';
  // Banyak subreddit menghapus komentar berisi link Fiverr, jadi {link} memakai halaman portofolio Carrd ini.
  const PORTFOLIO = 'https://akirayui.carrd.co/';
  // Bagian portofolio yang dibuka lebih dulu, mengikuti jasa yang dicari. Yang lebih spesifik didahulukan.
  // Situs Carrd tidak punya bagian furry dan character sheet: furry ada di bagian PFP, sheet diarahkan ke VTuber.
  const PORT_ORDER = [['stream', 'stream'], ['furry', 'pfp'], ['pngtuber', 'pngtuber'], ['pfp', 'pfp'], ['sheet', 'vtuber'], ['vtuber', 'vtuber'], ['anime', 'anime']];
  function portfolioUrl(want) {
    const hit = PORT_ORDER.find(([k]) => (want || []).includes(k) && !(k === 'stream' && want.includes('vtuber')));
    return PORTFOLIO + (hit ? '#' + hit[1] : '');
  }
  // Template bawaan lama (masih menyebut harga dan dulu berisi link Fiverr). Diganti otomatis kalau belum kamu ubah.
  const OLD_TEMPLATES = {
    comment: "{Hi|Hello|Hey} u/{name}! {I'm Yui, an anime-style artist|Yui here, I draw anime-style characters} and {I'd love to work on this|this sounds like a really fun project} {♡|^-^|:)} I do {jenis}. {Portfolio and prices|Samples and prices}: {link} {Happy to talk details in DM!|Feel free to DM me for details!}",
    dm: "{Hi|Hello} {name}! I saw your post on r/{sub} about {jenis}. I'm Yui, I draw anime-style VTuber, PNGTuber, PFP and character sheet art. You can see my work and prices here: {link}\n\nIf you share your references and budget, I can tell you what fits and how long it takes. {Thank you!|Have a nice day!}"
  };

  /* ---------- sumber yang dipindai ---------- */
  // Satu sumber = satu permintaan ke Reddit. Beberapa subreddit digabung dengan "+" supaya hemat permintaan.
  // everyMin: jeda minimal sebelum sumber itu dibaca lagi.
  const SOURCES = [
    { name: 'Subreddit cari artist', on: true, everyMin: 2, path: '/r/HungryArtists+commissions+hireanartist+artcommissions+Artistsforhire+commissionart+furrycommissions/new' },
    { name: 'Subreddit VTuber dan PNGTuber', on: true, everyMin: 5, path: '/r/vtubers+VirtualYoutubers+PNGTuber+VtuberCommissions+vtuberhelp+NewTubers/new' },
    { name: 'Subreddit karakter dan anime', on: true, everyMin: 6, path: '/r/characterdrawing+DrawForMe+OCs+animeartists+forhire/new' },
    { name: 'Cari: VTuber artist', on: true, everyMin: 15, path: '/search?q=' + encodeURIComponent('(vtuber OR "vtuber model") (artist OR commission) (hiring OR "looking for" OR budget OR paid)') },
    { name: 'Cari: PNGTuber', on: true, everyMin: 15, path: '/search?q=' + encodeURIComponent('pngtuber (hiring OR "looking for" OR commission OR budget OR paid)') },
    { name: 'Cari: PFP dan anime', on: true, everyMin: 15, path: '/search?q=' + encodeURIComponent('(pfp OR "profile picture" OR "anime art" OR "anime style") (hiring OR "looking for an artist" OR budget OR paid)') },
    { name: 'Cari: character sheet', on: true, everyMin: 15, path: '/search?q=' + encodeURIComponent('("character sheet" OR "ref sheet" OR "reference sheet" OR "character design") (hiring OR "looking for" OR budget OR paid)') },
    { name: 'Cari: stream overlay', on: true, everyMin: 15, path: '/search?q=' + encodeURIComponent('("stream overlay" OR "twitch overlay" OR "stream package" OR "stream overlays" OR "twitch overlays") (hiring OR "looking for" OR commission OR budget OR paid)') }
  ];

  const DEFAULTS = {
    on: true,
    me: ME,
    minScore: 55,
    hideNsfw: true,
    notify: true,
    notifyMaxAgeMin: 180,  // hanya bunyikan postingan yang umurnya di bawah ini
    maxAgeHours: 72,       // postingan lebih tua dari ini tidak dimasukkan
    maxComments: 20,       // postingan dengan komentar lebih dari ini sudah diserbu artist lain, dibuang
    hideStrict: true,      // subreddit ketat (aturan berat atau pernah menghapus komentarmu) disembunyikan dan tidak dibunyikan
    altPortfolio: '',      // link portofolio yang diterima subreddit ketat (misalnya Carrd atau ArtStation)
    sources: SOURCES,
    // {a|b} dipilih acak, {name} username Reddit klien, {jenis} jenis jasa yang dicari,
    // {link} halaman portofolio (langsung ke bagian jasa yang dicari), {fiverr} link Fiverr.
    comment: "{Hi|Hello|Hey} u/{name}! {I'm Yui, an anime-style artist|Yui here, I draw anime-style characters} and {I'd love to work on this|this sounds like a really fun project} {♡|^-^|:)} I do {jenis}. {You can see my portfolio here|Some of my work}: {link} {Happy to talk details in DM!|Feel free to DM me for details!}",
    dm: "{Hi|Hello} {name}! I saw your post on r/{sub} about {jenis}. I'm Yui, I draw anime-style VTuber, PNGTuber, PFP, character sheet and furry art. You can see my work here: {link}\n\nIf you share your references and budget, I can tell you the price and how long it takes. {Thank you!|Have a nice day!}"
  };

  /* ---------- jenis jasa yang dicari ---------- */
  // Hanya jasa ini. Postingan tanpa salah satunya tidak dianggap calon klien.
  const WANT = [
    { key: 'vtuber', label: 'VTuber', re: /\b(v ?tubers?|vtubing|live ?2d)\b(?![^.!?\n]{0,25}\b(3d|vrm|vroid)\b)/i },
    { key: 'pngtuber', label: 'PNGTuber', re: /\b(png ?tubers?|gif ?tubers?|pngvtuber|png model|png avatar)\b/i },
    { key: 'pfp', label: 'PFP', re: /\b(pfps?|profile (pic|picture|art|image)s?|icons? art|discord (icon|avatar|pfp)|headshots?|avatar art|twitch (icon|avatar))\b/i },
    { key: 'sheet', label: 'Character sheet', re: /\b(character (sheet|design|ref(erence)?)s?|ref(erence)? ?sheets?|model sheets?|turn ?arounds?|chara(cter)? design|oc (sheet|design|ref)|design (for|of) my (oc|character))\b/i },
    { key: 'furry', label: 'Furry', re: /\b(furry|furries|fursonas?|anthro|kemono(mimi)?|protogens?|sergals?|scalie|avali|my sona)\b/i },
    { key: 'anime', label: 'Anime art', re: /\b(anime|manga[- ]style|chibis?|waifu|husbando|genshin|honkai|hoyoverse|blue archive|jjk|my hero academia|mha)\b(?![^.!?\n]{0,15}\b(review|episode|season|recommend)\b)/i },
    // not: pertanyaan teknis soal overlay (OBS error, cara pasang), bukan mencari pembuatnya.
    { key: 'stream', label: 'Stream overlay', re: /\b(stream(ing)?|twitch|kick|youtube|obs)('?s)? (overlays?|packages?|packs?|layouts?|screens?|scenes?|panels?|graphics|assets?)\b|\b(starting soon|brb|be right back|stream (starting|ending)|intermission) (screens?|scenes?)\b|\b(stream\w*|twitch|vtub\w+|obs)\b[\s\S]*\boverlays?\b|\boverlays?\b[\s\S]*\b(stream\w*|twitch|vtub\w+|obs)\b/i, not: /\bhow (do|does|to|can|did) (i |you |u |we )?(make|fix|add|use|install|set ?up|create|remove|resize|change|turn)\b|\b(not working|isn'?t working|won'?t (load|show|work)|plug-?ins?|crash(es|ed|ing)?|glitch(es|ed|ing|y)?|error|discord overlay|steam overlay|free (stream |twitch )?overlays?)\b/i }
  ];
  function wants(text) { return WANT.filter((w) => w.re.test(text) && !(w.not && w.not.test(text))).map((w) => w.key); }

  /* ---------- harus karakter bergaya anime ---------- */
  // Kata yang jelas menunjuk gaya anime. Hanya kata ini yang bisa mengalahkan tanda gaya lain.
  const ANIME_RE = /\b(anime|animu|manga|chibis?|kawaii|waifu|husbando|bishounen|bishonen|moe|cel[- ]?shad(ed|ing)|japanese (art )?style|jp style|genshin|honkai|hoyoverse|zenless|blue archive|arknights|nikke|hololive|nijisanji|jjk|jujutsu|naruto|one piece|demon slayer|my hero academia|mha|pokemon gijinka|gijinka|ghibli)\b/i;
  // Gaya atau objek di luar karakter anime. Tanpa kata anime yang jelas, postingan dibuang.
  const NONANIME_RE = /\b((photo|hyper|ultra)?[- ]?realis(tic|m)|semi[- ]?realis(tic|m)|painterly|oil painting|portrait of (me|my|us|our)|(pet|dog|cat|family|couple|wedding) portraits?|of my (dog|cat|pet|puppy|kitten|horse|wife|husband|girlfriend|boyfriend|son|daughter|baby|family|parents?)|from (a |my |our )?(photos?|pictures?|selfies?)|caricatures?|pixel ?art|western (cartoon|style|comic)|cartoon ?(style|ish)|disney|pixar|simpsons|rick and morty|gravity falls|south park|comic book style|marvel|dc comics|minimalist|line icon|lineart only|vector (art|logo|illustration)|tattoo|logo|mascot logo|emblem|book cover|album cover|map|landscape|building|architecture|car|product)\b/i;
  // Tanda bahwa yang digambar memang sebuah karakter.
  const CHAR_RE = /\b(characters?|chara|ocs?|original characters?|persona|my (girl|boy|guy|son|daughter|kid|baby|babies|sona|self[- ]?insert)|self[- ]?insert|vtuber|pngtuber|avatar|model|waifu|husbando|girl|boy)\b/i;
  // Karakter furry juga dikerjakan (fursona, furry VTuber, dan sejenisnya).
  const FURRY_RE = /\b(furry|furries|fursonas?|anthro|kemono(mimi)?|protogens?|sergals?|feral|scalie|avali|(my |a )?sona)\b/i;
  function animeCheck(text, want) {
    const anime = ANIME_RE.test(text);
    const furry = FURRY_RE.test(text);
    const non = (text.match(NONANIME_RE) || [])[0];
    const streamer = want.includes('vtuber') || want.includes('pngtuber');
    // Paket stream sering menyebut logo, jadi hanya gaya gambar lain yang membuatnya dibuang.
    const stream = want.includes('stream');
    if (non && !anime && !furry && !(stream && /logo|emblem/i.test(non))) return { drop: 'bukan gaya anime: ' + non.trim() };
    if (anime || furry) return { anime: true, furry, flag: non ? 'Juga menyebut ' + non.trim() + ', cek gayanya' : '' };
    // VTuber dan PNGTuber hampir selalu bergaya anime, jadi boleh lolos tanpa kata "anime".
    if (streamer) return { anime: true };
    // PFP dan character sheet tanpa kata anime: harus jelas karakter, dan diberi tanda untuk dicek.
    if (stream || CHAR_RE.test(text)) return { anime: false, flag: 'Gaya belum disebut, cek dulu apakah anime' };
    return { drop: 'bukan karakter anime' };
  }
  const labelOf = (k) => (WANT.find((w) => w.key === k) || { label: k }).label;

  /* ---------- pola penyaring ---------- */
  // Tanda postingan cari artist (judul bertagar [Hiring] adalah aturan baku r/HungryArtists, r/commissions, dll).
  const HIRING_TAG_RE = /^\s*[\[(]\s*(hiring|lf|lfa|looking for( an?)? artists?|paid|paying|paid request|commission request|buying|wtb|task|job)\s*[\])]/i;
  const HIRING_FLAIR_RE = /\b(hiring|looking for (an )?artists?|lf artist|(?<!un)paid|paid request|commission request|buyer|job)\b/i;
  // Penjual yang menawarkan jasa: dibuang.
  const SELLER_TAG_RE = /^\s*[\[(]\s*(for hire|fh|fhire|forhire|offer(ing)?|selling|open|comms? open|commissions? open|artist|portfolio|ych|adopts?|sale)\s*[\])]/i;
  const SELLER_FLAIR_RE = /\b(for hire|offering|selling|artist|portfolio|commissions open|art share|oc art|fan ?art|my art|artwork|showcase|meme|discussion|humor)\b/i;
  const ASK_RE = /(\b(looking|wanting|want(ing)?|wanna|planning|hoping|trying) to (commission|hire|get)\b|\bcommission (an?|some|one|someone|somebody|artists?)\b|\bhir(e|ing) (an? |some )?(artists?|illustrators?|someone|designers?)\b|\b(looking|searching|hunting) for (an? |some |new |the |a good |an affordable )?([\w'-]+ ){0,4}(artists?|illustrators?|designers?|commission)\b|\b(looking|searching) for (someone|somebody|people) (to|who|that)\b|\bneed (an? |some )?(artists?|illustrators?|designers?|someone to (draw|design|make))\b|\bneed (an? |some |my )?(new )?(pfp|icon|vtuber model|pngtuber|ref ?sheet|character (sheet|design)|model art)\b|\b(where|how) (can|do|should) i (find|get|commission|hire)\b[^.?!\n]{0,40}\b(artists?|vtuber|pngtuber|pfp|model|art)\b|\b(anyone|any ?one|any artists?) (know|recommend|open|available|interested|willing|able)\b|\brecommend (me )?(an? |some )?artists?\b|\bcan (someone|somebody|anyone) (draw|make|design)\b|\bmy budget (is|for)\b|\bbudget\s*[:=]|\bpaying \$?\d|\bwilling to pay\b|\bartists? (wanted|needed)\b|\btaking offers\b|#?\bwtb\b|\blfa\b|\blf (an? )?artists?\b|\b(need|want|looking for|searching for|lf|commission(ing)?) (an? |some |someone for |my |new |custom |cute |animated )*((stream(ing)?|twitch|vtuber|kick|youtube|obs) )*(overlays?|(stream|twitch) (packages?|packs?|layouts?|screens?|panels?|graphics|assets?))\b)/i;
  // Bukan permintaan bayaran atau bukan mencari artist.
  const UNPAID_RE = /\b(unpaid|for free|free of charge|no budget|can'?t pay|cannot pay|exposure|rev(enue)? share|profit share|royalt(y|ies) only|paid in (exposure|credit)|collab(oration)? only|volunteer|for fun only|art trade|trade only)\b/i;
  const NONASK_RE = /(\bi (just )?(finished|made|drew|commissioned|got)\b(?![^.?!\n]{0,30}\b(looking|need|want)\b)|\bcheck out my\b|\bwhat do you (guys )?think\b|\brate my\b|\bscam(med|mer|s)?\b|\bpsa\b|\brant\b|\bhow much (should|do|would) (i|you) charge\b|\bpricing advice\b|\bam i (charging|overcharging)\b|\bas an artist\b|\bdebut(ed)? (today|tonight|last)\b|\bthank(s| you) (to|for)\b)/i;
  const OFFER_RE = /(\b(my |our )?(comms|commissions) (are )?(open|now open)\b|\bopen (for )?(comms|commissions)\b|\btaking commissions\b|\bslots? (open|left|available)\b|\bportfolio in (bio|comments)\b|\bi can (draw|make|do)\b|\bi'?m (an? )?([\w-]+ ){0,2}(artist|illustrator|designer|rigger)\b(?![^.?!\n]{0,40}\b(looking|need)\b)|\bprices? (start|from)\b|\bdm me (for|to order)\b|\bcommission me\b)/i;
  const OFF_RE = /\b(3d (model|vtuber|avatar)|vrm|vroid|blender|rigg?(ing|er) only|only (need|want|looking for) (a )?rigg?(ing|er)|logo|tattoo|comic pages?|webtoon|music|song|video edit(or|ing)?|thumbnails?|web ?design|ui ?\/? ?ux|game dev(eloper)?|programmer|voice actor|writer|merch printing|photograph(y|er)|nfts?|crypto|web3|minecraft skin|roblox)\b/i;
  // Pola penipu di Reddit: bayar di luar, minta email atau nomor, cek palsu, NFT.
  const SCAM_RE = /\b(telegram|t\.me\/|whatsapp|wa\.me|signal app|send (me )?your (email|number|phone)|text me at|google chat|hangouts?|gift ?cards?|cheque|check (payment|deposit)|overpay|zelle|cash ?app|crypto|usdt|btc|bitcoin|ethereum|nfts?|web3|mint)\b/i;
  const N = '\\d+(?:[.,]\\d+)*k?';
  const BUDGET_RE = new RegExp(`([$£€]\\s?${N}(?:\\s?(?:-|–|to)\\s?[$£€]?\\s?${N})?(?:\\s?(?:usd|eur|gbp))?|${N}(?:\\s?(?:-|–|to)\\s?${N})?\\s?(?:usd|dollars?|eur|euros?|gbp|[$£€]))`, 'i');
  const BUDGET_WORD_RE = /\b(budget|paying|pay|willing to pay|offer(ing)?|price range|flexible budget|negotiable)\b/i;
  const DETAIL_RE = /\b(refs?|references?|deadline|by (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|half ?body|full ?body|bust|expressions?|toggles?|outfits?|layers?|layered|psd|for (my|our) (debut|channel|stream|twitch|youtube|server|oc|character)|style (like|similar)|my oc|my character)\b/i;

  /* ---------- membaca .json Reddit ---------- */
  function parseListing(json) {
    const kids = (json && json.data && json.data.children) || [];
    const out = [];
    for (const k of kids) {
      if (!k || k.kind !== 't3' || !k.data) continue;
      const d = k.data;
      if (d.stickied || d.removed_by_category || d.author === '[deleted]') continue;
      const preview = d.preview && d.preview.images && d.preview.images[0] && d.preview.images[0].source && d.preview.images[0].source.url;
      out.push({
        id: d.name || ('t3_' + d.id),
        sub: d.subreddit || '',
        title: d.title || '',
        body: d.selftext || '',
        flair: d.link_flair_text || '',
        author: d.author || '',
        authorFlair: d.author_flair_text || '',
        createdAt: Math.round((d.created_utc || 0) * 1000),
        url: 'https://www.reddit.com' + (d.permalink || ''),
        comments: d.num_comments || 0,
        score: d.score || 0,
        nsfw: !!d.over_18,
        image: preview ? String(preview).replace(/&amp;/g, '&') : ''
      });
    }
    return out;
  }

  /* ---------- menilai satu postingan ---------- */
  // Hasil: { score, want, budget, flags (alasan waspada), good (alasan bagus), drop (alasan dibuang), contact }
  function analyze(p, cfg, author) {
    cfg = Object.assign({}, DEFAULTS, cfg || {});
    const title = p.title || '';
    const body = p.body || '';
    const text = title + '\n' + body;
    const flair = p.flair || '';
    const res = { score: 0, want: [], budget: '', flags: [], good: [], drop: '', contact: '' };
    const drop = (why) => Object.assign(res, { score: 0, drop: why });

    if (cfg.me && p.author && p.author.toLowerCase() === String(cfg.me).toLowerCase()) return drop('postingan kamu sendiri');
    if (p.nsfw && cfg.hideNsfw) return drop('NSFW');
    if (SELLER_TAG_RE.test(title)) return drop('artist yang menawarkan jasa');
    if (SELLER_FLAIR_RE.test(flair) && !HIRING_FLAIR_RE.test(flair)) return drop(`flair "${flair}", bukan cari artist`);

    if (/\b(unpaid|free|no pay|not paid)\b/i.test(flair) || /^\s*[\[(]\s*(unpaid|free)\b/i.test(title)) return drop('permintaan gratis');
    const tagged = HIRING_TAG_RE.test(title) || HIRING_FLAIR_RE.test(flair);
    const ask = tagged || ASK_RE.test(text);
    if (!ask) return drop('bukan mencari artist');
    if (!tagged && OFFER_RE.test(text)) return drop('artist yang menawarkan jasa');
    if (!tagged && NONASK_RE.test(text)) return drop('cerita atau diskusi, bukan mencari');
    if (UNPAID_RE.test(text) && !BUDGET_RE.test(text)) return drop('tidak dibayar');

    res.want = wants(text);
    if (!res.want.length) return drop((text.match(OFF_RE) || ['jenis tidak cocok'])[0]);
    const ac = animeCheck(text, res.want);
    if (ac.drop) return drop(ac.drop);

    let s = tagged ? 65 : 55;
    if (ac.anime) { s += 5; res.good.push(ac.furry ? 'Karakter furry' : 'Karakter bergaya anime'); }
    else s -= 8;
    if (ac.flag) res.flags.push(ac.flag);
    if (tagged) res.good.push(flair ? `Flair "${flair}"` : 'Judul bertanda [Hiring]');
    s += Math.min(10, (res.want.length - 1) * 5);

    const bm = text.match(BUDGET_RE);
    if (bm) { res.budget = bm[0].trim(); s += 12; res.good.push('Menyebut budget ' + res.budget); }
    else if (/\bbudget\b[^.\n]{0,20}\b(open|flexible|negotiable)\b/i.test(text)) { res.budget = 'fleksibel'; s += 6; res.good.push('Budget fleksibel'); }
    else if (BUDGET_WORD_RE.test(text)) s += 3;
    if (DETAIL_RE.test(text) || p.image) { s += 8; res.good.push(p.image ? 'Melampirkan gambar referensi' : 'Menjelaskan detail proyek'); }

    const off = (text.match(OFF_RE) || [])[0];
    if (off) { s -= res.want.includes('stream') && /^logo$/i.test(off) ? 8 : 20; res.flags.push('Juga minta di luar jasa kamu: ' + off); }
    if (SCAM_RE.test(text)) { s -= 30; res.flags.push('Menyebut Telegram, WhatsApp, kripto, cek atau email (pola penipu)'); }
    if (UNPAID_RE.test(text)) { s -= 15; res.flags.push('Menyebut kata seperti exposure atau revenue share'); }

    // Akun pemosting (dibaca dari /user/<nama>/about.json)
    if (author) {
      const days = author.createdAt ? Math.floor((Date.now() - author.createdAt) / 864e5) : undefined;
      if (author.suspended) { s -= 40; res.flags.push('Akun disuspend'); }
      if (days !== undefined) {
        if (days < 7) { s -= 25; res.flags.push(`Akun baru dibuat ${days} hari lalu`); }
        else if (days < 30) { s -= 10; res.flags.push(`Akun masih muda (${days} hari)`); }
        else if (days > 365) res.good.push(`Akun Reddit sudah ${Math.floor(days / 365)} tahun`);
      }
      if (author.karma !== undefined) {
        if (author.karma < 10) { s -= 15; res.flags.push(`Karma cuma ${author.karma}`); }
        else if (author.karma > 500) res.good.push(`Karma ${author.karma}`);
      }
    }
    // Makin banyak komentar, makin banyak artist yang sudah menawarkan diri.
    const maxC = +cfg.maxComments || 0;
    if (maxC && p.comments > maxC) return drop(`sudah ${p.comments} komentar, terlalu ramai`);
    if (maxC && p.comments >= Math.ceil(maxC / 2)) { s -= 8; res.flags.push(`${p.comments} komentar, mulai ramai artist`); }
    else if (p.comments <= 3) res.good.push(p.comments ? `Baru ${p.comments} komentar` : 'Belum ada komentar');

    // Cara klien ingin dihubungi
    if (/\b(comment|reply) (below|here|with)|\b(post|drop|leave) (your )?(portfolio|samples?|links?) (below|in the comments)|\bin the comments\b/i.test(text)) res.contact = 'komentar';
    else if (/\b(dm|pm|message|chat) me\b|\bsend (me )?(a )?(dm|pm|message|chat)\b|\bdms? (are )?open\b/i.test(text)) res.contact = 'dm';
    else if (/\bdiscord\b/i.test(text)) res.contact = 'discord';

    res.score = Math.max(0, Math.min(100, s));
    return res;
  }

  /* ---------- akun pemosting ---------- */
  function parseAbout(json) {
    const d = json && json.data;
    if (!d) return null;
    return {
      createdAt: d.created_utc ? Math.round(d.created_utc * 1000) : 0,
      karma: typeof d.total_karma === 'number' ? d.total_karma : (d.link_karma || 0) + (d.comment_karma || 0),
      suspended: !!d.is_suspended,
      at: Date.now()
    };
  }

  // Komentar kamu sendiri: dipakai untuk menandai postingan yang sudah kamu balas.
  function commentedPostIds(json) {
    const kids = (json && json.data && json.data.children) || [];
    return kids.filter((k) => k && k.kind === 't1' && k.data && k.data.link_id).map((k) => ({ id: k.data.link_id, at: Math.round((k.data.created_utc || 0) * 1000) }));
  }

  /* ---------- aturan subreddit ---------- */
  // Dibaca dari /r/<nama>/about/rules.json. Tiap tanda = aturan yang sering membuat komentar artist dihapus.
  const RULE_TAGS = [
    { key: 'link', label: 'Link portofolio dibatasi', strict: true, re: /\b(portfolio|links?|urls?|websites?|domains?|carrd|artstation|imgur|linktree)\b[^.\n]{0,80}\b(only|must|required|allowed|valid|approved|not allowed|no|banned|removed|whitelist)\b|\b(only|must|no|valid)\b[^.\n]{0,40}\b(portfolio|links?|urls?)\b/i },
    { key: 'account', label: 'Syarat umur akun atau karma', strict: true, re: /\b(account age|accounts? (must|older|younger|under|less than)|days? old|karma (requirement|minimum|threshold)|minimum karma|(comment|post|combined) karma|verified (email|account)|new accounts?)\b/i },
    { key: 'flair', label: 'Artist wajib flair atau verifikasi', strict: true, re: /\b(artist|user) ?flair (is )?(required|needed)|\bmust (have|get|be) (verified|flaired)|\bverification (required|needed)|\bapproved (users?|artists?) only\b/i },
    { key: 'nodm', label: 'Dilarang DM tanpa diminta', strict: false, re: /\b(no|don'?t|do not|never)\b[^.\n]{0,20}\b(dms?|pms?|private messages?|chat requests?|message (op|the op|users?|buyers?|clients?))\b|\bunsolicited (dms?|pms?|messages?|chats?)\b|\bdms? (only )?if (requested|asked|invited)\b/i },
    { key: 'nopromo', label: 'Dilarang promosi', strict: false, re: /\b(no|don'?t|do not)\b[^.\n]{0,15}\b(self[- ]?promo(tion)?|advertis\w*|promotion|soliciting)\b|\bself[- ]?promotion\b/i },
    { key: 'format', label: 'Komentar wajib format tertentu', strict: false, re: /\b(must (include|contain|state|list|post)|required (format|template|info)|follow the (format|template)|include (your )?(prices?|rates|portfolio|examples))\b/i }
  ];
  function parseRules(json) {
    const list = (json && json.rules) || [];
    return list.map((r) => ({ name: r.short_name || '', text: `${r.short_name || ''}. ${r.description || ''}` }));
  }
  // level: aman (sedikit aturan, tanpa batasan berat), sedang, atau ketat.
  function classifyRules(rules) {
    const tags = RULE_TAGS.filter((t) => rules.some((r) => t.re.test(r.text)));
    const strict = tags.some((t) => t.strict);
    const n = rules.length;
    const level = strict || n >= 12 ? 'ketat' : (tags.length || n >= 7) ? 'sedang' : 'aman';
    return { count: n, tags: tags.map((t) => t.key), level, at: Date.now() };
  }
  const tagLabel = (k) => (RULE_TAGS.find((t) => t.key === k) || { label: k }).label;

  // Balasan AutoModerator yang menghapus komentarmu (dari /message/comments.json).
  function autoModRemovals(json) {
    const kids = (json && json.data && json.data.children) || [];
    return kids.filter((k) => k && k.data && /^automoderator$/i.test(k.data.author || '') && /\b(removed|deleted|not allowed|has been filtered)\b/i.test(k.data.body || ''))
      .map((k) => ({ sub: k.data.subreddit || '', at: Math.round((k.data.created_utc || 0) * 1000), reason: String(k.data.body || '').split(/(?<=[.!])\s/)[0].slice(0, 200) }));
  }

  // Bawaan dari bukti nyata: komentar u/AkiraYui_12 di r/HungryArtists dihapus AutoModerator karena link bukan situs portofolio.
  // Sejak portofolio pindah ke Carrd (situs yang disarankan r/HungryArtists), subreddit ini ditandai Aman.
  const SUB_SEED = {
    hungryartists: { name: 'HungryArtists', manual: 'aman', removed: { at: Date.parse('2026-12-21T00:00:00Z'), n: 1, reason: 'Your comment has been removed because your link is not to a valid portfolio website.' } }
  };
  // Tingkat akhir: pilihanmu sendiri > pernah dihapus AutoMod > aturan resmi > belum dicek.
  function subLevel(info) {
    if (!info) return 'belum';
    if (info.manual) return info.manual;
    if (info.removed && info.removed.n) return 'ketat';
    return (info.rules && info.rules.level) || 'belum';
  }
  const LEVEL_NAME = { aman: 'Aman', sedang: 'Sedang', ketat: 'Ketat', sembunyi: 'Disembunyikan', belum: 'Belum dicek' };

  /* ---------- isi template ---------- */
  function spin(s) { return s.replace(/\{([^{}]*\|[^{}]*)\}/g, (_, a) => { const o = a.split('|'); return o[Math.floor(Math.random() * o.length)]; }); }
  // link: link portofolio pengganti (misalnya Carrd atau ArtStation untuk subreddit ketat). Kosong = halaman portofolio bawaan.
  function fill(tpl, p, want, link) {
    const list = (want && want.length ? want : ['anime art']).map(labelOf);
    const jenis = list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] : list[0];
    return spin(String(tpl || ''))
      .replace(/\{name\}/g, p.author || 'there')
      .replace(/\{sub\}/g, p.sub || '')
      .replace(/\{jenis\}/g, jenis)
      .replace(/\{link\}/g, link || portfolioUrl(want))
      .replace(/\{fiverr\}/g, FIVERR_LINK);
  }

  // Ubah path sumber menjadi URL .json lengkap. Path boleh berisi ?parameter.
  function sourceUrl(path, host) {
    const base = 'https://' + (host || 'www.reddit.com');
    const raw = String(path || '').trim();
    if (/^\/search/.test(raw)) return base + raw.replace(/^\/search(\.json)?/, '/search.json') + (raw.includes('?') ? '&' : '?') + 'sort=new&t=week&limit=50&raw_json=1';
    const [p, q] = raw.split('?');
    return base + p.replace(/\/?$/, '') + '.json?' + (q ? q + '&' : '') + 'limit=60&raw_json=1';
  }

  const RedditCore = { ME, FIVERR_LINK, PORTFOLIO, portfolioUrl, OLD_TEMPLATES, SOURCES, DEFAULTS, WANT, wants, labelOf, parseListing, analyze, parseAbout, commentedPostIds, fill, sourceUrl,
    RULE_TAGS, parseRules, classifyRules, tagLabel, autoModRemovals, SUB_SEED, subLevel, LEVEL_NAME };
  g.RedditCore = RedditCore;
  if (typeof module !== 'undefined' && module.exports) module.exports = RedditCore;
})(typeof self !== 'undefined' ? self : this);
