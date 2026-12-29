// Logika inti Radar Komisi Akira Yui: pengaturan bawaan, pembaca data X, skor lead dan skor bot.
// Dipakai oleh background.js (pemindai) dan dashboard.js (tampilan).
(function (g) {
  'use strict';
  const FIVERR = 'fiverr.com/akira_yui12';
  // Halaman portofolio Carrd. Setiap balasan berlink ikut membawa link ke bagian yang cocok dengan jenis jasa.
  const CARRD = 'akirayui.carrd.co';
  const CARRD_PART = { 'VTuber model': 'vtuber', PNGTuber: 'pngtuber', Chibi: 'chibi', Emote: 'chibi', Furry: 'pfp', PFP: 'pfp', 'Character design': 'anime', 'Stream overlay': 'stream' };
  const CARRD_LABEL = { es: 'Portafolio:', pt: 'Portfólio:' };
  function carrdUrl(setLabel) { const part = CARRD_PART[setLabel]; return CARRD + (part ? '/#' + part : ''); }

  /* =========================================================
   * 1. PENGATURAN BAWAAN (bisa diubah di dashboard)
   * ========================================================= */
  const DEFAULT_CONFIG = {
    serviceWords: [
      'vtuber', 'vtube', 'vtuber model', 'vtuber art', 'vtuber artist', 'model art', 'live2d art',
      'pngtuber', 'png tuber', 'character design', 'character designer', 'character sheet',
      'ref sheet', 'reference sheet', 'model sheet', 'oc', 'ocs', 'fursona', 'furry', 'chibi', 'pfp',
      'icon', 'emote', 'emotes', 'anime art', 'anime artist', 'artist', 'illustrator', 'illustration',
      'ilustrator', 'ilustrasi', 'avatar', 'mascot', 'maskot', 'stream overlay', 'twitch overlay', 'stream package'
    ],
    intentWords: [
      'looking for', 'lf', 'lfa', 'lfm', 'need a', 'need an', 'need someone', 'need some', 'i need art',
      'in need of', 'needs a', 'needs an', 'anyone know', 'anyone recommend',
      'recommend', 'recommendations', 'recs', 'hiring', 'looking to commission', 'want to commission',
      'wanna commission', 'commission someone', 'commission an artist', 'who takes commissions',
      'who does commissions', 'anyone open', 'drop your portfolio', 'drop your art', 'drop portfolios', 'show me your',
      'paying', 'pay someone', 'who can', 'who makes', 'where can i', 'want to get', 'searching for',
      'want someone', 'lookingforartist', 'lookingforartists', 'commissionsearch', 'lfartist',
      'mencari artist', 'lagi cari', 'lg cari', 'lagi nyari', 'lg nyari', 'tawarin', 'aku cari', 'mau cari', 'cari artist', 'cari ilustrator', 'cari yang bisa',
      'nyari artist', 'butuh artist', 'butuh jasa', 'mau commission', 'mau komisi', 'mau order', 'mau pesan',
      'ada yang bisa', 'rekomendasi artist', 'rekomen artist', '!art', 'open budget'
    ],
    sellerWords: [
      'comms open', 'commissions open', 'commission open', 'comms are open', 'commissions are open',
      'slots open', 'slot open', 'taking commissions', 'open for commission', 'open commission',
      'my portfolio', 'price list', 'pricelist', 'rt appreciated', 'rts appreciated', 'rt are appreciated',
      "i'm a vtuber artist", 'im a vtuber artist', 'dm for price', 'open comm', 'commission sheet', 'my rates',
      'drawing for', 'emergency comms', 'portfolio day', 'artist trust'
    ],
    // Jasa yang tidak kamu kerjakan. Tweet tetap bisa masuk tapi skornya turun.
    excludeWords: ['3d model', '3d vtuber', 'vrm', 'vroid', 'blender', 'rigger only', 'rigging only', 'video editor', 'thumbnail editor'],
    strictService: true,   // hanya permintaan yang jelas untuk jasa kamu (VTuber, PNGTuber, chibi, PFP, emote, furry, character design)
    minLeadScore: 45,
    scanSeconds: 45,
    notify: true,
    stickyNotify: true,    // notifikasi tidak hilang sendiri sampai kamu klik
    notifyMaxAgeMin: 120,  // hanya bunyikan tweet yang umurnya di bawah ini (menit)
    remindMin: 15,         // ingatkan lead bagus yang belum dibuka setelah sekian menit (0 = mati)
    ntfyTopic: '',         // nama topik ntfy untuk notifikasi HP
    attachSamples: true,
    sound: true,
    queries: [
      { name: 'VTuber art', on: true, q: '("looking for" OR "need" OR "anyone know" OR lf OR lfa OR commission OR budget) (vtuber OR "vtuber model") (artist OR art OR design OR designer) -"comms open" -"commissions open" -moots -artmoots -mutuals -#artshare -filter:retweets' },
      { name: 'PNGtuber', on: true, q: '("looking for" OR "need" OR "anyone know" OR lf OR lfa OR commission OR budget) (pngtuber OR "png tuber") -"comms open" -"commissions open" -moots -artmoots -mutuals -#artshare -filter:retweets' },
      { name: 'Chibi dan PFP', on: true, q: '("looking for" OR "need" OR lf OR lfa OR commission OR budget) (chibi OR pfp OR icon) (artist OR art) -"comms open" -"commissions open" -moots -artmoots -mutuals -#artshare -filter:retweets' },
      { name: 'Character design', on: true, q: '("looking for" OR "need" OR lf OR lfa OR commission OR budget) ("character design" OR "ref sheet" OR "reference sheet" OR "my oc") artist -"comms open" -moots -artmoots -mutuals -#artshare -filter:retweets' },
      { name: 'Furry', on: true, q: '("looking for" OR "need" OR lf OR lfa OR commission OR budget) (fursona OR furry) (artist OR art OR "ref sheet") -"comms open" -moots -artmoots -mutuals -#artshare -filter:retweets' },
      { name: 'Pembeli umum', on: true, q: '("looking to commission" OR "want to commission" OR "commission an artist" OR "looking for an artist" OR "need an artist" OR "lf artist" OR #wtb) -"comms open" -"commissions open" -"lf client" -moots -artmoots -mutuals -#artshare -filter:retweets' },
      { name: 'Stream overlay', on: true, q: '("looking for" OR "need" OR "anyone know" OR lf OR commission OR budget) ("stream overlay" OR "twitch overlay" OR "stream overlays" OR "twitch overlays" OR "vtuber overlay" OR "stream package" OR "stream assets") -"comms open" -"commissions open" -moots -artmoots -mutuals -#artshare -filter:retweets' },
      { name: 'Hashtag LFA', on: true, q: '(#lookingforartist OR #commissionsearch OR #vtubercommission OR #lfartist) -"comms open" -moots -artmoots -mutuals -#artshare -filter:retweets' },
      { name: 'Minta digambar', on: true, q: '("need someone to draw" OR "want someone to draw" OR "looking for someone to draw" OR "can someone draw" OR "taking offers" OR "my budget") (oc OR character OR pfp OR vtuber OR fursona OR "ref sheet" OR emote OR chibi OR art) -"comms open" -"commissions open" -adopt -moots -artmoots -mutuals -#artshare -filter:retweets' },
      { name: 'Ref sheet commission', on: true, q: '("ref sheet" OR "reference sheet") (commission OR budget OR "looking for" OR "taking offers" OR paying OR "need someone") -"comms open" -"commissions open" -adopt -moots -artmoots -mutuals -#artshare -filter:retweets' },
      { name: 'Hashtag komisi', on: true, q: '(#vgen OR #commissionsearch OR #furrycommission OR #artcommission OR #artistsearch) ("looking for" OR "taking offers" OR budget OR need OR wtb OR "to commission") -"comms open" -"commissions open" -moots -artmoots -mutuals -#artshare -filter:retweets' },
      { name: 'Bahasa Spanyol', on: true, q: '("busco artista" OR "busco ilustrador" OR "busco dibujante" OR "quiero comisionar" OR "necesito un artista" OR "busco a alguien que dibuje") (vtuber OR pngtuber OR oc OR personaje OR chibi OR pfp OR emotes OR "ref sheet" OR fursona) -"comisiones abiertas" -moots -filter:retweets' },
      { name: 'Bahasa Portugis', on: true, q: '("procuro artista" OR "procuro ilustrador" OR "procuro desenhista" OR "quero comissionar" OR "preciso de um artista" OR "procuro alguém pra desenhar") (vtuber OR pngtuber OR oc OR personagem OR chibi OR pfp OR emotes OR "ref sheet" OR fursona) -"comissões abertas" -moots -filter:retweets' },
      { name: 'Bahasa Indonesia', on: false, q: '("lagi cari" OR "lg cari" OR "aku cari" OR tawarin OR "cari artist" OR "butuh artist" OR "mau commission" OR "open budget" OR "!art") (vtuber OR pngtuber OR chibi OR ilustrator OR "character design" OR oc) -"open commis" -"open comm" -moots -artmoots -mutuals -#artshare -filter:retweets' }
    ],
    // Pengaman supaya akun tidak terlihat seperti bot promosi.
    safety: {
      minGapMin: 4,        // jeda minimal antar balasan (menit)
      maxPerHour: 6,       // balasan maksimal per jam
      maxPerDay: 20,       // balasan maksimal per hari
      sameUserDays: 7,     // tidak membalas orang yang sama lebih dari sekali dalam sekian hari
      imagesPerReply: 2,   // gambar per balasan (X mengizinkan sampai 4)
      linkEvery: 3,        // dipakai kalau linkAlways dimatikan: link Fiverr ikut di 1 dari sekian balasan
      linkAlways: true,    // link Fiverr selalu ikut di setiap balasan
      maxTweetAgeHours: 48 // jangan membalas tweet yang sudah terlalu lama
    },
    // {a|b|c} dipilih acak setiap kali, {name} nama orangnya, {jenis} jenis contoh karya, {link} link Fiverr atau "link di bio".
    templates: [
      { name: 'Ramah', text: "{Hi|Hello|Hii} {name}! {I'm Yui, a VTuber artist and character designer|Yui here, I draw VTuber and anime characters}. {I'd love to help bring your character to life|Your idea sounds really fun|I'd be happy to work on this with you} {♡|^-^|:)} {A couple of my {jenis} pieces are attached|Attached a few {jenis} samples}, {more on|prices and more samples on} {link}" },
      { name: 'Singkat', text: "{Hey|Hi} {name}! I {do|draw} {jenis} art in a cute anime style {^-^|♡|✨} {Some samples below|A few examples attached}, {my DMs are open|feel free to DM me} {for a quote|if you want details}!" },
      { name: 'Chibi dan PFP', text: "{Hi|Hello} {name}! {Chibi, PFP or full character art|PFPs, chibis and character art}, {I can do all of those|those are my favorite things to draw} {♡|^-^} {Here are a few of mine|Some of my work is attached}. {You can order safely through|Orders go through} {link}" }
    ]
  };

  /* =========================================================
   * 2. INTI: baca data X, skor lead, skor bot
   * ========================================================= */
  const RadarCore = (function () {
    const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wordRe = (w) => new RegExp('(^|[^a-z0-9])' + escRe(w.toLowerCase().trim()) + '(?=[^a-z0-9]|$)', 'i');
    const reCache = new Map();
    function hits(text, words) {
      const t = (text || '').toLowerCase();
      const found = [];
      for (const w of words || []) {
        if (!w || !w.trim()) continue;
        let re = reCache.get(w);
        if (!re) { re = wordRe(w); reCache.set(w, re); }
        if (re.test(t)) found.push(w.trim());
      }
      return found;
    }

    function parseTwDate(s) {
      if (!s) return NaN;
      let d = Date.parse(s);
      if (!isNaN(d)) return d;
      const m = /^\w{3} (\w{3}) (\d{1,2}) (\d\d:\d\d:\d\d) ([+-]\d{4}) (\d{4})$/.exec(s);
      if (m) d = Date.parse(`${m[1]} ${m[2]} ${m[5]} ${m[3]} GMT${m[4]}`);
      return d;
    }

    function normalizeTweet(o) {
      const L = o.legacy || {};
      const u = o.core && o.core.user_results && o.core.user_results.result;
      if (!u || u.__typename === 'UserUnavailable') return null;
      // X punya dua format: format lama (legacy.*) dan format akhir 2026 (details, counts, relationship_counts).
      const D = o.details || {};
      const C = o.counts || {};
      const UL = u.legacy || {};
      const UC = u.core || {};
      const RC = u.relationship_counts || {};
      const TC = u.tweet_counts || {};
      const note = o.note_tweet && o.note_tweet.note_tweet_results && o.note_tweet.note_tweet_results.result;
      const text = (note && note.text) || D.full_text || L.full_text || '';
      if (L.retweeted_status_result || o.retweeted_status_results || /^RT @/.test(text)) return null;
      const handle = UC.screen_name || UL.screen_name || '';
      const avatar = (u.avatar && u.avatar.image_url) || UL.profile_image_url_https || '';
      const media = (L.extended_entities && L.extended_entities.media) || (L.entities && L.entities.media) || o.media_entities2 || o.media_entities || [];
      const num = (v) => (typeof v === 'number' ? v : (typeof v === 'string' && /^\d+$/.test(v) ? +v : undefined));
      const pick = (...vals) => { for (const v of vals) { const n = num(v); if (n !== undefined) return n; } return undefined; };
      const uid = String(u.rest_id || '');
      let userCreated = num(UC.created_at_ms);
      if (userCreated === undefined) userCreated = parseTwDate(UL.created_at || UC.created_at);
      if (isNaN(userCreated)) userCreated = snowflakeTime(uid);
      return {
        id: String(o.rest_id),
        text,
        createdAt: num(D.created_at_ms) !== undefined ? num(D.created_at_ms) : parseTwDate(L.created_at),
        isReply: !!(L.in_reply_to_status_id_str || o.reply_to_results),
        replyCount: pick(C.reply_count, L.reply_count),
        likeCount: pick(C.favorite_count, L.favorite_count),
        quoteCount: pick(C.quote_count, L.quote_count),
        retweetCount: pick(C.retweet_count, L.retweet_count),
        views: pick(o.views && o.views.count),
        hasMedia: Array.isArray(media) && media.length > 0,
        url: `https://x.com/${handle}/status/${o.rest_id}`,
        user: {
          id: uid,
          handle,
          name: UC.name || UL.name || handle,
          bio: (u.profile_bio && u.profile_bio.description) || UL.description || '',
          followers: pick(RC.followers, UL.followers_count),
          following: pick(RC.following, UL.friends_count),
          statuses: pick(TC.tweets, UL.statuses_count),
          createdAt: userCreated,
          oldAccount: isNaN(userCreated) && /^\d{1,11}$/.test(uid), // ID pendek = akun sebelum 2016
          defaultAvatar: !!UL.default_profile_image || /default_profile/.test(avatar),
          blue: !!(u.is_blue_verified || (u.verification && u.verification.is_blue_verified)),
          avatar
        }
      };
    }

    // ID X berformat snowflake menyimpan waktu pembuatan akun.
    function snowflakeTime(id) {
      try {
        if (!/^\d{13,}$/.test(id)) return NaN;
        return Number(BigInt(id) >> 22n) + 1288834974657;
      } catch (e) { return NaN; }
    }

    // Data tweet ditanam X di dalam HTML. Sejak 28 Des 2026 bentuknya JSON biasa di <script type="application/json">,
    // sebelumnya string JSON di dalam script. Dua-duanya dibaca, karena X bisa berganti lagi.
    function extractFromHtml(html) {
      const out = [];
      const ids = new Set();
      const add = (obj) => { for (const t of extractTweets(obj)) if (!ids.has(t.id)) { ids.add(t.id); out.push(t); } };
      const js = /<script\b[^>]*\btype=["']?application\/json\b[^>]*>([\s\S]*?)<\/script>/gi;
      let m;
      while ((m = js.exec(html || ''))) {
        if (!m[1].includes('full_text')) continue;
        try { add(JSON.parse(m[1])); } catch (e) { /* bukan JSON utuh */ }
      }
      const re = /"(\{\\"(?:[^"\\]|\\.)*\})"/g;
      while ((m = re.exec(html || ''))) {
        let obj;
        try { obj = JSON.parse(JSON.parse('"' + m[1] + '"')); } catch (e) { continue; }
        add(obj);
      }
      return out;
    }

    function extractTweets(json) {
      const out = [];
      const seen = new Set();
      (function walk(o, depth) {
        if (!o || typeof o !== 'object' || depth > 80) return;
        if (Array.isArray(o)) { for (const x of o) walk(x, depth + 1); return; }
        if (o.rest_id && o.core && o.core.user_results &&
            ((o.legacy && typeof o.legacy.full_text === 'string') || (o.details && typeof o.details.full_text === 'string'))) {
          const t = normalizeTweet(o);
          if (t && !seen.has(t.id)) { seen.add(t.id); out.push(t); }
        }
        for (const k in o) walk(o[k], depth + 1);
      })(json, 0);
      return out;
    }

    const BUDGET_NUM_RE = /(\$\s?\d|\d[\d.,]*\s?(usd|dollars?|eur|gbp|idr|rb|ribu|juta|jt|k)\b|rp\.?\s?\d|£\s?\d|€\s?\d|\d\s?\$)/i;
    const DETAIL_RE = /(reference|refs?\b|ref sheet|design|deadline|by (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|style|already have|artwork|my oc|fursona|half ?body|full ?body|bust|expressions?|emotes?|toggles?|outfit|tos\b|rigg?er)/i;
    const OFFPLATFORM_RE = /(telegram|t\.me\/|whatsapp|wa\.me|signal app|kik\b|check (my )?bio|link in bio|dm me on discord|discord only|gift ?card|crypto|usdt|btc|cash ?app|paypal f&f|friends and family|upfront fee|deposit first|send your email)/i;
    const VTUBER_BIO_RE = /(vtuber|vtubing|streamer|twitch|youtube|kick\.com|envtuber|idvtuber|pngtuber|debut|content creator|fursona|furry)/i;
    // Pola postingan artist yang memamerkan hasil atau berpromosi (bukan calon klien).
    const SELLER_RE = /(thank(s| you)( so much)?[^.!\n]{0,40}(commission|comm\b|support|trust|order)|commission (completed|done|finished|for @)|(completed|finished|delivered) (a |my )?commission|commissioned by|\bcomm for\b|\b\d+ slots?\b|slots? (left|open|available)|\d+ ?% ?off|\bsale\b|instead of|christmas special|\bych\b|(?<!(if|when) (you|u)('?re| are| r) )open for (commissions|comms|orders)|my (commissions|comms) are (currently |now )?open|looking for your next|commission result|feel free to dm (this|my) account|ご依頼|依頼ありがとう|制作させて|vagas|encerrei|comissões abertas|terima kasih (sudah|telah) (order|commission)|giveaway|\badopts?\b|\bi('| a)?m (also )?an? ([\w-]+ ){0,2}(artist|designer|illustrator|rigger|animator|editor)|\bi can (draw|make|do|help)|we have a profile|\bmy (vgen|portfolio|carrd|ko-?fi)|\bvgen for\b|custom [\w ]{0,20}designs|bring your [\w ]{0,25}to life|(dm|hmu|message) me (to|for)|\bdm (to order|for (details|info|prices?))|order now|(what|which) (kind|type|style) of [\w ]{0,30}(are|r) (you|u) looking (for|to)|if (you'?re|you are|ur|u r) (a |an )?[\w ]{0,25}(and )?(looking|in need)|i want to work (for|with) more|(you )?still looking for an? artist|i saw your (post|tweet)|\brt to (win|enter)|are (you|u) still looking|i'?d love to (help|work|draw)|i would love to (help|work|draw)|looking for (new )?clients|consider commissioning|small artist like me|opening [\w ]{0,30}commissions?|prices? (can )?(range|start)|as an artist|\bartist (for \d|here)|original character by|(commissions?|comms) (are )?(always )?welcome|let'?s create|if anyone need|(need|want|looking for) (a|an|some) [^?\n]{0,60}\?\s*(let'?s|dm|hmu|i can|we can|contact|check)|\bopen (commis|comm|comms|kom|komisi|order)|aku open|barangkali (masih )?(cari|butuh)|bantu aku|ayo yang butuh|yang butuh [\w ]{0,20}(dm|langsung|cek)|sampel comms|cek (pinned|pin|pricelist)|#zonauang|#ychcommission|\bdm aku\b)/i;
    const GENERIC_SVC = new Set(['artist', 'icon', 'avatar', 'illustrator', 'illustration', 'ilustrator', 'ilustrasi', 'mascot', 'maskot', 'oc', 'ocs']);
    const GENERIC_ASK_RE = /(anyone know|does anyone|who knows|looking for (someone|an? artist|a vtuber (artist|maker|modeler))|need someone|recommend (me )?(a|an|some))/i;

    const NONASK_RE = /(how to (get|find|make)|tips? (for|on|to)|i (actually |highly )?(recommend|recc)|(?<!no )\b(chatgpt|midjourney|picrew)\b|(use|using|with) ai\b|\bscams?\b|scammers?|sick of|\bstfu\b|\bdni\b|i will block|reminder (for|to)|\bpsa\b|me whenever|imagine if|shout ?out to|huge shoutout)/i;

    const MOOTS_RE = /(\bart ?moots?\b|#?artmoots?\b|\bmoots?\b|\bmutuals?\b|\bmutualan\b|\bmutu?al(?:an)? art|artist (friends?|buddies|pals|community)|art (friends?|buddies|pals|fam|family)|friends? (who|that) (draw|make art)|(follow|followers?) (back|for follow)|\bf4f\b|\bifb\b|#artshare|#artistsupport|#smallartistsupport|#artistsontwitter|#artistontwitter|#artistonx|#portfolioday|#followtrain|#artcommunity|support (each other|small artists)|cari (moots|mutual|temen|teman) (artist|gambar|ngegambar))/i;

    /* ---- Penilaian niat: benar-benar mencari artist untuk jasa yang Akira Yui kerjakan? ---- */
    // Jasa yang dikerjakan. Label tampil di kartu lead.
    const WANT_SETS = [
      // not: pertanyaan teknis soal overlay (OBS error, cara pasang), bukan mencari pembuatnya.
      { label: 'Stream overlay', re: /\b(stream(ing)?|twitch|kick|youtube|obs)('?s)? (overlays?|packages?|packs?|layouts?|screens?|scenes?|panels?|graphics|assets?)\b|\b(starting soon|brb|be right back|stream (starting|ending)|intermission) (screens?|scenes?)\b|\b(stream\w*|twitch|vtub\w+|obs)\b[\s\S]*\boverlays?\b|\boverlays?\b[\s\S]*\b(stream\w*|twitch|vtub\w+|obs)\b/i, not: /\bhow (do|does|to|can|did) (i |you |u |we )?(make|fix|add|use|install|set ?up|create|remove|resize|change|turn)\b|\b(not working|isn'?t working|won'?t (load|show|work)|plug-?ins?|crash(es|ed|ing)?|glitch(es|ed|ing|y)?|error|discord overlay|steam overlay|free (stream |twitch )?overlays?)\b/i },
      { label: 'VTuber model', re: /\b(v ?tuber|vtubing)\b[^.!?\n]{0,25}\b(model|avatar|art|design|assets?|debut|art ?work)|\blive ?2d\b(?![^.!?\n]{0,20}\brigg?(ing|er)\b)|\b(vtuber|model) art\b|\bmodel (art|design|sheet)\b/i },
      { label: 'PNGTuber', re: /\b(png ?tubers?|gif ?tubers?|pngvtuber)\b/i },
      { label: 'Chibi', re: /\bchibis?\b/i },
      { label: 'PFP', re: /\b(pfps?|icons?|profile (pic|picture|art)|headshots?|avatar art)\b/i },
      { label: 'Emote', re: /\b(emotes?|sub ?badges?|emote stickers?)\b/i },
      { label: 'Furry', re: /\b(fursonas?|furry|anthro|kemono(mimi)?|protogen|sona)\b/i },
      { label: 'Character design', re: /\b(character (design|art|sheet|ref)|chara design|ref(erence)? ?sheets?|model sheet|ocs?|original characters?|my (\w+ )?(characters?|charas?|sillies|silly|kids?|boys?|girls?|guys?|babies|persona|sonas?)|self ?insert|yume(ship)?|couple (art|bust|half ?body|full ?body)|bust|half ?body|full ?body|splash art|anime (art|style|illustration)|character illustration|karakter|ilustrasi karakter)\b/i }
    ];
    // Jasa yang tidak dikerjakan. Tanpa jasa yang cocok, tweet dibuang.
    const OFF_RE = /\b(3d|three ?d|vrm|vroid|blender|low ?poly|rigg?(ing|er|ers)?|animators?|animation|animated|video|editors?|editing|thumbnails?|logos?|graphic design(er)?|posters?|pubmats?|infographics?|ppt|powerpoint|backgrounds?|nfts?|comics?|manga|webtoon|music|mixer|producer|songs?|beats?|tattoos?|figures?|cosplay|roblox|minecraft|game ?dev|developers?|programmers?|voice ?actors?|writers?|scripts?|academic|analy[sz]e|tower defense|ui ?\/? ?ux|web ?design|merch printing|photograph(y|er))\b/i;
    // Kalimat permintaan yang jelas dari pembeli.
    const ASK_RE = /(\b(looking|wanting|want(ing)?|wanna|tryna|trying|planning|hoping) to commission\b|\bcommission (an?|some|one|someone|somebody|artists?)\b|\b(looking|searching|hunting) for (an? |some |new |more |the )?([\w'-]+ ){0,4}(artists?|illustrators?|designers?)\b|\b(looking|searching|hunting) for (someone|somebody|people) (to|who|that|i can)\b|\b(looking|searching) for (an? |some |new |my next )*(pfp|icon|chibi|emotes?|ref ?sheet|vtuber (model|art)|pngtuber|character design|commission)\b|\bneed (an? |some |someone|somebody)?\s?(artists?|illustrators?|someone to draw|somebody to draw|designers?)\b|\bneed (an? |some )?(new )?(pfp|icon|chibi|emotes?|ref ?sheet|vtuber model|pngtuber( model)?|character design)\b|\bhiring (an? )?(artists?|illustrators?)\b|\b(need|want|looking for) (someone|somebody) to draw\b|\bcan (someone|somebody|anyone|any artists?) draw\b|\btaking (art )?offers (for|on) (an? |my |some )|\bmy budget (is|for)\b|\bartists? (wanted|needed)\b|#?\bwtb\b|#lookingforartists?\b|#commissionsearch\b|#artsearch\b|#lfa\b|\blfa\b|\blf ?(an? )?(artists?|illustrators?|someone)\b|\b(anyone|any ?one) (know|recommend|have recs?|has recs?|open for)\b|\brecs? for (an? )?(artist|pfp|chibi|vtuber)|\b(lagi|lg|aku|mau|mo) (cari|nyari)\b|\bcari (artist|ilustrator|yang bisa)\b|\bbutuh (artist|jasa|ilustrator)\b|\bmau (komis|komisi|commission|order)\b|\bopen budget\b|!art\b|\b(need|want|looking for|searching for|lf|commission(ing)?) (an? |some |someone for |my |new |custom |cute |animated )*((stream(ing)?|twitch|vtuber|kick|youtube|obs) )*(overlays?|(stream|twitch) (packages?|packs?|layouts?|screens?|panels?|graphics|assets?))\b)/i;
    // Artist yang menawarkan jasa, menjual, atau pamer hasil.
    const OFFER_RE = /(\blooking for (people|someone|anyone) (who|that) (are |is )?(want|need)|\blf ?(clients?|commissioners?|comms?|orders?)\b|\blooking (for|to get) (more |new )?(commissions?|clients?|work|projects?|customers?)\b|\blooking to be commissioned\b|\b(available|open) for (commissions?|comms?|work|orders?)\b|\b(selling|for sale|looking for a (new )?home)\b|\bpromo\b|\bget \d+ free\b|\brecent creations?\b|\bportfolio ?[:🖇]|\bdm for (any )?inquir|\bif anyone need|\bhmu if (any ?one|you)|\bfor your (own )?(fursona|oc|ocs|character|vtuber|channel|stream)\b|\b(bring|turn|give) your\b|\blet'?s (turn|give|bring|create|make)\b|#newprofilepic|\bthank(s| you)( so much)? (to )?@|\bmade my\b|^\s*(are you |)looking for (an? |some |new )?[^.?!\n]{0,70}\?)/i;
    // Penjual overlay: "Need a stream overlay? ..."
    const OFFER_OVERLAY_RE = /(^|[.!\n])\s*(do you )?(need|want|looking for) [^.?!\n]{0,40}\b(overlays?|stream (package|pack|assets)s?)\b[^.?!,\n]{0,30}\?/i;
    // Bukan permintaan jasa (cari teman, minta masukan, curhat).
    const NOTREQ_RE = /\blooking for (some |more |new |genuine )?(feedback|friends?|buddys|buddies|moots|mutuals|people to (play|game|stream)|players?|teammates?|a team)\b|\bi wish there was\b|\bthinking about whether\b|\bconvince people\b|\bai bros\b|\b(adopts?|ota|bta)\b/i;
    const CJK_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff66-\uff9f]/g;
    // Artist yang menawarkan jasa dengan kalimat "kalau kamu butuh ..., aku bisa". Dibuang walau ada kata "need emotes".
    const OFFER2_RE = /(\bif (you|u|ya|y'?all|anyone|any ?one|someone|somebody|people)( guys| all)? (ever )?(need|needs|want|wants|are looking for|r looking for|looking for) (an? |some |any |new |cute )?(custom )?((stream |twitch )?overlays?|stream packages?|emotes?|chibis?|art|artwork|pfps?|icons?|vtuber|pngtuber|refs?|ref sheets?|characters?|designs?|commissions?|illustrations?|drawings?|sub badges?|stickers?)\b|\bi (got ?(chu|cha|you|u))\b|\bi gotchu\b|\b(lowering|lowered|lower|raising|raised|new|updated|cheap|cheaper|discounted|reduced?) (my |the )?(prices?|rates?|commission prices?)\b|\bmy (prices?|rates?|price ?list|pricelist|price ?sheet|tos|menu|shop|store|slots?|queue|waitlist)\b|\b(verified|reviews?|rating|shop|store|profile) on (drawmarket|vgen|ko-?fi|fiverr|skeb|artistree|etsy)\b|\b(taking|accepting|doing) (commissions?|comms?|orders?|requests?)\b|\bmy commissions? (info|sheet)\b|\bcommissions? (info )?(in|on) (my )?(bio|pinned)\b|\bcheck (out )?my (pinned|portfolio|work|art|shop|carrd)\b|\bkalau (kamu|kalian|ada yang) (butuh|mau|perlu)\b|\bharga (murah|terjangkau|promo|turun)\b|#(commissions?|comms?)open\b|#opencomm?(ission)?s?\b)/i;
    // Nama atau bio akun yang jelas akun jualan jasa.
    const SELLER_PROFILE_RE = /((comms?|commissions?|komisi) (are |is )?(open|opened|buka)|\bopen (comms?|commissions?|komisi)\b|\bdrawmarket\b|\bvgen\b|\bskeb\b|\bartistree\b|\bcommissions? (info|in bio)|\bc:\s?open\b|\bcomms?:\s?open\b)/i;
    // Kalimat pembeli yang kuat: tetap lolos walau nama akunnya mirip akun jualan.
    const STRONG_ASK_RE = /(\b(looking|wanting|want(ing)?|wanna|planning|hoping) to commission\b|\b(someone|somebody|an? artist) (i|we) (can|could) commission\b|\bsomeone to commission\b|\bcommission (an?|someone|somebody) (artist|to)\b|\b(looking|searching) for an? ([\w'-]+ ){0,3}artist\b|#?\bwtb\b|#lookingforartists?\b|\blfa\b)/i;
    // Akun artist: bio atau nama yang menyebut dirinya artist, illustrator, akun art, atau menerima komisi.
    const ARTIST_BIO_RE = /(\b(full[- ]?time|part[- ]?time|digital|freelance|professional|indie|hobby|furry|vtuber|anime|character|concept|pixel|chibi|2d|3d)\s+(artist|illustrator|animator|rigger)\b|\billustrator\b|\bart acc(ount)?\b|\bartist (and|&|\/|\|) ?(vtuber|streamer|designer)\b|\bcommissions?\s*(\W|$)|\bko-?fi\.com|\bart\s*[•|·,/]\s*illustrations?\b|\bi (draw|make art|do art)\b)/i;
    const ARTIST_NAME_RE = /(\bartist\b|\bart\b|\bdraws\b|\bcomms?\b|_art\b|art$)/i;
    // Kalimat yang ditulis artist tentang karyanya sendiri.
    const ARTIST_TEXT_RE = /(\bi (drew|painted|sketched|doodled|finished|colored|coloured) (this|these|her|him|them|it|my|a|an|some|the)\b|\bmy clients?'?s?\b|\b(for|from) (a|my) client\b|\bcomm(ission)?(ed)? (for|of) @\w+|\bthank(s| you) for commissioning\b|\bcommission (done|complete|completed|finished)\b|\bfinished (a |another )?commission\b)/i;
    // Bukan permintaan komisi: mencari siapa artist sebuah gambar.
    const FINDART_RE = /(\b(artist|person|someone|account) who (drew|made|did|posted)\b|\bany(one|body) know (the|this|that|who|what) (artist|post|account)\b|\bwho (drew|made) (this|that|it)\b|\bfind (the|this|that) (artist|post)\b|\bsauce\b)/i;
    // Kalimat yang menyebut komisi tapi tidak sedang mencari: menolak, berandai-andai, atau curhat.
    const NEGASK_RE = /(\b(don'?t|dont|do not|never|won'?t|will not|can'?t|cant|cannot|couldn'?t|not|no longer|refuse to|stopped)\b(?!\s+know\b)(\s+[\w']+){0,3}?\s+(commission(ing)?|hir(e|ing))\b|\bif i (ever |could |were to |had money to )?commission\b|\b(some ?day|one day|eventually) i('ll| will| wanna| want to)? commission\b|\b(instead of|rather than) (commissioning|commission|paying)\b|\bwhy would (i|anyone) commission\b|\bcuz i know (their|artists?)\b)/i;
    // LFA juga singkatan liga MMA (Legacy Fighting Alliance), jadi tweet olahraga tarung dibuang.
    const SPORT_RE = /\b(mma|ufc|bellator|pfl|tko|octagon|boxing|kickboxing|jiu[- ]?jitsu|bjj|legacy fighting)\b|#lfa\d+/i;
    // WTB juga dipakai untuk beli barang (doll, merch, photocard), bukan cuma beli art.
    const MERCH_RE = /\b(dolls?|plush(ies)?|merch|figures?|figurines?|nendoroids?|photocards?|acrylics?|keychains?|standees?|preloved|bnib|condi|ongkir)\b/i;
    const ARTWORD_RE = /\b(commissions?|comms?|artists?|draw(ing)?|art|ych|adopts?|slots?|illustrations?|pfp|icon|emotes?|ref ?sheet|vtuber model|pngtuber|chibi|character design|ocs?|fursona|vtuber)\b/i;
    const NFT_RE = /\b(nfts?|ethereum|web3|crypto|solana|on[- ]chain|whitelist|airdrop|mint(ing)? (soon|live|now|date))\b/i;
    // Kalimat pembeli dan jenis karakter dalam bahasa Spanyol, Portugis, Prancis, Jerman dan Italia.
    const ASK_ML_RE = /(\bbusco (a )?(un |una )?(artistas?|ilustrador(a|es)?|dibujante)|\bbuscando (a )?(un |una )?(artistas?|ilustrador)|\bquiero (comisionar|encargar)|\bcomisionar (a )?(un|una|alguien)|\bnecesito (un |una )?(artistas?|ilustrador|dibujante)|\bprocuro (um |uma )?(artistas?|ilustrador|desenhista)|\bprocurando (um |uma )?(artistas?|ilustrador)|\bquero (comissionar|encomendar)|\bpreciso de (um |uma )?(artistas?|ilustrador|desenhista)|\b(je )?(cherche|recherche) (un |une )?(artistes?|illustrat|dessinat)|\bbesoin d'?un(e)? (artiste|illustrat|dessinat)|\b(ich )?suche (einen |eine )?(künstler|kuenstler|zeichner|illustrator)|\bbrauche (einen |eine )?(künstler|kuenstler|zeichner)|\bin auftrag geben\b|\bcerco (un |una )?(artist[ai]|illustrat|disegnat)|\bvorrei commissionare|\bho bisogno di (un |una )?(artist[ai]|illustrat))/i;
    const CHAR_ML_RE = /\b(personajes?|personage(m|ns)|personnages?|charakter(e|design|s)?|personaggi?o?|dise[ñn]o de personaje|ficha de referencia|fiche de r[ée]f[ée]rence|referenzblatt|mi oc|meu oc|mon oc|mein oc|il mio oc)\b/i;
    function wants(text) {
      const w = WANT_SETS.filter((s) => s.re.test(text) && !(s.not && s.not.test(text))).map((s) => s.label);
      if (!w.includes('Character design') && CHAR_ML_RE.test(text)) w.push('Character design');
      if (!w.includes('VTuber model') && /\bmodel[oe]s? (de |para |da |do |pra )?(mi |meu |minha |um |una? )?(vtuber|live ?2d)\b|\b(vtuber|live ?2d) model[oe]\b/i.test(text)) w.push('VTuber model');
      return w;
    }

    function leadScore(t, cfg) {
      const text = t.text || '';
      const want = wants(text);
      const svc = want.length ? want : hits(text, cfg.serviceWords);
      const base = { svc, want, intent: [], seller: [], exclude: [] };
      if (MOOTS_RE.test(text)) return Object.assign(base, { score: 0, seller: ['moots'] });
      // Tweet berbahasa Jepang, Cina, Korea atau Indonesia dibuang.
      const lang = detectLang(text);
      if (DROP_LANGS.has(lang)) return Object.assign(base, { score: 0, lang, exclude: ['bahasa ' + LANG_NAME[lang]] });
      if (cfg.strictService !== false) {
        let ask = ASK_RE.test(text) || ASK_ML_RE.test(text) || hits(text, cfg.intentWords).some((w) => /commission|wtb|lfa|cari|butuh|hiring/i.test(w));
        // "LFA" saja belum cukup: harus ada kata soal gambar, karena #LFA juga dipakai untuk liga MMA.
        if (ask && !ASK_RE.test(text.replace(/#?\blfa\b/gi, ' ')) && !ASK_ML_RE.test(text) && !/\b(art|artists?|draw(ing)?|commissions?|pfp|icon|vtuber|pngtuber|emotes?|chibi|ref ?sheet|ocs?|fursona|illustrat\w*)\b/i.test(text)) ask = false;
        const prof = t.user ? `${t.user.name || ''} ${t.user.bio || ''}` : '';
        // Artist sering memasang #lookingforartist di postingan karyanya, jadi tagar tidak dihitung sebagai permintaan kuat.
        const strongAsk = STRONG_ASK_RE.test(text.replace(/#\w+/g, ' '));
        const artistProfile = SELLER_PROFILE_RE.test(prof) || ARTIST_BIO_RE.test((t.user && t.user.bio) || '') || ARTIST_NAME_RE.test((t.user && t.user.name) || '');
        const offer = OFFER_RE.test(text) || OFFER2_RE.test(text) || OFFER_OVERLAY_RE.test(text) || SELLER_RE.test(text.replace(/#zonauang/gi, '')) || hits(text, cfg.sellerWords).length > 0
          || ARTIST_TEXT_RE.test(text) || (artistProfile && !strongAsk);
        if (NFT_RE.test(text)) return Object.assign(base, { score: 0, exclude: ['NFT atau kripto'] });
        if (SPORT_RE.test(text)) return Object.assign(base, { score: 0, exclude: ['tweet olahraga'] });
        if (MERCH_RE.test(text) && !ARTWORD_RE.test(text)) return Object.assign(base, { score: 0, exclude: ['beli barang, bukan art'] });
        if (FINDART_RE.test(text)) return Object.assign(base, { score: 0, exclude: ['mencari artist sebuah gambar'] });
        if (NEGASK_RE.test(text)) return Object.assign(base, { score: 0, exclude: ['tidak sedang mencari artist'] });
        // Untuk stream overlay, "graphic designer" dan "stream background" masih termasuk jasa kamu.
        const offText = want.includes('Stream overlay') ? text.replace(/\b(graphic design(er)?s?|backgrounds?)\b/gi, ' ') : text;
        const off = (offText.match(OFF_RE) || [])[0];
        const reply = t.isReply || /^\s*@\w/.test(text);
        if (!ask || offer || reply || NOTREQ_RE.test(text) || (NONASK_RE.test(text) && !/\bwtb\b/i.test(text))) return Object.assign(base, { score: 0, seller: offer ? ['offer'] : [] });
        if (!want.length) return Object.assign(base, { score: 0, exclude: off ? [off] : ['jenis tidak jelas'] });
        let s = 60 + Math.min(10, (want.length - 1) * 5);
        if (BUDGET_NUM_RE.test(text) || /\bbudget\b/i.test(text)) s += 10;
        if (PROJECT_RE.test(text) || DETAIL_RE.test(text)) s += 10;
        if (off) s -= 25; // ada jasa yang cocok, tapi juga minta hal di luar jasa kamu
        if (hits(text, cfg.excludeWords).length) s -= 25;
        return Object.assign(base, { score: Math.max(0, Math.min(100, s)), intent: ['minta'], exclude: off ? [off] : [] });
      }
      if (!svc.length) return { score: 0, svc, intent: [], seller: [], exclude: [] };
      // Cari art moots atau teman sesama artist: dibuang total, tidak masuk dashboard.
      if (MOOTS_RE.test(text)) return { score: 0, svc, intent: [], seller: ['moots'], exclude: [] };
      const intent = hits(text, cfg.intentWords);
      const seller = hits(text, cfg.sellerWords);
      const exclude = hits(text, cfg.excludeWords);
      const sellerPost = SELLER_RE.test(text);
      let s = 25;
      if (intent.length) {
        s += 25 + Math.min(20, (intent.length - 1) * 10);
        if (BUDGET_NUM_RE.test(text) || /\bbudget\b/i.test(text)) s += 10;
        if (/\?/.test(text)) s += 5;
        if (svc.length > 1) s += 5;
      }
      // Tanpa kata niat mencari, tweet tidak dianggap calon klien.
      if (seller.length || sellerPost) s -= 60;
      if (exclude.length) s -= 25;
      if (svc.every((w) => GENERIC_SVC.has(w.toLowerCase()))) s -= 10; // hanya kata umum seperti "artist" atau "icon"
      if (((text.match(/#\w+/g) || []).length >= 7 || text.length > 700) && intent.length < 2) s -= 20; // rangkuman berita atau spam tagar
      if (t.isReply) s -= 15; // balasan di utas orang lain jarang berupa permintaan baru
      if (NONASK_RE.test(text)) s -= 25; // curhat, tips, atau cerita, bukan sedang mencari
      return { score: Math.max(0, Math.min(100, s)), svc, intent, seller, exclude };
    }

    function botScore(t, now) {
      const u = t.user || {};
      const reasons = [];
      const good = [];
      let s = 0;
      const add = (n, why) => { s += n; reasons.push(why); };
      const sub = (n, why) => { s -= n; good.push(why); };

      const ageDays = isNaN(u.createdAt) ? undefined : Math.floor(((now || Date.now()) - u.createdAt) / 86400000);
      if (ageDays !== undefined) {
        if (ageDays < 30) add(30, `Akun baru dibuat ${ageDays} hari lalu`);
        else if (ageDays < 90) add(18, `Akun masih muda (${ageDays} hari)`);
        else if (ageDays > 365) sub(10, `Akun sudah ${Math.floor(ageDays / 365)} tahun`);
      } else if (u.oldAccount) {
        sub(10, 'Akun lama (dibuat sebelum 2016)');
      }
      if (u.statuses !== undefined) {
        if (u.statuses < 30) add(15, `Baru ${u.statuses} postingan`);
        else if (u.statuses < 100) add(5, `Postingan sedikit (${u.statuses})`);
      }
      if (u.followers !== undefined) {
        if (u.followers < 20) add(10, `Follower cuma ${u.followers}`);
        else if (u.followers > 500) sub(5, `${u.followers} follower`);
        if (u.following !== undefined && u.following > 300 && u.followers < u.following / 10) {
          add(10, `Follow ${u.following} akun tapi follower ${u.followers}`);
        }
      }
      if (u.defaultAvatar) add(15, 'Masih pakai foto profil bawaan');
      if (!u.bio || !u.bio.trim()) add(10, 'Bio kosong');
      else if (VTUBER_BIO_RE.test(u.bio)) sub(10, 'Bio menyebut VTuber, streaming atau fursona');
      if (/\d{4,}$/.test(u.handle || '')) add(10, 'Username diakhiri deretan angka');
      if (u.blue && ageDays !== undefined && ageDays < 90) add(8, 'Centang biru di akun yang masih muda');

      const text = t.text || '';
      const hasBudget = BUDGET_NUM_RE.test(text);
      const hasDetail = hasBudget || DETAIL_RE.test(text) || t.hasMedia || text.length > 160;
      if (!hasDetail) add(GENERIC_ASK_RE.test(text) ? 15 : 8, 'Permintaan umum tanpa budget, referensi atau detail');
      if (hasBudget) sub(15, 'Menyebut angka budget');
      if (t.hasMedia) sub(8, 'Melampirkan gambar atau referensi');
      if (t.replyCount !== undefined && u.followers !== undefined && t.replyCount >= 20 && t.replyCount > u.followers) {
        add(15, `${t.replyCount} balasan padahal follower ${u.followers} (pola pancingan)`);
      }
      if (OFFPLATFORM_RE.test(text) || OFFPLATFORM_RE.test(u.bio || '')) add(20, 'Mengarahkan ke Telegram, WhatsApp, bayar di luar atau link bio');

      s = Math.max(0, Math.min(100, s));
      const label = s >= 55 ? 'bot' : s >= 30 ? 'waspada' : 'asli';
      return { score: s, label, reasons, good, ageDays };
    }

    /* ---------- Cari engagement atau beneran cari artist? ---------- */
    // Ajakan pamer karya ramai-ramai (#artshare, "artists drop your art"). Hampir selalu cari engagement.
    const SHARE_RE = /(drop (your|ur|yo|ya) (art|arts|artwork|artworks|best|masterpieces?|ocs?|stuff)\b|show (me |us )?(your|ur) (art|artwork|work|ocs?)\b|let me see (your|ur) (art|work|ocs?)|(quote|qrt|qt|reply|comment|respond)( to)?( this| below)? with (your|ur) (art|work|ocs?|best)|\bartists?,? (drop|show|send|post) (your|ur|us|me) (art|artwork|work|best|stuff|ocs?)\b|\bartists?,? (where (you|y'?all|are you) at|assemble|on the (tl|timeline))|where (are|r) (my|the|all the|you) (small )?artists|artists? where are (you|u)|artist (friends|mutuals|moots),? (drop|show|post)|looking for (more )?(art ?moots|artist friends|mutuals)|(post|drop|comment|show) (me )?your ocs?\b|tag (your|ur|an?) (fav(ou?rite)? )?artists?|kumpulin (art|karya)|spill (art|karya)|tunjukin (art|karya))/i;
    // Minta artist menaruh portofolio di balasan. Pembeli asli juga kadang menulis ini, jadi bobotnya kecil.
    const PORTFOLIO_RE = /(drop|post|send|leave|share|reply with|comment) (me )?(your|ur) (portfolios?|vgens?|vgen links?|carrds?|links?|examples?|samples?|rates?|prices?|works?)|(portfolios?|vgens?|examples|samples|rates|prices),? (below|in the (replies|comments))/i;
    // Kalimat khas posting pancingan: menjanjikan "akan saya hubungi yang cocok" atau menilai karya.
    const CURATE_RE = /(reach out to (the )?(artists?|ones?|people)|(whose|which|who'?s) (style|art|work) (catches|stands out|i like)|catch(es)? my eye|stands? out to me|i'?ll (check|look|go) (out |through )?(all|every|each|them)|will (dm|message|contact|reach out to) (the )?(ones?|artists?|winners?|people) (i|that|who)|will rate|rate (it|them|your)|out of 10|first \d+ (people|artists|replies)|pick (one|a few|my fav)|choose (one|a few))/i;
    // Minta like, RT, follow atau pakai tagar promosi.
    const BOOST_RE = /(i'?ll (follow|rt|retweet|repost) (every|all|each|you)|(follow|rt|retweet|repost)(ing)? (every|all|each)(one|body)? who|like ?(and|&|\+) ?(rt|repost|retweet)|(rt|repost|retweet) ?(and|&|\+) ?(like|follow)|must (be )?follow|(follow|following) (me|us) (to|and|&|so)|turn on (post )?notif|boost (this|me|my)|let'?s (get|become|be) (you|u|y'?all )?(noticed|seen|exposure|moots|mutuals)|for exposure|(gain|get) (more )?(followers|mutuals|moots)|mutuals? (wanted|needed)|follow ?train|support each other|please follow (me|us)|follow me (or|and|if)|(if (you'?re|you are) an? artists?,? )(please )?follow|rts? (are |is )?(appreciated|welcome|help)|please (rt|retweet|repost|share)|#artistsupport|#smallartistsupport|#artshare|#artmoots|#portfolioday|#vtubersupport|#followtrain|#moots\b)/i;
    const BIG_BUDGET_RE = /((\$|usd|£|€)\s?([5-9]\d{2}|[1-9]\d{3,}|[1-9]\d?k)\b|\b([5-9]\d{2}|[1-9]\d{3,}|[1-9]\d?k)\s?(\$|usd|dollars))/i;
    const PROJECT_RE = /(\bmy (own )?(oc|ocs|vtuber|pngtuber|character|chara|sona|fursona|model|avatar|persona|design|ref|reference|channel|stream|debut|mascot|kid|boy|girl|comic|book|game)\b|\bfor (my|our) (debut|channel|stream|vtuber|oc|character|brand|game|book|project|server|comic|model)|(refs?|references?) (attached|below|in (the )?(replies|comments|pics?)|included|provided)|\(refs?\)|\bdeadline|\b(by|before) (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|christmas|new year)|half ?body|full ?body|\bbust\b|chibi (of|version)|expressions?|emotes? (for|of)|ref sheet (of|for)|style (like|similar)|[\w/]+ style\b|karakter(ku| aku| saya)|oc (aku|ku|saya)|buat (debut|channel))/i;
    const NOLIMIT_RE = /(budget (is ?n'?o?t|is not|isn'?t) (an? )?(issue|problem|concern)|money (is )?(no|not an?) (issue|object|problem)|no budget limit|unlimited budget|any (price|budget)|price (doesn'?t|does not) matter|budget (doesn'?t|does not) matter)/i;
    const PROMO_BIO_RE = /(promot|growth|engagement|follow ?back|\bf4f\b|\bifb\b|\bnft|crypto|web3|giveaway|shout ?outs?|\bboost|retweet acc|rt acc|\bpromo\b|dm for promo|ads? (manager|agency))/i;

    function engageScore(t, ageDays) {
      const u = t.user || {};
      const text = t.text || '';
      const reasons = [];
      const good = [];
      let s = 0;
      const add = (n, why) => { s += n; reasons.push(why); };
      const sub = (n, why) => { s -= n; good.push(why); };

      const hasProject = PROJECT_RE.test(text);
      const bigBudget = BIG_BUDGET_RE.test(text);
      const portfolio = PORTFOLIO_RE.test(text);
      const crowded = t.replyCount !== undefined && u.followers !== undefined && t.replyCount >= 30 && t.replyCount > u.followers;

      if (SHARE_RE.test(text)) add(45, 'Ajakan pamer karya ramai-ramai (pola cari engagement)');
      if (BOOST_RE.test(text)) add(25, 'Minta like, RT, follow atau pakai tagar saling dukung');
      if (CURATE_RE.test(text)) add(20, 'Janji "nanti saya pilih atau hubungi yang cocok" (khas posting pancingan)');
      if (portfolio) add(15, 'Minta artist menaruh portofolio di balasan');
      if (NOLIMIT_RE.test(text)) add(25, 'Bilang budget tidak masalah (khas posting pancingan)');
      else if (bigBudget && !hasProject) add(10, 'Budget besar tanpa menjelaskan proyeknya');
      if (/talented [\w ]{0,20}artists?/i.test(text)) add(10, 'Memuji "talented artist" tanpa menyebut siapa pun');
      if (t.dupCount) add(35, `Teks yang sama diposting ${t.dupCount} akun lain (template pancingan)`);
      if (/\bartists\b/i.test(text) && !/\b(an?|one|1|the) [\w ]{0,15}artist\b/i.test(text) && !hasProject) add(10, 'Menyapa artist ramai-ramai tanpa detail proyek');
      if (PROMO_BIO_RE.test(u.bio || '')) add(15, 'Bio akun promosi, giveaway atau follow-back');
      if (u.followers > 1000 && u.following > 1000 && u.following / u.followers > 0.7 && u.following / u.followers < 1.4) {
        add(10, 'Jumlah follow dan follower hampir sama (pola follow-back)');
      }
      if (crowded) {
        add(20, `${t.replyCount} balasan padahal follower ${u.followers}`);
        if (portfolio && ((ageDays !== undefined && ageDays < 365) || bigBudget)) add(10, 'Akun kecil atau baru yang mengumpulkan banyak balasan artist');
      } else if (t.replyCount !== undefined && t.replyCount >= 30 && u.followers !== undefined && t.replyCount > u.followers * 0.3) {
        add(8, `${t.replyCount} balasan, cukup ramai untuk ukuran akunnya`);
      }
      if (t.quoteCount !== undefined && t.quoteCount >= 10) add(10, `${t.quoteCount} quote`);

      if (hasProject) sub(15, 'Menjelaskan proyek atau karakternya sendiri');
      if (BUDGET_NUM_RE.test(text) && !bigBudget) sub(10, 'Menyebut budget yang wajar');
      if (t.hasMedia && hasProject) sub(5, 'Melampirkan referensi');

      return { score: Math.max(0, Math.min(100, s)), reasons, good };
    }

    // Gabungan: akun asli atau bot, dan niat asli atau cari engagement.
    function analyze(t, cfg, now) {
      const acc = botScore(t, now);
      const eng = engageScore(t, acc.ageDays);
      let label = 'asli';
      if (acc.score >= 55) label = 'bot';
      else if (eng.score >= 45) label = 'engagement';
      else if (acc.score >= 30 || eng.score >= 25) label = 'waspada';
      const lead = leadScore(t, cfg);
      const wantNote = lead.want && lead.want.length ? [`Cari jasa kamu: ${lead.want.join(', ')}`] : [];
      const lg = detectLang(t.text);
      if (LANG_REPLY[lg]) wantNote.push(`Bahasa ${LANG_NAME[lg]}, balasan ikut bahasa ini`);
      const offNote = lead.want && lead.want.length && lead.exclude && lead.exclude.length ? [`Juga minta di luar jasa kamu: ${lead.exclude.join(', ')}`] : [];
      return {
        lead,
        bot: {
          score: acc.score,
          engage: eng.score,
          label,
          reasons: offNote.concat(acc.reasons, eng.reasons),
          good: wantNote.concat(acc.good, eng.good),
          ageDays: acc.ageDays
        }
      };
    }

    /* ---------- Bahasa tweet: untuk menyaring dan untuk balasan ---------- */
    const LANG_WORDS = {
      en: 'the for my looking to and need someone artist commission please want with of is im i an your me who can anyone would draw',
      id: 'yang aku kak lagi cari nyari buat mau butuh bisa dong nih gak ga nggak ada kalau kalo dan untuk saya kamu sama harga gambar komisi komis jasa tolong banget udah sudah juga ini itu dengan atau bikin murah ya yg utk sih deh kok punya aja gini gitu gapapa gpp siapa kaya kayak bebas asal karakter dulu mana apa kakak sis gan jual beli',
      es: 'busco buscando artista artistas para que mi un una por con quiero alguien comisión comision comisiones dibujo hola gracias precio presupuesto el los las necesito tengo muy pero como del personaje también mis',
      pt: 'procuro procurando artista artistas para que meu minha um uma por com quero alguém alguem comissão comissao comissões desenho olá obrigado preço orçamento os as preciso tenho muito mas você voce não nao personagem também do da',
      fr: 'je cherche recherche artiste artistes pour mon ma mes un une avec qui des les le la dessin bonjour merci prix personnage est pas besoin quelqu',
      de: 'ich suche künstler kuenstler künstlerin für fuer mein meine einen eine mit und der die das ist nicht zeichnung hallo danke preis auftrag charakter brauche jemand',
      it: 'cerco artista per il mio mia un una con che di commissione disegno ciao grazie prezzo personaggio ho bisogno qualcuno'
    };
    const LANG_SETS = Object.fromEntries(Object.entries(LANG_WORDS).map(([k, v]) => [k, new Set(v.split(' '))]));
    const LANG_NAME = { en: 'Inggris', id: 'Indonesia', es: 'Spanyol', pt: 'Portugis', fr: 'Prancis', de: 'Jerman', it: 'Italia', ko: 'Korea', ja: 'Jepang atau Cina' };
    function detectLang(text) {
      const t = String(text || '').replace(/https?:\/\/\S+|[@#][^\s]+/g, ' ');
      if ((t.match(CJK_RE) || []).length >= 2) return 'ja';
      if ((t.match(/[가-힯ᄀ-ᇿ㄰-㆏]/g) || []).length >= 2) return 'ko';
      const words = t.toLowerCase().match(/[\p{L}']+/gu) || [];
      const score = {};
      for (const k of Object.keys(LANG_SETS)) score[k] = words.filter((w) => LANG_SETS[k].has(w)).length;
      let best = 'en', top = score.en;
      for (const k of Object.keys(score)) if (k !== 'en' && score[k] >= 2 && score[k] > top) { best = k; top = score[k]; }
      return best;
    }
    const DROP_LANGS = new Set(['ja', 'ko', 'id']);

    // Balasan dalam bahasa tweet. Urutan sama dengan template bawaan: Ramah, Singkat, Chibi dan PFP.
    const LANG_REPLY = {
      es: {
        noLink: 'mi Fiverr (link en mi bio)',
        jenis: { Emote: 'emotes', Chibi: 'chibi', PNGTuber: 'PNGTuber', Furry: 'furry', PFP: 'PFP', 'Character design': 'diseño de personajes', 'VTuber model': 'modelos VTuber' },
        t: [
          "{¡Hola|¡Holaa} {name}! {Soy Yui, hago arte VTuber y diseño de personajes|Yui por aquí, dibujo personajes de anime y VTuber}. {Me encantaría ayudarte con tu personaje|Tu idea suena genial|Sería un placer trabajar contigo en esto} {♡|^-^|:)} {Te adjunto algunos ejemplos de {jenis}|Aquí van unos ejemplos de {jenis}}, {más en|precios y más ejemplos en} {link}",
          "{¡Hey|¡Hola} {name}! Hago {jenis} en estilo anime {^-^|♡|✨} {Abajo van algunos ejemplos|Te adjunto unos ejemplos}, {mis DMs están abiertos|escríbeme por DM} {para cotizar|si quieres más detalles}!",
          "{¡Hola|¡Hey} {name}! {Chibi, PFP o personaje completo|PFPs, chibis y arte de personajes}, {puedo hacer todo eso|es lo que más me gusta dibujar} {♡|^-^} {Aquí tienes algunos trabajos míos|Te adjunto algunos trabajos}. {Puedes pedir de forma segura en|Los pedidos van por} {link}"
        ]
      },
      pt: {
        noLink: 'meu Fiverr (link na bio)',
        jenis: { Emote: 'emotes', Chibi: 'chibi', PNGTuber: 'PNGTuber', Furry: 'furry', PFP: 'PFP', 'Character design': 'design de personagem', 'VTuber model': 'modelo VTuber' },
        t: [
          "{Oi|Olá} {name}! {Aqui é Yui, faço arte VTuber e design de personagens|Yui aqui, desenho personagens de anime e VTuber}. {Adoraria ajudar a dar vida ao seu personagem|Sua ideia parece muito legal|Seria um prazer trabalhar nisso com você} {♡|^-^|:)} {Anexei alguns exemplos de {jenis}|Seguem alguns exemplos de {jenis}}, {mais em|preços e mais exemplos em} {link}",
          "{Ei|Oi} {name}! Faço {jenis} num estilo anime fofo {^-^|♡|✨} {Alguns exemplos abaixo|Anexei alguns exemplos}, {minha DM está aberta|pode me chamar na DM} {para orçamento|se quiser detalhes}!",
          "{Oi|Olá} {name}! {Chibi, PFP ou personagem de corpo inteiro|PFPs, chibis e arte de personagem}, {faço tudo isso|é o que mais amo desenhar} {♡|^-^} {Aqui estão alguns trabalhos meus|Anexei alguns trabalhos}. {Dá para encomendar com segurança pelo|Os pedidos são feitos pelo} {link}"
        ]
      },
      fr: {
        noLink: 'mon Fiverr (lien dans ma bio)',
        jenis: { Emote: 'emotes', Chibi: 'chibi', PNGTuber: 'PNGTuber', Furry: 'furry', PFP: 'PFP', 'Character design': 'character design', 'VTuber model': 'modèle VTuber' },
        t: [
          "{Bonjour|Coucou|Salut} {name} ! {Moi c'est Yui, je fais de l'art VTuber et du character design|Ici Yui, je dessine des personnages anime et VTuber}. {J'adorerais donner vie à ton personnage|Ton idée a l'air super|Ce serait un plaisir de travailler là-dessus avec toi} {♡|^-^|:)} {Je joins quelques exemples de {jenis}|Voici quelques exemples de {jenis}}, {plus d'infos sur|le reste sur} {link}",
          "{Hey|Salut} {name} ! Je fais du {jenis} dans un style anime mignon {^-^|♡|✨} {Quelques exemples ci-dessous|Je joins quelques exemples}, {mes DM sont ouverts|n'hésite pas à m'écrire en DM} {pour un devis|si tu veux plus de détails} !",
          "{Bonjour|Salut} {name} ! {Chibi, PFP ou personnage en entier|PFP, chibis et illustrations de personnages}, {je fais tout ça|c'est ce que je préfère dessiner} {♡|^-^} {Voici quelques-uns de mes dessins|Je joins quelques travaux}. {Tu peux commander en toute sécurité sur|Les commandes passent par} {link}"
        ]
      },
      de: {
        noLink: 'Fiverr (Link in der Bio)',
        jenis: { Emote: 'Emotes', Chibi: 'Chibis', PNGTuber: 'PNGTuber', Furry: 'Furry-Art', PFP: 'PFPs', 'Character design': 'Charakterdesigns', 'VTuber model': 'VTuber-Modelle' },
        t: [
          "{Hi|Hallo|Hey} {name}! {Ich bin Yui und zeichne VTuber-Art und Charakterdesigns|Yui hier, ich zeichne Anime- und VTuber-Charaktere}. {Ich würde deinen Charakter sehr gern zum Leben erwecken|Deine Idee klingt richtig toll|Ich würde sehr gern mit dir daran arbeiten} {♡|^-^|:)} {Anbei ein paar Beispiele für {jenis}|Ein paar Beispiele für {jenis} sind angehängt}, {mehr auf|alles Weitere auf} {link}",
          "{Hey|Hi} {name}! Ich zeichne {jenis} in einem süßen Anime-Stil {^-^|♡|✨} {Ein paar Beispiele unten|Anbei ein paar Beispiele}, {meine DMs sind offen|schreib mir gern per DM} {für ein Angebot|wenn du Details möchtest}!",
          "{Hi|Hallo} {name}! {Chibis, PFPs oder ganze Charakter-Illustrationen|PFPs, Chibis und Charakter-Art}, {das alles mache ich|das zeichne ich am liebsten} {♡|^-^} {Hier ein paar meiner Arbeiten|Ein paar Arbeiten sind angehängt}. {Bestellen kannst du sicher über|Bestellungen laufen über} {link}"
        ]
      },
      it: {
        noLink: 'Fiverr (link in bio)',
        jenis: { Emote: 'emote', Chibi: 'chibi', PNGTuber: 'PNGTuber', Furry: 'furry art', PFP: 'PFP', 'Character design': 'character design', 'VTuber model': 'modelli VTuber' },
        t: [
          "{Ciao|Ciaoo} {name}! {Sono Yui, disegno arte VTuber e character design|Qui Yui, disegno personaggi anime e VTuber}. {Mi piacerebbe tanto dare vita al tuo personaggio|La tua idea sembra fantastica|Sarebbe un piacere lavorarci insieme} {♡|^-^|:)} {Ti allego qualche esempio di {jenis}|Ecco alcuni esempi di {jenis}}, {altro su|prezzi e altri esempi su} {link}",
          "{Hey|Ciao} {name}! Disegno {jenis} in stile anime carino {^-^|♡|✨} {Qualche esempio qui sotto|Ti allego qualche esempio}, {i miei DM sono aperti|scrivimi pure in DM} {per un preventivo|se vuoi i dettagli}!",
          "{Ciao|Hey} {name}! {Chibi, PFP o personaggi a figura intera|PFP, chibi e illustrazioni di personaggi}, {posso fare tutto questo|è ciò che amo disegnare di più} {♡|^-^} {Ecco alcuni miei lavori|Ti allego qualche lavoro}. {Puoi ordinare in sicurezza su|Gli ordini passano da} {link}"
        ]
      }
    };

    const OVERLAY_TEXT = [
      ["I'd love to help bring your character to life", "I'd love to help with your stream setup"],
      ['I {do|draw} {jenis} art in a cute anime style', 'I make {stream overlays|overlays and stream screens} in a cute anime style'],
      ['{Chibi, PFP or full character art|PFPs, chibis and character art}, {I can do all of those|those are my favorite things to draw}', '{Overlays, screens and panels|Starting, BRB and ending screens, overlays and panels}, {I can do all of those|I can make them as a matching set}']
    ];
    function fillTemplate(tpl, t, opts) {
      const raw = (t.user && t.user.name) || '';
      let name = raw.split(/[|•·(\[【「@#/]|comms|commissions/i)[0].replace(/[^\p{L}\p{N} '\-]/gu, '').trim();
      name = name.split(/\s+/).slice(0, 2).join(' ').slice(0, 20).trim();
      if (!name) name = (t.user && t.user.handle) || 'there';
      // Tweet berbahasa lain (Spanyol, Portugis, Prancis, Jerman, Italia): pakai template dalam bahasa itu.
      const lang = opts && (opts.lang === 'auto' ? detectLang(t.text) : opts.lang);
      const LR = lang && LANG_REPLY[lang];
      const overlay = !!(opts && opts.setLabel === 'Stream overlay');
      if (LR) tpl = LR.t[overlay ? 0 : (opts.tplIndex || 0) % LR.t.length];
      // Template bawaan membahas karakter. Untuk stream overlay kalimatnya disesuaikan; template yang sudah kamu ubah tidak tersentuh.
      else if (overlay) tpl = OVERLAY_TEXT.reduce((s, [a, b]) => s.replace(a, b), tpl);
      let out = tpl.replace(/\{name\}/g, name).replace(/\{handle\}/g, '@' + ((t.user && t.user.handle) || ''));
      if (opts) {
        const jenis = (LR && opts.setLabel && LR.jenis[opts.setLabel]) || opts.jenis || 'character';
        const noLink = (LR && LR.noLink) || opts.noLinkText || 'my Fiverr (link in bio)';
        out = out.replace(/\{jenis\}/g, jenis);
        const linkTxt = opts.withLink ? FIVERR : noLink;
        out = out.replace(/\{link\}/g, linkTxt);
        if (!opts.withLink) out = out.split(FIVERR).join(noLink);
        else if (!out.includes(FIVERR)) out += ' ' + FIVERR; // template tanpa {link}: link Fiverr ditaruh di akhir
        // Link portofolio Carrd ikut di akhir setiap balasan berlink.
        if (opts.withLink && !out.includes(CARRD)) out = out.replace(/\s+$/, '') + ' · ' + ((lang && CARRD_LABEL[lang]) || 'Portfolio:') + ' ' + carrdUrl(opts.setLabel);
        // {a|b|c}: pilih acak, dari dalam ke luar supaya pilihan bersarang ikut diproses
        const rnd = opts.random || Math.random;
        for (let i = 0; i < 5 && /\{[^{}]*\|[^{}]*\}/.test(out); i++) {
          out = out.replace(/\{([^{}]*\|[^{}]*)\}/g, (m, body) => { const parts = body.split('|'); return parts[Math.floor(rnd() * parts.length)]; });
        }
      }
      return out.replace(/ {2,}/g, ' ').trim();
    }

    /* ---------- Contoh karya yang dilampirkan sesuai jenis jasa ---------- */
    // Layout promosi (folder LAYOUT) didahulukan, lalu karya lain sebagai cadangan.
    const L = (...n) => n.map((x) => `layout-${x}.jpg`);
    // Character design: OC bust, half body, full body, PFP dan furry. Layout VTuber tidak ikut, karena itu jasa yang berbeda.
    const DESIGN = ['design-4.jpg', 'design-1.jpg', 'design-5.jpg', ...L(12), 'furry-1.jpg', 'design-3.jpg', ...L(13), 'pfp-1.jpg', 'design-2.jpg', ...L(14, 15)];
    const SAMPLE_SETS = [
      { key: 'stream', label: 'Stream overlay', re: /\b(stream|twitch|obs|vtuber) ?(overlay|package|panel|screen|layout)s?\b/i, files: ['stream-6.jpg', 'stream-1.jpg', 'stream-4.jpg', 'stream-5.jpg', 'stream-2.jpg', 'stream-3.jpg'] },
      { key: 'emote', label: 'Emote', re: /\b(emotes?|sub ?badges?|stickers?)\b/i, files: [...L(11), 'emote-1.jpg', ...L(9), 'chibi-1.jpg'] },
      { key: 'chibi', label: 'Chibi', re: /\bchibi\b/i, files: [...L(9, 19, 6, 10, 7, 11), 'chibi-1.jpg', 'chibi-2.jpg', 'chibi-3.jpg', 'chibi-4.jpg'] },
      { key: 'pngtuber', label: 'PNGTuber', re: /\b(png ?tuber|gif ?tuber)s?\b/i, files: [...L(16, 17, 18), 'pngtuber-1.jpg', 'pngtuber-2.jpg', 'pngtuber-3.jpg', 'pngtuber-4.jpg'] },
      { key: 'furry', label: 'Furry', re: /\b(furry|fursona|kemono|anthro|kemonomimi|cat ?girl|cat ?boy|wolf ?(girl|boy)|neko)\b/i, files: [...L(21, 19, 7, 6, 10), 'furry-1.jpg', 'furry-2.jpg'] },
      { key: 'pfp', label: 'PFP', re: /\b(pfp|icons?|profile (pic|picture)|avatar art)\b/i, files: [...L(12, 20, 13, 14, 15, 21), 'pfp-1.jpg', 'pfp-2.jpg', 'pfp-3.jpg', 'pfp-4.jpg'] },
      { key: 'design', label: 'Character design', re: /\b(ref(erence)? ?sheets?|chara(cter)? ?design(s|er|ers|ing)?|design (for |of )?(my|our) (oc|ocs|character|sona|persona)|(my|our|an?) (own )?(oc|ocs|original character)|splash art|illustration|ilustrasi|fan ?art|full ?body|half ?body|bust ?up|key ?visual|desain karakter)\b/i, files: DESIGN },
      { key: 'vtuber', label: 'VTuber model', re: /\b(v ?tuber|live ?2d|model|rig(ged|ging)?)\b/i, files: [...L(1, 2, 3, 4), 'vtuber-1.jpg', 'vtuber-2.jpg', 'vtuber-3.jpg', 'vtuber-4.jpg'] },
      { key: 'design', label: 'Character design', re: /\b(ref(erence)? ?sheet|character design|chara design|oc|ocs|design|splash art|illustration|ilustrasi|karakter)\b/i, files: DESIGN }
    ];
    // Contoh gambar mengikuti jasa yang dicari (sama dengan label "Cari jasa kamu" di kartu).
    // Kalau beberapa jasa disebut, yang lebih spesifik didahulukan. VTuber model paling akhir.
    // Stream overlay didahulukan, kecuali kalau tweet itu juga memesan model VTuber.
    const MODEL_RE = /\b(vtuber|live ?2d) model\b|\bmodel art\b/i;
    const WANT_PRIORITY = [['Stream overlay', 'stream'], ['Emote', 'emote'], ['Chibi', 'chibi'], ['PNGTuber', 'pngtuber'], ['Furry', 'furry'], ['PFP', 'pfp'], ['Character design', 'design'], ['VTuber model', 'vtuber']];
    function samplesFor(text) {
      const w = wants(text || '');
      const hit = WANT_PRIORITY.find(([label]) => w.includes(label) && !(label === 'Stream overlay' && MODEL_RE.test(text || '')));
      const set = (hit && SAMPLE_SETS.find((x) => x.key === hit[1])) || SAMPLE_SETS.find((x) => x.re.test(text || '')) || SAMPLE_SETS[SAMPLE_SETS.length - 1];
      return { key: set.key, label: set.label, files: set.files.slice() };
    }
    // Pilih n gambar: yang paling jarang dikirim belakangan ini, layout di urutan depan didahulukan.
    // Hasilnya pasti (tanpa acak), jadi gambar yang tampil di kartu sama dengan yang dikirim.
    function chooseSamples(files, replyLog, n) {
      const used = {};
      (replyLog || []).slice(0, 40).forEach((r) => (r.files || []).forEach((f) => { used[f] = (used[f] || 0) + 1; }));
      return files.map((f, i) => ({ f, k: (used[f] || 0) + i / (files.length + 1) }))
        .sort((x, y) => x.k - y.k).slice(0, Math.max(0, Math.min(4, n))).map((x) => x.f);
    }    function templateKey(text) {
      return String(text || '').toLowerCase().replace(/https?:\/\/\S+|[@#][\w_]+/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 90);
    }

    return { CARRD, carrdUrl, SAMPLE_SETS, samplesFor, chooseSamples, templateKey, hits, parseTwDate, normalizeTweet, extractTweets, extractFromHtml, snowflakeTime, leadScore, botScore, engageScore, analyze, fillTemplate, detectLang, LANG_NAME };
  })();

  g.RadarCore = RadarCore;
  g.RADAR_DEFAULTS = DEFAULT_CONFIG;
})(typeof self !== 'undefined' ? self : this);