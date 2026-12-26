// Radar Reddit: pemindai latar belakang. Membaca .json Reddit memakai login Reddit di Chrome kamu,
// satu permintaan per menit, lalu memberi notifikasi untuk calon klien baru.
// Dipakai oleh background.js lewat importScripts (memakai webPushAll, pushPhone dan getCfg dari sana).
(function () {
  'use strict';
  const R = RedditCore;
  const PAGE = () => chrome.runtime.getURL('reddit.html');
  const MAX_LEADS = 400;
  const AUTHOR_TTL = 24 * 36e5;
  const MINE_EVERY = 10 * 60000;

  const blank = () => ({ cfg: JSON.parse(JSON.stringify(R.DEFAULTS)), leads: [], log: [], authors: {}, last: {}, mineAt: 0, backoffUntil: 0, scanning: null, subs: {} });
  const RULES_TTL = 7 * 864e5;
  const subKey = (name) => String(name || '').toLowerCase();
  const subInfo = (v, name) => v.subs[subKey(name)];
  const levelOf = (v, name) => R.subLevel(subInfo(v, name));
  // Subreddit yang tidak dibunyikan: disembunyikan, atau ketat saat pilihan "sembunyikan yang ketat" aktif.
  const quiet = (v, name) => { const lv = levelOf(v, name); return lv === 'sembunyi' || (v.cfg.hideStrict && lv === 'ketat'); };
  async function load() {
    const o = (await chrome.storage.local.get('rd')).rd;
    const v = Object.assign(blank(), o || {});
    v.cfg = Object.assign({}, R.DEFAULTS, v.cfg || {});
    v.subs = v.subs || {};
    Object.keys(R.SUB_SEED).forEach((k) => { if (!v.subs[k]) v.subs[k] = JSON.parse(JSON.stringify(R.SUB_SEED[k])); });
    if (!Array.isArray(v.cfg.sources) || !v.cfg.sources.length) v.cfg.sources = JSON.parse(JSON.stringify(R.SOURCES));
    return v;
  }
  const save = (v) => chrome.storage.local.set({ rd: v });
  // Semua perubahan lewat antrean ini supaya pemindai dan halaman tidak saling menimpa.
  let chain = Promise.resolve();
  const locked = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };
  const pushLog = (v, e) => { v.log = [Object.assign({ at: Date.now() }, e)].concat(v.log || []).slice(0, 30); };

  /* ---------- membaca Reddit ---------- */
  // Cara 1: langsung dari ekstensi. Reddit sering menolaknya (403), jadi kalau ditolak, cara ini
  // dilewati selama 1 jam dan radar langsung pakai cara 2.
  // Cara 2: dari dalam tab reddit.com (tab kamu sendiri kalau ada, kalau tidak jendela kecil yang
  // diminimalkan). Reddit melihatnya sama seperti kamu membuka halaman itu sendiri.
  // Cara 3: kalau .json tetap ditolak, baca halaman HTML old.reddit.com, lalu ambil isi postingan dari feed RSS.
  let directOffUntil = 0;
  let lastWay = '';

  async function direct(path) {
    let last = { status: 0 };
    for (const host of ['www.reddit.com', 'old.reddit.com']) {
      try {
        const r = await fetch(R.sourceUrl(path, host), { credentials: 'include', cache: 'no-store' });
        if (r.status === 429) return { status: 429 };
        const type = r.headers.get('content-type') || '';
        if (r.ok && type.includes('json')) return { status: r.status, json: await r.json() };
        last = { status: r.status };
      } catch (e) { last = { status: 0 }; }
    }
    return last;
  }

  async function waitLoaded(tabId) {
    for (let i = 0; i < 40; i++) {
      try { const t = await chrome.tabs.get(tabId); if (t.status === 'complete' && /^https:\/\/(www|old)\.reddit\.com\//.test(t.url || '')) return true; } catch (e) { return false; }
      await new Promise((r) => setTimeout(r, 500));
    }
    return false;
  }
  // Tab reddit.com yang dipakai. needOld: cara 3 butuh old.reddit.com.
  async function redditTab(needOld) {
    const own = (await chrome.storage.session.get('rdTab')).rdTab;
    if (own) { try { const t = await chrome.tabs.get(own); if (/^https:\/\/old\.reddit\.com\//.test(t.url || '') && !t.discarded) return t.id; } catch (e) { /* sudah ditutup */ } }
    const tabs = await chrome.tabs.query({ url: needOld ? ['https://old.reddit.com/*'] : ['https://old.reddit.com/*', 'https://www.reddit.com/*'] });
    const ok = tabs.filter((t) => t.status === 'complete' && !t.discarded);
    if (ok.length) return (ok.find((t) => /old\.reddit/.test(t.url)) || ok[0]).id;
    let tabId;
    try {
      const w = await chrome.windows.create({ url: 'https://old.reddit.com/', focused: false, state: 'minimized' });
      tabId = w.tabs[0].id;
    } catch (e) {
      tabId = (await chrome.tabs.create({ url: 'https://old.reddit.com/', active: false })).id;
    }
    await chrome.storage.session.set({ rdTab: tabId });
    return (await waitLoaded(tabId)) ? tabId : null;
  }

  // Dijalankan di dalam tab Reddit. Harus berdiri sendiri (tidak boleh memakai variabel dari luar).
  async function inTab(rel, wantHtml) {
    try {
      if (!wantHtml) {
        const r = await fetch(location.origin + rel, { credentials: 'include', cache: 'no-store' });
        const type = r.headers.get('content-type') || '';
        if (r.ok && type.includes('json')) return { status: r.status, json: await r.json() };
        return { status: r.status };
      }
      if (location.host !== 'old.reddit.com') return { status: 0 };
      const r = await fetch(location.origin + rel, { credentials: 'include', cache: 'no-store' });
      if (!r.ok) return { status: r.status };
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      const txt = (el) => (el ? el.textContent.trim() : '');
      const kids = [];
      doc.querySelectorAll('div.thing[data-fullname^="t3_"]').forEach((el) => {
        if (el.classList.contains('stickied') || el.classList.contains('promoted')) return;
        const d = el.dataset;
        kids.push({ kind: 't3', data: { name: d.fullname, subreddit: d.subreddit || '', title: txt(el.querySelector('a.title')), selftext: '', author: d.author || '', link_flair_text: txt(el.querySelector('.linkflairlabel')), created_utc: (+d.timestamp || 0) / 1000, permalink: d.permalink || '', num_comments: +d.commentsCount || 0, score: +d.score || 0, over_18: d.nsfw === 'true' } });
      });
      doc.querySelectorAll('div.search-result-link[data-fullname^="t3_"]').forEach((el) => {
        const a = el.querySelector('a.search-title');
        const t = el.querySelector('time[datetime]');
        let link = a ? a.getAttribute('href') || '' : '';
        try { link = new URL(link, location.origin).pathname; } catch (e) { /* biarkan */ }
        kids.push({ kind: 't3', data: { name: el.dataset.fullname, subreddit: txt(el.querySelector('a.search-subreddit-link')).replace(/^\/?r\//, ''), title: txt(a), selftext: txt(el.querySelector('.search-result-body')), author: txt(el.querySelector('a.author')), link_flair_text: txt(el.querySelector('.linkflairlabel')), created_utc: t ? Date.parse(t.getAttribute('datetime')) / 1000 : 0, permalink: link, num_comments: parseInt(txt(el.querySelector('.search-comments')), 10) || 0, score: 0, over_18: !!el.querySelector('.nsfw-stamp') } });
      });
      // Halaman HTML tidak memuat isi postingan. Feed RSS Reddit memuatnya, jadi isi diambil dari sana
      // dan digabung berdasarkan ID postingan. Kalau RSS gagal, radar tetap memakai judul saja.
      let bodies = 0;
      try {
        const u = new URL(location.origin + rel);
        u.pathname = /^\/search/.test(u.pathname) ? '/search.rss' : u.pathname.replace(/\/?$/, '/.rss');
        const fr = await fetch(u.toString(), { credentials: 'include', cache: 'no-store' });
        if (fr.ok) {
          const xml = new DOMParser().parseFromString(await fr.text(), 'application/xml');
          const byId = {};
          xml.querySelectorAll('entry').forEach((en) => {
            const id = txt(en.querySelector('id'));
            const html = en.querySelector('content') ? en.querySelector('content').textContent : '';
            const part = new DOMParser().parseFromString(html, 'text/html');
            const md = part.querySelector('.md');
            const body = md ? md.textContent.replace(/\s+\n/g, '\n').trim() : '';
            if (id && body) byId[id] = body;
          });
          kids.forEach((k) => { const b = byId[k.data.name]; if (b && b.length > (k.data.selftext || '').length) { k.data.selftext = b; bodies++; } });
        }
      } catch (e) { /* RSS gagal: tetap judul saja */ }
      return { status: r.status, json: { data: { children: kids } }, html: true, bodies };
    } catch (e) { return { status: 0, error: String(e && e.message || e) }; }
  }
  async function viaTab(rel, wantHtml) {
    const tabId = await redditTab(wantHtml);
    if (!tabId) return { status: 0, error: 'tab Reddit tidak terbuka' };
    try {
      const [res] = await chrome.scripting.executeScript({ target: { tabId }, func: inTab, args: [rel, !!wantHtml] });
      return (res && res.result) || { status: 0 };
    } catch (e) { return { status: 0, error: String(e && e.message || e) }; }
  }

  // path seperti /r/a+b/new, /search?q=... atau /user/nama/about
  async function getJson(path, opts) {
    const htmlOk = !(opts && opts.noHtml);
    if (Date.now() > directOffUntil) {
      const r = await direct(path);
      if (r.json || r.status === 429 || r.status === 404) { lastWay = 'langsung'; return r; }
      directOffUntil = Date.now() + 60 * 60000;
    }
    const rel = R.sourceUrl(path, 'x').replace(/^https:\/\/x/, '');
    const t = await viaTab(rel);
    if (t.json || t.status === 429 || t.status === 404) { lastWay = 'tab'; return t; }
    if (htmlOk) {
      const p = String(path).trim();
      const relHtml = /^\/search/.test(p) ? p + (p.includes('?') ? '&' : '?') + 'sort=new&t=week' : p;
      const h = await viaTab(relHtml, true);
      if (h.json) { lastWay = 'html'; return h; }
      return { status: h.status || t.status, error: h.error || t.error };
    }
    return t;
  }

  async function author(name, v) {
    const c = v.authors[name];
    if (c && Date.now() - c.at < AUTHOR_TTL) return c;
    const r = await getJson(`/user/${encodeURIComponent(name)}/about`, { noHtml: true });
    const a = r.json ? R.parseAbout(r.json) : null;
    if (a) v.authors[name] = a;
    return a;
  }

  function pickSource(v, force) {
    const now = Date.now();
    const due = v.cfg.sources.filter((s) => s.on && s.path && s.path.trim())
      .map((s) => ({ s, last: v.last[s.name] || 0 }))
      .filter((x) => force || now - x.last >= (Math.max(1, +x.s.everyMin || 5) * 60000) - 5000)
      .sort((a, b) => a.last - b.last);
    return due.length ? due[0].s : null;
  }

  /* ---------- satu putaran pindai ---------- */
  let busy = false;
  async function tick(force) {
    if (busy) return { skipped: 'sibuk' };
    const v0 = await load();
    if (!force && !v0.cfg.on) return { skipped: 'dijeda' };
    if (!force && Date.now() < v0.backoffUntil) return { skipped: 'dibatasi Reddit' };
    busy = true;
    try {
      if (Date.now() - v0.mineAt > MINE_EVERY && v0.cfg.me) await checkMine();
      const src = pickSource(v0, force);
      if (!src) return { skipped: 'menunggu jeda' };
      await locked(async () => { const v = await load(); v.scanning = { name: src.name, at: Date.now() }; await save(v); });
      const r = await getJson(src.path);
      return await locked(async () => {
        const v = await load();
        v.scanning = null;
        v.last[src.name] = Date.now();
        const entry = { name: src.name, read: 0, added: 0, note: '' };
        if (r.status === 429) { entry.note = 'dibatasi Reddit (429), radar istirahat 15 menit'; v.backoffUntil = Date.now() + 15 * 60000; }
        else if (!r.json) entry.note = r.status === 403 ? 'ditolak Reddit (403), juga lewat tab reddit.com. Buka old.reddit.com, cek kamu sudah login, lalu klik Pindai sekarang lagi'
          : r.status === 404 ? 'subreddit tidak ditemukan' : r.status ? 'status ' + r.status : 'gagal terhubung' + (r.error ? ` (${r.error})` : '');
        else {
          const posts = R.parseListing(r.json);
          entry.read = posts.length;
          entry.way = lastWay;
          if (r.html) entry.info = r.bodies ? `dibaca dari halaman old.reddit.com, isi ${r.bodies} postingan dari RSS` : 'dibaca dari halaman old.reddit.com (judul saja)';
          const fresh = (await ingest(v, posts)).filter((l) => !quiet(v, l.sub));
          await fetchRules(v, posts);
          entry.added = fresh.length;
          if (fresh.length) await notify(v, fresh);
        }
        pushLog(v, entry);
        await save(v);
        return entry;
      });
    } finally { busy = false; }
  }

  async function ingest(v, posts) {
    const now = Date.now();
    const cfg = v.cfg;
    const map = new Map(v.leads.map((l) => [l.id, l]));
    const added = [];
    let lookups = 0;
    for (const p of posts) {
      const ex = map.get(p.id);
      if (ex) {
        // Jumlah komentar diperbarui setiap pindai. Lead yang jadi terlalu ramai dibuang, kecuali yang sudah kamu balas.
        ex.comments = p.comments; ex.score = p.score;
        ex.a = R.analyze(ex, cfg, v.authors[ex.author]);
        if (!ex.repliedAt && ex.a.score < cfg.minScore) map.delete(ex.id);
        continue;
      }
      if (p.createdAt && now - p.createdAt > cfg.maxAgeHours * 36e5) continue;
      let a = R.analyze(p, cfg, v.authors[p.author]);
      // Cek akun pemosting hanya untuk yang lolos saringan awal (paling banyak 4 per putaran).
      if (a.score >= cfg.minScore - 15 && !v.authors[p.author] && lookups < 4) {
        lookups++;
        const au = await author(p.author, v);
        if (au) a = R.analyze(p, cfg, au);
      }
      if (a.score < cfg.minScore) continue;
      if (levelOf(v, p.sub) === 'sembunyi') continue; // subreddit yang kamu sembunyikan tidak disimpan
      const rec = Object.assign({}, p, { a, foundAt: now });
      map.set(p.id, rec);
      added.push(rec);
    }
    v.leads = [...map.values()].sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0)).slice(0, MAX_LEADS);
    // Bersihkan cache akun yang lama
    Object.keys(v.authors).forEach((k) => { if (now - v.authors[k].at > 3 * AUTHOR_TTL) delete v.authors[k]; });
    return added.filter((l) => !l.createdAt || now - l.createdAt <= cfg.notifyMaxAgeMin * 60000);
  }

  // Postingan yang sudah kamu komentari otomatis ditandai "sudah dibalas".
  async function checkMine() {
    const v0 = await load();
    const r = await getJson(`/user/${encodeURIComponent(v0.cfg.me)}/comments`, { noHtml: true });
    // Balasan ke komentarmu. mark=false supaya pesanmu tidak ikut tertandai sudah dibaca.
    const inbox = await getJson('/message/comments?mark=false', { noHtml: true });
    await locked(async () => {
      const v = await load();
      v.mineAt = Date.now();
      if (r.json) {
        const done = new Map(R.commentedPostIds(r.json).map((x) => [x.id, x.at]));
        v.leads.forEach((l) => { if (done.has(l.id) && !l.repliedAt) { l.repliedAt = done.get(l.id); l.seenAt = l.seenAt || Date.now(); l.auto = true; } });
      }
      // Komentar yang dihapus AutoModerator: subreddit itu ditandai ketat, lengkap dengan alasannya.
      if (inbox.json) {
        for (const x of R.autoModRemovals(inbox.json)) {
          const k = subKey(x.sub);
          if (!k) continue;
          const info = v.subs[k] || (v.subs[k] = { name: x.sub });
          const prev = info.removed || { n: 0, at: 0 };
          if (x.at > prev.at) {
            info.removed = { n: prev.n + 1, at: x.at, reason: x.reason };
            // Penghapusan baru lebih kuat dari tanda Aman: subreddit kembali ketat.
            if (info.manual === 'aman') info.manual = '';
          }
        }
      }
      await save(v);
    });
  }

  // Aturan resmi subreddit, paling banyak 2 subreddit per putaran, diperbarui seminggu sekali.
  async function fetchRules(v, posts) {
    const now = Date.now();
    const leadSubs = new Set(v.leads.map((l) => subKey(l.sub)));
    const names = [...new Map(posts.map((p) => [subKey(p.sub), p.sub])).entries()]
      .filter(([k]) => k && !(v.subs[k] && v.subs[k].rules && now - v.subs[k].rules.at < RULES_TTL))
      .sort((a, b) => (leadSubs.has(b[0]) ? 1 : 0) - (leadSubs.has(a[0]) ? 1 : 0))
      .slice(0, 2);
    for (const [k, name] of names) {
      const r = await getJson(`/r/${encodeURIComponent(name)}/about/rules`, { noHtml: true });
      const info = v.subs[k] || (v.subs[k] = { name });
      info.name = name;
      if (r.json) { const rules = R.parseRules(r.json); info.rules = R.classifyRules(rules); info.ruleNames = rules.map((x) => x.name).slice(0, 15); }
      else info.rules = { count: 0, tags: [], level: 'belum', at: now - RULES_TTL + 6 * 36e5, fail: r.status || 0 }; // coba lagi 6 jam lagi
    }
  }

  /* ---------- notifikasi ---------- */
  const minsAgo = (ms) => { const m = Math.max(0, Math.round((Date.now() - ms) / 60000)); return m < 1 ? 'baru saja' : m < 60 ? `${m} menit lalu` : `${Math.floor(m / 60)} jam lalu`; };
  async function notify(v, list) {
    if (!v.cfg.notify) return;
    const show = list.slice(0, 3);
    for (const l of show) {
      const what = l.a.want.map(R.labelOf).join(', ');
      chrome.notifications.create('rd-' + l.id, {
        type: 'basic', iconUrl: 'icons/icon128.png',
        title: `🟠 Reddit r/${l.sub}: ${what}`,
        message: l.title.slice(0, 160),
        contextMessage: `u/${l.author} · ${l.createdAt ? 'diposting ' + minsAgo(l.createdAt) : 'baru ketemu'}${l.a.budget ? ' · budget ' + l.a.budget : ''}`,
        buttons: [{ title: 'Buka postingan' }, { title: 'Buka radar Reddit' }],
        requireInteraction: true, priority: 2
      });
    }
    if (list.length > show.length) chrome.notifications.create('rd-more-' + Date.now(), { type: 'basic', iconUrl: 'icons/icon128.png', title: `+${list.length - show.length} calon klien Reddit lain`, message: 'Buka radar Reddit untuk melihat semuanya.', priority: 1 });
    // Ke HP: dashboard online (push) dan ntfy, keduanya langsung membuka postingan Reddit.
    const xcfg = typeof getCfg === 'function' ? await getCfg() : {};
    for (const l of show) {
      const title = `Reddit r/${l.sub}: ${l.a.want.map(R.labelOf).join(', ')}`;
      const body = `${l.title.slice(0, 160)}${l.a.budget ? '\nBudget ' + l.a.budget : ''}\nDiposting ${minsAgo(l.createdAt)}`;
      try { if (typeof webPushAll === 'function') await webPushAll({ title, body, url: l.url, tag: 'rd-' + l.id }); } catch (e) { /* lanjut */ }
      if (xcfg.ntfyTopic && typeof pushPhone === 'function') await pushPhone(xcfg.ntfyTopic, title, body, l.url);
    }
  }

  async function openPage() {
    const url = PAGE();
    const tabs = await chrome.tabs.query({ url });
    if (tabs.length) { await chrome.tabs.update(tabs[0].id, { active: true }); await chrome.windows.update(tabs[0].windowId, { focused: true }); }
    else chrome.tabs.create({ url });
  }
  const postUrl = async (nid) => {
    const id = nid.replace(/^rd-/, '');
    const v = await load();
    const l = v.leads.find((x) => x.id === id);
    return l && l.url;
  };
  chrome.notifications.onClicked.addListener(async (nid) => {
    if (!nid.startsWith('rd-')) return;
    chrome.notifications.clear(nid);
    openPage();
  });
  chrome.notifications.onButtonClicked.addListener(async (nid, btn) => {
    if (!nid.startsWith('rd-')) return;
    chrome.notifications.clear(nid);
    const url = btn === 0 ? await postUrl(nid) : null;
    if (url) chrome.tabs.create({ url }); else openPage();
  });

  /* ---------- perintah dari halaman ---------- */
  async function handle(m) {
    if (m.type === 'redditGet') return load();
    if (m.type === 'redditScan') return tick(true);
    if (m.type === 'redditMine') { await checkMine(); return load(); }
    return locked(async () => {
      const v = await load();
      const now = Date.now();
      if (m.type === 'redditAct') {
        const l = v.leads.find((x) => x.id === m.id);
        if (!l) return v;
        l.seenAt = l.seenAt || now;
        if (m.a === 'reply') l.repliedAt = now;
        if (m.a === 'done') { l.repliedAt = l.repliedAt ? undefined : now; l.auto = false; }
        if (m.a === 'ignore') l.ignoredAt = now;
        if (m.a === 'restore') l.ignoredAt = undefined;
      } else if (m.type === 'redditCloud') {
        // Ditandai dibalas atau dibuang dari dashboard online (HP atau laptop lain).
        (m.rows || []).forEach((r) => {
          const l = v.leads.find((x) => x.id === r.id);
          if (!l) return;
          l.repliedAt = r.repliedAt || undefined;
          l.ignoredAt = r.ignoredAt || undefined;
          if (r.repliedAt) l.auto = false;
          l.seenAt = l.seenAt || now;
        });
      } else if (m.type === 'redditSeenAll') {
        v.leads.forEach((l) => { l.seenAt = l.seenAt || now; });
      } else if (m.type === 'redditCfg') {
        v.cfg = Object.assign({}, v.cfg, m.cfg || {});
        // Nilai ulang semua lead dengan pengaturan baru. Yang tidak lolos lagi dibuang, kecuali yang sudah kamu balas.
        v.leads.forEach((l) => { l.a = R.analyze(l, v.cfg, v.authors[l.author]); });
        v.leads = v.leads.filter((l) => l.repliedAt || l.a.score >= v.cfg.minScore);
      } else if (m.type === 'redditRescore') {
        // Template bawaan lama diganti yang memakai link portofolio. Template yang sudah kamu ubah tidak disentuh.
        ['comment', 'dm'].forEach((k) => { if (v.cfg[k] === R.OLD_TEMPLATES[k]) v.cfg[k] = R.DEFAULTS[k]; });
        // Subreddit komisi furry ditambahkan ke sumber "Subreddit cari artist" yang sudah tersimpan.
        const hs = v.cfg.sources.find((s) => s.name === 'Subreddit cari artist' && /^\/r\/HungryArtists\+/i.test(s.path || ''));
        if (hs && !/furrycommissions/i.test(hs.path)) hs.path = hs.path.replace(/\/new\s*$/, '+furrycommissions/new');
        // Portofolio sudah pindah ke Carrd, yang diterima r/HungryArtists: tandai Aman sekali saja. Pilihanmu sesudahnya tidak ditimpa.
        if (!v.haCarrd) {
          v.haCarrd = true;
          const ha = v.subs.hungryartists;
          if (ha && !ha.manual) ha.manual = 'aman';
        }
        // Pencarian stream overlay ditambahkan sekali ke sumber yang sudah tersimpan. Kalau kamu hapus, tidak muncul lagi.
        if (!v.streamSrc) {
          v.streamSrc = true;
          const ss = R.SOURCES.find((s) => s.name === 'Cari: stream overlay');
          if (ss && !v.cfg.sources.some((s) => s.name === ss.name)) v.cfg.sources.push(Object.assign({}, ss));
        }
        // Aturan berubah: nilai ulang, dan buang lead yang tidak lolos lagi (kecuali yang sudah kamu balas).
        v.leads.forEach((l) => { l.a = R.analyze(l, v.cfg, v.authors[l.author]); });
        v.leads = v.leads.filter((l) => l.repliedAt || l.a.score >= v.cfg.minScore);
      } else if (m.type === 'redditResetSources') {
        v.cfg.sources = JSON.parse(JSON.stringify(R.SOURCES));
      } else if (m.type === 'redditSub') {
        // Pilihanmu sendiri untuk satu subreddit: aman, sedang, ketat, sembunyi, atau '' (otomatis).
        const k = subKey(m.name);
        const info = v.subs[k] || (v.subs[k] = { name: m.name });
        info.manual = ['aman', 'sedang', 'ketat', 'sembunyi'].includes(m.manual) ? m.manual : '';
        if (info.manual === 'sembunyi') v.leads = v.leads.filter((l) => subKey(l.sub) !== k || l.repliedAt);
      } else if (m.type === 'redditWipe') {
        v.leads = []; v.last = {};
      }
      await save(v);
      return v;
    });
  }

  async function setup() {
    if (!(await chrome.alarms.get('reddit'))) chrome.alarms.create('reddit', { delayInMinutes: 0.3, periodInMinutes: 1 });
  }
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'reddit') tick(false); });
  chrome.runtime.onInstalled.addListener(() => { setup(); handle({ type: 'redditRescore' }); });
  chrome.runtime.onStartup.addListener(setup);

  self.RedditBg = { handle, tick, load };
})();
