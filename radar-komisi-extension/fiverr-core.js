// Membaca data halaman Fiverr dan menilai SEO. Tanpa akses Chrome supaya bisa diuji di Node.
(function (root) {
  'use strict';

  const ME = 'akira_yui12';
  const PAGE = 48;
  const STOP = new Set('i will a an the for your you and with to of in on my or me by from as at is be it this that our we can get any all very best high quality custom unique cute professional'.split(' '));
  const LEVELS = { top_rated_seller: 'Top Rated', level_two_seller: 'Level 2', level_one_seller: 'Level 1' };

  const norm = (s) => String(s || '').toLowerCase().replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const words = (s) => norm(s).split(' ').filter(Boolean);
  // "png tuber" dan "pngtuber" dianggap sama, begitu juga bentuk jamak sederhana.
  const squash = (s) => norm(s).replace(/ /g, '');
  const stem = (w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
  const median = (a) => { const b = a.filter((x) => typeof x === 'number' && !isNaN(x)).sort((x, y) => x - y); if (!b.length) return 0; const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const logScale = (x, top) => clamp01(Math.log10((x || 0) + 1) / Math.log10(top + 1));

  function slugTitle(slug) { return String(slug || '').replace(/-/g, ' '); }

  /* ---------- membaca halaman pencarian ---------- */
  function parseSearch(props, url) {
    const u = new URL(url, 'https://www.fiverr.com');
    const L = (Array.isArray(props.listings) ? props.listings[0] : props.listings) || {};
    const raw = props.rawListingData || {};
    const pg = (props.appData && props.appData.pagination) || {};
    const page = +pg.page || +u.searchParams.get('page') || 1;
    const size = +pg.page_size || PAGE;
    const list = L.gigs || [];
    let organic = 0;
    const gigs = list.map((g, i) => {
      const promoted = /promoted/.test(g.type || '');
      if (!promoted) organic++;
      const sr = typeof g.seller_rating === 'object' && g.seller_rating ? g.seller_rating : {};
      return {
        rank: (page - 1) * size + i + 1,
        organicInPage: promoted ? null : organic,
        promoted,
        seller: String(g.seller_name || '').toLowerCase(),
        slug: g.cached_slug || String(g.gig_url || '').split('/').pop() || '',
        url: g.gig_url || '',
        title: g.title || '',
        reviews: +g.buying_review_rating_count || 0,
        rating: +g.buying_review_rating || 0,
        sellerReviews: +sr.count || 0,
        level: g.seller_level || 'na',
        price: +g.price_i || 0,
        country: g.seller_country || '',
        pro: !!g.is_pro,
        choice: !!g.is_fiverr_choice,
        sub: g.sub_category_id || null,
        leaf: g.nested_sub_category_id || null,
      };
    });
    return {
      query: (u.searchParams.get('query') || '').trim(),
      page, size,
      total: +raw.num_found || +pg.total || 0,
      hasMore: raw.has_more !== undefined ? !!raw.has_more : gigs.length >= size,
      isHead: !!raw.is_head_query,
      suggestions: Array.isArray(props.suggestions) ? props.suggestions.filter((s) => typeof s === 'string') : [],
      gigs,
    };
  }

  /* ---------- membaca halaman gig sendiri ---------- */
  // Struktur data halaman gig bisa berubah, jadi dicari dengan beberapa cara.
  function findDeep(obj, test, depth) {
    if (!obj || typeof obj !== 'object' || depth > 9) return null;
    if (test(obj)) return obj;
    for (const k of Object.keys(obj)) {
      const r = findDeep(obj[k], test, (depth || 0) + 1);
      if (r) return r;
    }
    return null;
  }
  function tagList(arr) {
    return (arr || []).map((t) => (typeof t === 'string' ? t : t && (t.name || t.title || t.slug || t.label))).filter(Boolean).map((t) => String(t).replace(/-/g, ' ').trim());
  }
  function parseGig(props, dom) {
    dom = dom || {};
    const out = { title: '', tags: [], desc: '', sub: null };
    // Jalur yang dipakai halaman gig Fiverr (dicek Desember 2026).
    if (props && props.general) {
      const gen = props.general;
      out.title = gen.gigTitle || (props.overview && props.overview.gig && props.overview.gig.title) || '';
      out.sub = gen.subCategoryId || null;
      if (props.tags && Array.isArray(props.tags.tagsGigList)) out.tags = tagList(props.tags.tagsGigList);
      if (props.description && typeof props.description.content === 'string') out.desc = props.description.content;
    }
    if (props && !out.title) {
      const gig = findDeep(props, (o) => typeof o.title === 'string' && (Array.isArray(o.tags) || o.gigId || o.gig_id || o.categoryId || o.subCategoryId), 0);
      if (gig) { out.title = gig.title; if (Array.isArray(gig.tags)) out.tags = tagList(gig.tags); out.sub = gig.subCategoryId || gig.sub_category_id || null; }
      if (!out.tags.length) { const t = findDeep(props, (o) => Array.isArray(o.tags) && o.tags.length && (typeof o.tags[0] === 'string' || o.tags[0].name || o.tags[0].slug), 0); if (t) out.tags = tagList(t.tags); }
      const d = findDeep(props, (o) => typeof o.description === 'string' && o.description.length > 80, 0)
        || findDeep(props, (o) => o.description && typeof o.description.content === 'string', 0);
      if (d) out.desc = typeof d.description === 'string' ? d.description : d.description.content;
      if (!out.sub) { const c = findDeep(props, (o) => o.subCategoryId || o.sub_category_id, 0); if (c) out.sub = c.subCategoryId || c.sub_category_id; }
    }
    if (!out.title && dom.title) out.title = dom.title;
    if (!out.tags.length && dom.tags) out.tags = dom.tags;
    if (!out.desc && dom.desc) out.desc = dom.desc;
    out.title = String(out.title || '').replace(/^i will\s+/i, '').trim();
    out.desc = norm(out.desc) ? String(out.desc).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
    return out;
  }

  /* ---------- ramai atau tidak ---------- */
  function marketStats(snap) {
    const page1 = snap.gigs.filter((g) => g.rank <= snap.size);
    const org = page1.filter((g) => !g.promoted);
    const top20 = org.slice(0, 20);
    const promotedCount = page1.filter((g) => g.promoted).length;
    const medReviews = median(top20.map((g) => g.reviews));
    const smallShare = org.length ? org.filter((g) => g.reviews < 20).length / org.length : 0;
    const topRatedShare = org.length ? org.filter((g) => g.level === 'top_rated_seller' || g.pro).length / org.length : 0;
    const subs = {};
    org.slice(0, 10).forEach((g) => { if (g.sub) subs[g.sub] = (subs[g.sub] || 0) + 1; });
    const mainSub = Object.keys(subs).sort((a, b) => subs[b] - subs[a])[0] || null;

    const demand = Math.round(50 * logScale(medReviews, 500) + (snap.isHead ? 20 : 0) + 20 * clamp01(promotedCount / 8) + 10 * logScale(snap.total, 10000));
    const competition = Math.round(50 * logScale(snap.total, 20000) + 30 * topRatedShare + 20 * logScale(medReviews, 1000));
    const demandLabel = demand >= 60 ? 'Ramai' : demand >= 35 ? 'Sedang' : 'Sepi';
    const compLabel = competition >= 65 ? 'Ketat' : competition >= 40 ? 'Sedang' : 'Longgar';
    let verdict;
    if (demandLabel === 'Sepi') verdict = 'Sepi pembeli. Boleh jadi tag, jangan jadi kata utama di judul.';
    else if (demandLabel === 'Ramai' && smallShare >= 0.25) verdict = 'Layak dikejar: ramai, dan gig dengan ulasan sedikit masih bisa masuk halaman 1.';
    else if (demandLabel === 'Ramai' && compLabel === 'Ketat') verdict = 'Ramai tapi berat. Pakai sebagai kata pendamping, kejar varian yang lebih spesifik.';
    else if (compLabel !== 'Ketat') verdict = 'Ceruk yang layak: pembeli ada dan persaingan masih bisa dilawan.';
    else verdict = 'Persaingan ketat untuk pembeli yang sedang-sedang saja. Prioritas rendah.';

    return {
      total: snap.total, isHead: snap.isHead, promotedCount,
      medReviews, medPrice: median(org.map((g) => g.price)),
      smallShare, topRatedShare, mainSub,
      demand: Math.min(100, demand), competition: Math.min(100, competition), demandLabel, compLabel, verdict,
    };
  }

  // Kata yang sering dipakai judul gig teratas: bahan judul, tag, dan ide kata kunci.
  function competitorWords(gigs, n) {
    const top = gigs.filter((g) => !g.promoted).slice(0, n || 10);
    const one = {}; const two = {};
    top.forEach((g) => {
      const w = words(g.title).map(stem);
      new Set(w.filter((x) => !STOP.has(x) && x.length > 2)).forEach((x) => { one[x] = (one[x] || 0) + 1; });
      const bi = new Set();
      for (let i = 0; i + 1 < w.length; i++) if (!STOP.has(w[i]) && !STOP.has(w[i + 1])) bi.add(w[i] + ' ' + w[i + 1]);
      bi.forEach((x) => { two[x] = (two[x] || 0) + 1; });
    });
    const sort = (o, min) => Object.keys(o).filter((k) => o[k] >= min).sort((a, b) => o[b] - o[a]).map((k) => ({ w: k, n: o[k] }));
    return { words: sort(one, 3), phrases: sort(two, 2), sample: top.length };
  }

  /* ---------- posisi gig kamu ---------- */
  function rankLabel(r, pagesChecked) {
    if (!r) return { tone: 'bad', text: `Tidak muncul di ${pagesChecked || 1} halaman pertama` };
    if (r.rank <= 12) return { tone: 'good', text: 'Sangat terlihat (baris atas halaman 1)' };
    if (r.rank <= PAGE) return { tone: 'ok', text: 'Halaman 1' };
    return { tone: 'warn', text: `Halaman ${Math.ceil(r.rank / PAGE)}` };
  }

  /* ---------- audit SEO gig terhadap satu kata kunci ---------- */
  function hasPhrase(text, kw) { return squash(text).includes(squash(kw)); }
  function countPhrase(text, kw) {
    const t = ' ' + norm(text) + ' '; const k = norm(kw); if (!k) return 0;
    let n = 0; const re = new RegExp(' ' + k.replace(/ /g, ' ?') + 's? ', 'g'); let m;
    while ((m = re.exec(t))) { n++; re.lastIndex = m.index + 1; }
    const sq = squash(kw); if (!n && sq.length > 4 && squash(text).includes(sq)) n = 1;
    return n;
  }
  function audit(gig, kw, compGigs, mySub, mainSub) {
    const title = gig.title || '';
    const tags = gig.tags || [];
    const desc = gig.desc || '';
    const kwWords = words(kw).map(stem).filter((w) => !STOP.has(w));
    const titleWords = new Set(words(title).map(stem));
    const checks = [];
    const add = (ok, pts, max, label, fix) => checks.push({ ok, pts: ok === true ? max : ok === 'half' ? pts : 0, max, label, fix: ok === true ? '' : fix });

    const exact = hasPhrase(title, kw);
    const allWords = kwWords.length && kwWords.every((w) => titleWords.has(w) || squash(title).includes(w));
    add(exact ? true : allWords ? 'half' : false, 15, 30, `Judul memuat "${kw}"`,
      allWords ? `Semua katanya ada di judul tapi terpisah. Tulis berurutan: "${kw}".` : `Masukkan "${kw}" ke judul, sedekat mungkin dengan awal (setelah "I will").`);
    const tagHit = tags.some((t) => hasPhrase(t, kw) || squash(kw).includes(squash(t)) && squash(t).length >= squash(kw).length - 2);
    add(!tags.length ? null : tagHit, 0, 20, `Tag memuat "${kw}"`, tags.length ? `Jadikan "${kw}" salah satu dari 5 tag gig.` : 'Tag gig belum terbaca. Buka halaman gig ini sekali atau isi tag secara manual di bagian Gig saya.');
    const n = countPhrase(desc, kw);
    add(!desc ? null : n >= 2 ? true : n === 1 ? 'half' : false, 8, 15, `Deskripsi menyebut "${kw}" minimal 2 kali (sekarang ${n})`, `Sebut "${kw}" secara wajar 2 sampai 3 kali di deskripsi.`);
    add(!desc ? null : hasPhrase(desc.slice(0, 160), kw), 0, 10, 'Kata kunci muncul di kalimat pembuka deskripsi', `Pakai "${kw}" di 1 sampai 2 kalimat pertama deskripsi; bagian ini ikut dibaca mesin pencari.`);
    const len = ('I will ' + title).length;
    add(title ? len >= 45 && len <= 80 : null, 0, 5, `Panjang judul pas (sekarang ${len} dari maksimal 80 huruf)`, len < 45 ? 'Judul masih pendek. Tambahkan kata kunci kedua yang dipakai pesaing.' : 'Judul terlalu panjang dan akan terpotong.');
    const cw = competitorWords(compGigs || [], 10).words.slice(0, 8);
    const missing = cw.filter((x) => !titleWords.has(x.w) && !tags.some((t) => words(t).map(stem).includes(x.w)));
    const covered = cw.length ? (cw.length - missing.length) / cw.length : 1;
    add(!cw.length ? null : covered >= 0.6 ? true : covered >= 0.3 ? 'half' : false, 5, 10, 'Memakai kata yang umum di 10 gig teratas',
      `Kata yang sering dipakai gig teratas tapi belum ada di judul atau tag kamu: ${missing.map((x) => x.w).join(', ')}.`);
    if (mySub && mainSub) add(String(mySub) === String(mainSub), 0, 10, 'Kategori gig sama dengan mayoritas gig teratas', 'Gig teratas untuk kata ini ada di subkategori lain. Pertimbangkan memindah kategori gig, atau pilih kata kunci yang cocok dengan kategori sekarang.');

    const scored = checks.filter((c) => c.ok !== null);
    const max = scored.reduce((s, c) => s + c.max, 0);
    const got = scored.reduce((s, c) => s + c.pts, 0);
    const score = max ? Math.round((got / max) * 100) : 0;
    return { score, label: score >= 80 ? 'Sesuai SEO' : score >= 50 ? 'Setengah sesuai' : 'Belum sesuai SEO', checks, missingWords: missing.map((x) => x.w), unknown: checks.filter((c) => c.ok === null).map((c) => c.label) };
  }

  /* ---------- ide kata kunci ---------- */
  function keywordIdeas(snap, existing) {
    const have = new Set((existing || []).map(squash));
    const out = [];
    const push = (q, from) => { const s = squash(q); if (s && !have.has(s)) { have.add(s); out.push({ q: norm(q), from }); } };
    (snap.suggestions || []).forEach((q) => push(q, 'Saran Fiverr'));
    competitorWords(snap.gigs || [], 15).phrases.slice(0, 8).forEach((p) => push(p.w, `${p.n} gig teratas memakai frasa ini`));
    return out;
  }

  /* ---------- semua jasa Akira Yui ---------- */
  // Hanya jasa yang punya gig di fiverr.com/akira_yui12. gig: slug gig tersebut.
  const SERVICES = [
    { key: 'vtuber', name: 'VTuber Live2D', icon: '🎭', gig: 'create-a-unique-live2d-vtuber-model-with-smooth-rigging',
      kw: ['vtuber model', 'live2d vtuber model', 'live2d rigging', 'vtuber', 'custom vtuber model', 'anime vtuber model', 'vtuber model live2d'] },
    { key: 'chibi', name: 'Chibi VTuber', icon: '🧸', gig: 'design-custom-anime-emotes-for-your-streaming-channel',
      kw: ['chibi vtuber model', 'chibi vtuber', 'chibi live2d', 'chibi art', 'chibi model', 'cute chibi'] },
    { key: 'pngtuber', name: 'PNGTuber', icon: '🎙️', gig: 'draw-a-custom-anime-pngtuber-with-expressive-emotions',
      kw: ['pngtuber', 'pngtuber avatar', 'custom pngtuber', 'png tuber', 'pngtuber model', 'anime pngtuber'] },
    // Link gig ini masih "anime pfp", tapi judul dan tagnya di Fiverr sekarang furry art.
    { key: 'furry', name: 'Furry art', icon: '🦊', gig: 'create-a-unique-anime-pfp-based-on-your-character',
      kw: ['furry art', 'fursona', 'furry pfp', 'furry commission', 'furry character', 'anthro art', 'furry oc'] },
  ];
  // Kata kunci bawaan lama yang sudah tidak dipakai (riset jasa tanpa gig, dan anime PFP sebelum gig itu jadi furry).
  const DROPPED = ['emote', 'design', 'pfp'];
  const OLD_DEFAULTS = ['twitch emotes', 'anime emotes', 'custom emotes', 'chibi emotes', 'sub badges', 'discord emotes',
    'character design', 'anime character design', 'reference sheet', 'oc character design', 'character sheet',
    'anime pfp', 'anime profile picture', 'anime character art', 'oc art', 'anime portrait', 'anime avatar'];
  // Data gig yang dibaca dari Fiverr pada 18 Desember 2026. Dipakai sampai radar membaca halaman gignya sendiri.
  const GIG_SEED = {
    'create-a-unique-live2d-vtuber-model-with-smooth-rigging': { title: 'design and rigging your vtuber model in live2d anime style for streaming', tags: ['rigging', 'anime', 'vtuber', 'streaming', 'live2d vtuber'], sub: 612 },
    'design-custom-anime-emotes-for-your-streaming-channel': { title: 'design and rig cute chibi vtuber model in anime style for vtube studio stream', tags: ['vtuber model', 'vtuber', 'chibi vtuber', 'live2d vtuber'], sub: 50 },
    'draw-a-custom-anime-pngtuber-with-expressive-emotions': { title: 'make a cute pngtuber avatar for twitch and youtube', tags: ['vtuber', 'stream avatar', 'pngtuber', 'cute avatar', 'vtuber avatar'], sub: 371 },
    'create-a-unique-anime-pfp-based-on-your-character': { title: 'draw furry art, fursona, furry pfp, furry oc and anthro art, sfw', tags: ['furry art', 'furry character', 'furry', 'fursona', 'character design'], sub: 50 },
  };
  const SUBS = { 612: 'Virtual & Streaming Avatars', 371: 'Graphics for Streamers', 50: 'Illustration' };
  const OTHER = { key: 'lain', name: 'Lainnya', icon: '🔎', gig: '', kw: [] };
  // Menebak gig mana yang cocok untuk kata kunci baru. Yang tidak cocok dengan gig mana pun masuk "Lainnya".
  function serviceOf(q) {
    const t = ' ' + norm(q) + ' ';
    if (/ (furry|furries|fursona|anthro|furs?) /.test(t)) return 'furry';
    if (/ (emotes?|sub badges?|badges?|stickers?|ref(erence)? sheet|character sheet|model sheet|turnaround) /.test(t)) return 'lain';
    if (/ chibi /.test(t)) return 'chibi';
    if (/ png ?tubers? /.test(t)) return 'pngtuber';
    if (/ (vtubers?|live2d|vtube) /.test(t)) return 'vtuber';
    return 'lain';
  }

  /* ---------- saran judul, tag, dan deskripsi dari kata kunci yang sedang ramai ---------- */
  // plain: pola dengan kata utama saja. pair: pola dengan kata utama dan kata kedua.
  const TITLE_TPL = {
    vtuber: { plain: ['design and rig your {p} in live2d anime style for streaming', 'create a custom {p} with smooth live2d rigging for vtube studio', 'draw and rig a cute anime {p} for twitch and youtube'], pair: 'design your {p} and {s} for your vtuber debut' },
    chibi: { plain: ['design and rig a cute {p} for vtube studio streaming', 'draw a cute {p} with live2d rigging for twitch', 'create an adorable {p} in anime style for your stream'], pair: 'create a cute {p} and {s} for streaming' },
    pngtuber: { plain: ['draw a cute {p} with expressions for twitch and youtube', 'design an anime {p} with talking and blinking frames', 'create a custom {p} for your stream in cute anime style'], pair: 'draw a custom {p} and {s} for your stream' },
    furry: { plain: ['draw {p}, fursona, furry pfp and anthro art, sfw', 'draw your {p} in cute anime style, sfw', 'create a custom {p} illustration for your fursona, sfw'], pair: 'draw {p} and {s} in cute anime style, sfw' },
    lain: { plain: ['create a custom {p} in cute anime style', 'design a unique {p} for your stream', 'draw your {p} in anime style'], pair: 'draw {p} and {s} in anime style' },
  };
  const VERB = { vtuber: 'design and rig', chibi: 'design and rig', pngtuber: 'draw', furry: 'draw', lain: 'draw' };
  const plural = (w) => (/(model|avatar|commission|character|pfp|portrait|emote|vtuber|pngtuber|sheet|icon)$/.test(w) ? w + 's' : w);
  const cleanTitle = (t) => t.replace(/\b(\w+) \1\b/g, '$1').replace(/\s+,/g, ',').replace(/\s+/g, ' ').trim();
  // Kata isi yang tidak boleh muncul dua kali di satu judul.
  const NO_REPEAT = new Set(['live2d', 'anime', 'cute', 'chibi', 'vtuber', 'model', 'custom', 'furry', 'fursona', 'pngtuber', 'rig', 'rigging', 'stream', 'streaming']);
  function dedupeWords(t) {
    const seen = new Set();
    return t.split(' ').filter((w) => { const k = w.replace(/[^a-z0-9]/g, ''); if (NO_REPEAT.has(k) && seen.has(k)) return false; seen.add(k); return true; }).join(' ');
  }
  // Judul harus muat 80 huruf termasuk "I will". Yang kepanjangan dibuang anak kalimatnya, tidak dipotong di tengah.
  function fitTitle(t) {
    t = cleanTitle(dedupeWords(cleanTitle(t))).replace(/\b(a|an|your|in|for|with|and|or)\s*(,|$)/g, '$2').replace(/,\s*,/g, ',').replace(/[\s,]+$/, '');
    if (('I will ' + t).length <= 80) return t;
    const cut = t.replace(/,[^,]*$/, '').replace(/\s+(for|with|in)\s+[^,]*$/, '');
    if (cut !== t && ('I will ' + cut).length <= 80) return cut;
    return null;
  }
  // rows: [{ q, stats, top }] dari kata kunci gig ini yang sudah dicek.
  function suggestSeo(svcKey, gig, rows, fallbackKw) {
    const rank = (r) => r.stats.demand * 0.6 + opportunity(r.stats) * 0.4;
    const ok = rows.filter((r) => r.stats && r.stats.demandLabel !== 'Sepi').sort((a, b) => rank(b) - rank(a));
    const ranked = (ok.length ? ok : rows.slice().sort((a, b) => rank(b) - rank(a))).map((r) => r.q);
    // "png tuber" dan "pngtuber" dihitung satu; ejaan dengan spasi paling sedikit yang dipakai.
    const bySq = new Map();
    (ranked.length ? ranked : (fallbackKw || [])).forEach((k) => {
      const sq = squash(k);
      if (!bySq.has(sq)) bySq.set(sq, k);
      else if (k.split(' ').length < bySq.get(sq).split(' ').length) bySq.set(sq, k);
    });
    const kws = [...bySq.values()];
    const p = kws[0] || '';
    // Kata kedua: dari 4 kata teratas berikutnya, yang paling sedikit berbagi kata dengan kata utama.
    const pw = new Set(p.split(' '));
    const s = kws.slice(1, 5).filter((k) => !squash(p).includes(squash(k)) && !squash(k).includes(squash(p)))
      .sort((a, b) => a.split(' ').filter((w) => pw.has(w)).length - b.split(' ').filter((w) => pw.has(w)).length)[0] || '';
    const tpl = TITLE_TPL[svcKey] || TITLE_TPL.lain;
    const fill = (t) => t.replace('{p}', p).replace('{s}', s);
    let titles = tpl.plain.map((t) => fitTitle(fill(t))).filter(Boolean);
    // Pola dengan kata kedua hanya dipakai kalau kedua kata tidak berbagi kata (supaya tidak berulang).
    const sharesWord = s && s.split(' ').some((w) => pw.has(w));
    const pairTitle = s && !sharesWord ? fitTitle(fill(tpl.pair)) : null;
    if (pairTitle) titles.splice(1, 0, pairTitle);
    // Judul yang menyebut kata utama dua kali dibuang.
    const twice = (t) => p && (' ' + norm(t) + ' ').split(' ' + norm(p) + ' ').length > 2;
    titles = [...new Set(titles.filter((t) => !twice(t)))].slice(0, 3);
    if (!titles.length && p) titles = [fitTitle(`${VERB[svcKey] || 'draw'} a custom ${p}`) || p];

    const allTop = rows.flatMap((r) => r.top || []);
    const cw = competitorWords(allTop, 30);
    const tags = [];
    const addTag = (t) => { t = norm(t); if (t && t.length <= 20 && tags.length < 5 && !tags.some((x) => squash(x) === squash(t))) tags.push(t); };
    kws.forEach(addTag);
    cw.phrases.forEach((x) => addTag(x.w));
    cw.words.forEach((x) => addTag(x.w));

    // "furry art" tanpa "a", "a pngtuber" dengan "a", "an anime ..." dengan "an".
    const art = (w) => (/(art|rigging)$/.test(w) ? '' : /^[aeiou]/.test(w) ? 'an ' : 'a ');
    const opener = p ? `Looking for ${art(p)}${p}? I'm Yui, an anime artist who will ${VERB[svcKey] || 'draw'} your ${p} in a cute, expressive style.${s ? ` I also work on ${plural(s)}.` : ''} Every piece is made from your own character idea or reference.` : '';

    const notes = [];
    const curTitle = gig && gig.title ? gig.title : '';
    if (curTitle && p && !squash(curTitle).includes(squash(p))) notes.push(`Judul sekarang belum memuat kata paling ramai, "${p}".`);
    if (gig && gig.tags && gig.tags.length < 5) notes.push(`Gig ini baru memakai ${gig.tags.length} dari 5 tag. Isi semua slot tag.`);
    if (gig && gig.desc && p && !squash(gig.desc).includes(squash(p))) notes.push(`Deskripsi belum menyebut "${p}". Pakai kalimat pembuka di bawah.`);
    const subs = {};
    allTop.slice(0, 200).forEach((g) => { if (g.sub && g.rank <= 20) subs[g.sub] = (subs[g.sub] || 0) + 1; });
    const mainSub = Object.keys(subs).sort((a, b) => subs[b] - subs[a])[0];
    if (gig && gig.sub && mainSub && String(gig.sub) !== String(mainSub)) notes.push(`Gig teratas untuk kata-kata ini kebanyakan ada di subkategori ${SUBS[mainSub] || mainSub}, sedangkan gig ini di ${SUBS[gig.sub] || gig.sub}. Pindah subkategori bisa membantu posisi.`);
    return { primary: p, secondary: s, keywords: kws.slice(0, 5), titles, tags, opener, notes, basedOn: ok.length || rows.length };
  }
  const service = (key) => SERVICES.find((s) => s.key === key) || OTHER;
  // Satu angka untuk mengurutkan peluang: ramai, persaingan masih bisa dilawan, pemain kecil masih masuk halaman 1.
  function opportunity(st) {
    if (!st) return 0;
    return Math.max(0, Math.min(100, Math.round(st.demand * (1 - (st.competition / 100) * 0.7) + (st.smallShare || 0) * 15)));
  }

  const api = { ME, PAGE, SERVICES, OTHER, DROPPED, OLD_DEFAULTS, GIG_SEED, SUBS, suggestSeo, serviceOf, service, opportunity, norm, squash, slugTitle, parseSearch, parseGig, marketStats, competitorWords, rankLabel, audit, keywordIdeas, LEVELS, median };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FiverrCore = api;
})(typeof self !== 'undefined' ? self : this);
