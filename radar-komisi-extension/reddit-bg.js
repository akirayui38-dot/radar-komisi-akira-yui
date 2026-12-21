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

  const blank = () => ({ cfg: JSON.parse(JSON.stringify(R.DEFAULTS)), leads: [], log: [], authors: {}, last: {}, mineAt: 0, backoffUntil: 0, scanning: null });
  async function load() {
    const o = (await chrome.storage.local.get('rd')).rd;
    const v = Object.assign(blank(), o || {});
    v.cfg = Object.assign({}, R.DEFAULTS, v.cfg || {});
    if (!Array.isArray(v.cfg.sources) || !v.cfg.sources.length) v.cfg.sources = JSON.parse(JSON.stringify(R.SOURCES));
    return v;
  }
  const save = (v) => chrome.storage.local.set({ rd: v });
  // Semua perubahan lewat antrean ini supaya pemindai dan halaman tidak saling menimpa.
  let chain = Promise.resolve();
  const locked = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };
  const pushLog = (v, e) => { v.log = [Object.assign({ at: Date.now() }, e)].concat(v.log || []).slice(0, 30); };

  async function getJson(path) {
    // www.reddit.com dulu; kalau ditolak, coba old.reddit.com yang lebih longgar.
    let last = { status: 0 };
    for (const host of ['www.reddit.com', 'old.reddit.com']) {
      try {
        const r = await fetch(R.sourceUrl(path, host), { credentials: 'include', cache: 'no-store', headers: { Accept: 'application/json' } });
        if (r.status === 429) return { status: 429 };
        const type = r.headers.get('content-type') || '';
        if (r.ok && type.includes('json')) return { status: r.status, json: await r.json() };
        last = { status: r.status };
      } catch (e) { last = { status: 0 }; }
    }
    return last;
  }

  async function author(name, v) {
    const c = v.authors[name];
    if (c && Date.now() - c.at < AUTHOR_TTL) return c;
    const r = await getJson(`/user/${encodeURIComponent(name)}/about`);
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
        else if (!r.json) entry.note = r.status === 403 ? 'ditolak Reddit (403). Buka reddit.com dan login dulu' : r.status === 404 ? 'subreddit tidak ditemukan' : r.status ? 'status ' + r.status : 'gagal terhubung';
        else {
          const posts = R.parseListing(r.json);
          entry.read = posts.length;
          const fresh = await ingest(v, posts);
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
      if (ex) { ex.comments = p.comments; ex.score = p.score; continue; }
      if (p.createdAt && now - p.createdAt > cfg.maxAgeHours * 36e5) continue;
      let a = R.analyze(p, cfg, v.authors[p.author]);
      // Cek akun pemosting hanya untuk yang lolos saringan awal (paling banyak 4 per putaran).
      if (a.score >= cfg.minScore - 15 && !v.authors[p.author] && lookups < 4) {
        lookups++;
        const au = await author(p.author, v);
        if (au) a = R.analyze(p, cfg, au);
      }
      if (a.score < cfg.minScore) continue;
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
    const r = await getJson(`/user/${encodeURIComponent(v0.cfg.me)}/comments`);
    await locked(async () => {
      const v = await load();
      v.mineAt = Date.now();
      if (r.json) {
        const done = new Map(R.commentedPostIds(r.json).map((x) => [x.id, x.at]));
        v.leads.forEach((l) => { if (done.has(l.id) && !l.repliedAt) { l.repliedAt = done.get(l.id); l.seenAt = l.seenAt || Date.now(); l.auto = true; } });
      }
      await save(v);
    });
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
      } else if (m.type === 'redditSeenAll') {
        v.leads.forEach((l) => { l.seenAt = l.seenAt || now; });
      } else if (m.type === 'redditCfg') {
        v.cfg = Object.assign({}, v.cfg, m.cfg || {});
        // Nilai ulang semua lead dengan pengaturan baru
        v.leads.forEach((l) => { l.a = R.analyze(l, v.cfg, v.authors[l.author]); });
      } else if (m.type === 'redditResetSources') {
        v.cfg.sources = JSON.parse(JSON.stringify(R.SOURCES));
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
  chrome.runtime.onInstalled.addListener(setup);
  chrome.runtime.onStartup.addListener(setup);

  self.RedditBg = { handle, tick, load };
})();
