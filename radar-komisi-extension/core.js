// Logika inti Radar Komisi Akira Yui: pengaturan bawaan, pembaca data X, skor lead dan skor bot.
// Dipakai oleh background.js (pemindai) dan dashboard.js (tampilan).
(function (g) {
  'use strict';
  const FIVERR = 'fiverr.com/akira_yui12';

  /* =========================================================
   * 1. PENGATURAN BAWAAN (bisa diubah di dashboard)
   * ========================================================= */
  const DEFAULT_CONFIG = {
    serviceWords: [
      'vtuber', 'vtube', 'vtuber model', 'vtuber art', 'vtuber artist', 'model art', 'live2d art',
      'pngtuber', 'png tuber', 'character design', 'character designer', 'character sheet',
      'ref sheet', 'reference sheet', 'model sheet', 'oc', 'ocs', 'fursona', 'furry', 'chibi', 'pfp',
      'icon', 'emote', 'emotes', 'anime art', 'anime artist', 'artist', 'illustrator', 'illustration',
      'ilustrator', 'ilustrasi', 'avatar', 'mascot', 'maskot'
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
      { name: 'Hashtag LFA', on: true, q: '(#lfa OR #lookingforartist OR #commissionsearch OR #vtubercommission OR #lfartist) -"comms open" -moots -artmoots -mutuals -#artshare -filter:retweets' },
      { name: 'Bahasa Indonesia', on: true, q: '("lagi cari" OR "lg cari" OR "aku cari" OR tawarin OR "cari artist" OR "butuh artist" OR "mau commission" OR "open budget" OR "!art") (vtuber OR pngtuber OR chibi OR ilustrator OR "character design" OR oc) -"open commis" -"open comm" -moots -artmoots -mutuals -#artshare -filter:retweets' }
    ],
    // Pengaman supaya akun tidak terlihat seperti bot promosi.
    safety: {
      minGapMin: 4,        // jeda minimal antar balasan (menit)
      maxPerHour: 6,       // balasan maksimal per jam
      maxPerDay: 20,       // balasan maksimal per hari
      sameUserDays: 7,     // tidak membalas orang yang sama lebih dari sekali dalam sekian hari
      imagesPerReply: 2,   // gambar per balasan (X mengizinkan sampai 4)
      linkEvery: 3,        // link Fiverr hanya ikut di 1 dari sekian balasan, sisanya "link di bio"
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

    // Data halaman X akhir 2026 ditanam di HTML sebagai string JSON di dalam script.
    function extractFromHtml(html) {
      const out = [];
      const ids = new Set();
      const re = /"(\{\\"(?:[^"\\]|\\.)*\})"/g;
      let m;
      while ((m = re.exec(html || ''))) {
        let obj;
        try { obj = JSON.parse(JSON.parse('"' + m[1] + '"')); } catch (e) { continue; }
        for (const t of extractTweets(obj)) if (!ids.has(t.id)) { ids.add(t.id); out.push(t); }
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
    const ASK_RE = /(\b(looking|wanting|want(ing)?|wanna|tryna|trying|planning|hoping) to commission\b|\bcommission (an?|some|one|someone|somebody|artists?)\b|\b(looking|searching|hunting) for (an? |some |new |more |the )?([\w'-]+ ){0,4}(artists?|illustrators?|designers?)\b|\b(looking|searching|hunting) for (someone|somebody|people) (to|who|that|i can)\b|\b(looking|searching) for (an? |some |new |my next )*(pfp|icon|chibi|emotes?|ref ?sheet|vtuber (model|art)|pngtuber|character design|commission)\b|\bneed (an? |some |someone|somebody)?\s?(artists?|illustrators?|someone to draw|somebody to draw|designers?)\b|\bneed (an? |some )?(new )?(pfp|icon|chibi|emotes?|ref ?sheet|vtuber model|pngtuber( model)?|character design)\b|\bhiring (an? )?(artists?|illustrators?)\b|\bartists? (wanted|needed)\b|#?\bwtb\b|#lookingforartists?\b|#commissionsearch\b|#artsearch\b|#lfa\b|\blfa\b|\blf ?(an? )?(artists?|illustrators?|someone)\b|\b(anyone|any ?one) (know|recommend|have recs?|has recs?|open for)\b|\brecs? for (an? )?(artist|pfp|chibi|vtuber)|\b(lagi|lg|aku|mau|mo) (cari|nyari)\b|\bcari (artist|ilustrator|yang bisa)\b|\bbutuh (artist|jasa|ilustrator)\b|\bmau (komis|komisi|commission|order)\b|\bopen budget\b|!art\b)/i;
    // Artist yang menawarkan jasa, menjual, atau pamer hasil.
    const OFFER_RE = /(\blooking for (people|someone|anyone) (who|that) (are |is )?(want|need)|\blf ?(clients?|commissioners?|comms?|orders?)\b|\blooking (for|to get) (more |new )?(commissions?|clients?|work|projects?|customers?)\b|\blooking to be commissioned\b|\b(available|open) for (commissions?|comms?|work|orders?)\b|\b(selling|for sale|looking for a (new )?home)\b|\bpromo\b|\bget \d+ free\b|\brecent creations?\b|\bportfolio ?[:🖇]|\bdm for (any )?inquir|\bif anyone need|\bhmu if (any ?one|you)|\bfor your (own )?(fursona|oc|ocs|character|vtuber|channel|stream)\b|\b(bring|turn|give) your\b|\blet'?s (turn|give|bring|create|make)\b|#newprofilepic|\bthank(s| you)( so much)? (to )?@|\bmade my\b|^\s*(are you |)looking for (an? |some |new )?[^.?!\n]{0,70}\?)/i;
    // Bukan permintaan jasa (cari teman, minta masukan, curhat).
    const NOTREQ_RE = /\blooking for (some |more |new |genuine )?(feedback|friends?|buddys|buddies|moots|mutuals|people to (play|game|stream)|players?|teammates?|a team)\b|\bi wish there was\b|\bthinking about whether\b|\bconvince people\b|\bai bros\b/i;
    const CJK_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff66-\uff9f]/g;
    // Artist yang menawarkan jasa dengan kalimat "kalau kamu butuh ..., aku bisa". Dibuang walau ada kata "need emotes".
    const OFFER2_RE = /(\bif (you|u|ya|y'?all|anyone|any ?one|someone|somebody|people)( guys| all)? (ever )?(need|needs|want|wants|are looking for|r looking for|looking for) (an? |some |any |new |cute )?(custom )?(emotes?|chibis?|art|artwork|pfps?|icons?|vtuber|pngtuber|refs?|ref sheets?|characters?|designs?|commissions?|illustrations?|drawings?|sub badges?|stickers?)\b|\bi (got ?(chu|cha|you|u))\b|\bi gotchu\b|\b(lowering|lowered|lower|raising|raised|new|updated|cheap|cheaper|discounted|reduced?) (my |the )?(prices?|rates?|commission prices?)\b|\bmy (prices?|rates?|price ?list|pricelist|price ?sheet|tos|menu|shop|store|slots?|queue|waitlist)\b|\b(verified|reviews?|rating|shop|store|profile) on (drawmarket|vgen|ko-?fi|fiverr|skeb|artistree|etsy)\b|\b(taking|accepting|doing) (commissions?|comms?|orders?|requests?)\b|\bmy commissions? (info|sheet)\b|\bcommissions? (info )?(in|on) (my )?(bio|pinned)\b|\bcheck (out )?my (pinned|portfolio|work|art|shop|carrd)\b|\bkalau (kamu|kalian|ada yang) (butuh|mau|perlu)\b|\bharga (murah|terjangkau|promo|turun)\b|#(commissions?|comms?)open\b|#opencomm?(ission)?s?\b)/i;
    // Nama atau bio akun yang jelas akun jualan jasa.
    const SELLER_PROFILE_RE = /((comms?|commissions?|komisi) (are |is )?(open|opened|buka)|\bopen (comms?|commissions?|komisi)\b|\bdrawmarket\b|\bvgen\b|\bskeb\b|\bartistree\b|\bcommissions? (info|in bio)|\bc:\s?open\b|\bcomms?:\s?open\b)/i;
    // Kalimat pembeli yang kuat: tetap lolos walau nama akunnya mirip akun jualan.
    const STRONG_ASK_RE = /(\b(looking|wanting|want(ing)?|wanna|planning|hoping) to commission\b|\bcommission (an?|someone|somebody) (artist|to)\b|\b(looking|searching) for an? ([\w'-]+ ){0,3}artist\b|#?\bwtb\b|#lookingforartists?\b|\blfa\b)/i;
    function wants(text) { return WANT_SETS.filter((s) => s.re.test(text)).map((s) => s.label); }

    function leadScore(t, cfg) {
      const text = t.text || '';
      const want = wants(text);
      const svc = want.length ? want : hits(text, cfg.serviceWords);
      const base = { svc, want, intent: [], seller: [], exclude: [] };
      if (MOOTS_RE.test(text)) return Object.assign(base, { score: 0, seller: ['moots'] });
      // Tweet berbahasa Jepang atau Cina dibuang (huruf kana atau kanji di luar hashtag, mention dan link).
      if ((text.replace(/https?:\/\/\S+|[@#][^\s]+/g, '').match(CJK_RE) || []).length >= 2) return Object.assign(base, { score: 0, exclude: ['bahasa Jepang atau Cina'] });
      if (cfg.strictService !== false) {
        const ask = ASK_RE.test(text) || hits(text, cfg.intentWords).some((w) => /commission|wtb|lfa|cari|butuh|hiring/i.test(w));
        const prof = t.user ? `${t.user.name || ''} ${t.user.bio || ''}` : '';
        const offer = OFFER_RE.test(text) || OFFER2_RE.test(text) || SELLER_RE.test(text.replace(/#zonauang/gi, '')) || hits(text, cfg.sellerWords).length > 0
          || (SELLER_PROFILE_RE.test(prof) && !STRONG_ASK_RE.test(text));
        const off = (text.match(OFF_RE) || [])[0];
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

    function fillTemplate(tpl, t, opts) {
      const raw = (t.user && t.user.name) || '';
      let name = raw.split(/[|•·(\[【「@#/]|comms|commissions/i)[0].replace(/[^\p{L}\p{N} '\-]/gu, '').trim();
      if (!name) name = (t.user && t.user.handle) || 'there';
      let out = tpl.replace(/\{name\}/g, name).replace(/\{handle\}/g, '@' + ((t.user && t.user.handle) || ''));
      if (opts) {
        out = out.replace(/\{jenis\}/g, opts.jenis || 'character');
        const linkTxt = opts.withLink ? FIVERR : (opts.noLinkText || 'my Fiverr (link in bio)');
        out = out.replace(/\{link\}/g, linkTxt);
        if (!opts.withLink) out = out.split(FIVERR).join(opts.noLinkText || 'my Fiverr (link in bio)');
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
    const DESIGN = ['design-4.jpg', 'design-1.jpg', ...L(12), 'furry-1.jpg', 'design-3.jpg', ...L(13), 'pfp-1.jpg', 'design-2.jpg', ...L(14, 15)];
    const SAMPLE_SETS = [
      { key: 'emote', label: 'Emote', re: /\b(emotes?|sub ?badges?|stickers?)\b/i, files: [...L(11), 'emote-1.jpg', ...L(9, 5), 'chibi-1.jpg'] },
      { key: 'chibi', label: 'Chibi', re: /\bchibi\b/i, files: [...L(5, 9, 6, 10, 7, 11, 8), 'chibi-1.jpg', 'chibi-2.jpg', 'chibi-3.jpg', 'chibi-4.jpg'] },
      { key: 'pngtuber', label: 'PNGTuber', re: /\b(png ?tuber|gif ?tuber)s?\b/i, files: [...L(16, 17, 18), 'pngtuber-1.jpg', 'pngtuber-2.jpg', 'pngtuber-3.jpg', 'pngtuber-4.jpg'] },
      { key: 'furry', label: 'Furry', re: /\b(furry|fursona|kemono|anthro|kemonomimi|cat ?girl|cat ?boy|wolf ?(girl|boy)|neko)\b/i, files: [...L(7, 5, 6, 10), 'furry-1.jpg', 'furry-2.jpg'] },
      { key: 'pfp', label: 'PFP', re: /\b(pfp|icons?|profile (pic|picture)|avatar art)\b/i, files: [...L(12, 13, 14, 15), 'pfp-1.jpg', 'pfp-2.jpg', 'pfp-3.jpg', 'pfp-4.jpg'] },
      { key: 'design', label: 'Character design', re: /\b(ref(erence)? ?sheets?|chara(cter)? ?design(s|er|ers|ing)?|design (for |of )?(my|our) (oc|ocs|character|sona|persona)|(my|our|an?) (own )?(oc|ocs|original character)|splash art|illustration|ilustrasi|fan ?art|full ?body|half ?body|bust ?up|key ?visual|desain karakter)\b/i, files: DESIGN },
      { key: 'vtuber', label: 'VTuber model', re: /\b(v ?tuber|live ?2d|model|rig(ged|ging)?)\b/i, files: [...L(1, 2, 3, 4), 'vtuber-1.jpg', 'vtuber-2.jpg', 'vtuber-3.jpg', 'vtuber-4.jpg'] },
      { key: 'design', label: 'Character design', re: /\b(ref(erence)? ?sheet|character design|chara design|oc|ocs|design|splash art|illustration|ilustrasi|karakter)\b/i, files: DESIGN }
    ];
    // Contoh gambar mengikuti jasa yang dicari (sama dengan label "Cari jasa kamu" di kartu).
    // Kalau beberapa jasa disebut, yang lebih spesifik didahulukan. VTuber model paling akhir.
    const WANT_PRIORITY = [['Emote', 'emote'], ['Chibi', 'chibi'], ['PNGTuber', 'pngtuber'], ['Furry', 'furry'], ['PFP', 'pfp'], ['Character design', 'design'], ['VTuber model', 'vtuber']];
    function samplesFor(text) {
      const w = wants(text || '');
      const hit = WANT_PRIORITY.find(([label]) => w.includes(label));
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

    return { SAMPLE_SETS, samplesFor, chooseSamples, templateKey, hits, parseTwDate, normalizeTweet, extractTweets, extractFromHtml, snowflakeTime, leadScore, botScore, engageScore, analyze, fillTemplate };
  })();

  g.RadarCore = RadarCore;
  g.RADAR_DEFAULTS = DEFAULT_CONFIG;
})(typeof self !== 'undefined' ? self : this);