// Radar SEO Fiverr: membuka halaman pencarian Fiverr pelan-pelan di jendela kecil, membaca posisi gig
// kamu, lalu menutupnya. Kalau Fiverr minta verifikasi manusia, radar berhenti dan kamu yang
// menyelesaikannya sendiri. Dipakai oleh background.js lewat importScripts.
(function () {
  'use strict';

  const KW_VERSION = 4;
  const KW = (q, gig, svc) => ({ q, gig: gig || '', svc: svc || FiverrCore.serviceOf(q), on: true });
  // Data gig awal dari Fiverr, sampai radar membaca halaman gignya sendiri.
  const seedGig = (slug) => Object.assign({ title: FiverrCore.slugTitle(slug), tags: [], desc: '', sub: null }, FiverrCore.GIG_SEED[slug] || {}, { at: 0, src: FiverrCore.GIG_SEED[slug] ? 'seed' : 'slug' });
  const DEFAULTS = {
    cfg: { on: true, everyMin: 20, maxPages: 3, staleHours: 36, me: FiverrCore.ME },
    // Hanya gig yang ada di fiverr.com/akira_yui12, masing-masing dengan kata kuncinya.
    keywords: FiverrCore.SERVICES.flatMap((s) => s.kw.map((q) => KW(q, s.gig, s.key))),
    kwVersion: KW_VERSION,
    gigs: Object.fromEntries(FiverrCore.SERVICES.filter((s) => s.gig).map((s) => [s.gig, seedGig(s.gig)])),
    snaps: {},
    blocked: null,
    job: null,
    log: [],
  };
  // Jasa sebuah kata kunci ikut gig yang dipasangkan; kalau belum ada gig, ditebak dari katanya.
  const svcOfKeyword = (k) => (FiverrCore.SERVICES.find((s) => k.gig && s.gig === k.gig) || {}).key || FiverrCore.serviceOf(k.q);
  const HISTORY = 30;
  const GIG_STALE = 7 * 864e5;
  const GIG_RETRY = 2 * 36e5;
  const OLD = new Set(FiverrCore.OLD_DEFAULTS);

  const load = async () => {
    const o = (await chrome.storage.local.get('fv')).fv;
    const v = Object.assign({}, JSON.parse(JSON.stringify(DEFAULTS)), o || {});
    v.cfg = Object.assign({}, DEFAULTS.cfg, v.cfg);
    if (o && (o.kwVersion || 1) < KW_VERSION) {
      // Daftar lama: buang kata kunci bawaan yang tidak cocok lagi dengan gig di Fiverr
      // (riset jasa tanpa gig, dan anime PFP karena gig itu sekarang furry), lalu tambahkan yang baru.
      const drop = (k) => OLD.has(keyOf(k.q)) || (!k.gig && FiverrCore.DROPPED.includes(k.svc));
      v.keywords.filter(drop).forEach((k) => { delete v.snaps[keyOf(k.q)]; });
      v.keywords = v.keywords.filter((k) => !drop(k));
      v.keywords.forEach((k) => { k.svc = svcOfKeyword(k); });
      const have = new Set(v.keywords.map((k) => keyOf(k.q)));
      DEFAULTS.keywords.forEach((k) => { if (!have.has(keyOf(k.q))) v.keywords.push(Object.assign({}, k)); });
      Object.keys(DEFAULTS.gigs).forEach((s) => { const g = v.gigs[s]; if (!g || g.src === 'slug') v.gigs[s] = seedGig(s); else if (g.failAt) delete g.failAt; });
      if (v.cfg.staleHours === 24) v.cfg.staleHours = 36;
      v.kwVersion = KW_VERSION;
    }
    v.keywords.forEach((k) => { if (!k.svc) k.svc = svcOfKeyword(k); });
    // 30 Des 2026: Fiverr SEO dimatikan sementara, sekali saja. Tombol Aktifkan di halaman Fiverr SEO menyalakannya lagi.
    if (!v.pausedOnce) { v.pausedOnce = true; v.cfg.on = false; await save(v); }
    return v;
  };
  const save = (v) => chrome.storage.local.set({ fv: v });
  const keyOf = (q) => FiverrCore.norm(q);
  const searchUrl = (q, page) => `https://www.fiverr.com/search/gigs?query=${encodeURIComponent(q)}&source=main_banner&search_in=everywhere${page > 1 ? '&page=' + page : ''}`;
  const pushLog = (v, text) => { v.log = [{ at: Date.now(), text }].concat(v.log || []).slice(0, 40); };

  async function setup() {
    const v = await load();
    await chrome.alarms.clear('fiverr');
    if (v.cfg.on) chrome.alarms.create('fiverr', { delayInMinutes: 1, periodInMinutes: Math.max(5, +v.cfg.everyMin || 20) });
  }

  /* ---------- memilih pekerjaan berikutnya ---------- */
  function nextTask(v) {
    const now = Date.now();
    const used = new Set(v.keywords.filter((k) => k.on && k.gig).map((k) => k.gig));
    const gig = [...used].find((s) => !v.gigs[s] || (v.gigs[s].src !== 'manual' && now - (v.gigs[s].at || 0) > GIG_STALE && !(v.gigs[s].failAt > now - GIG_RETRY)));
    if (gig) return { kind: 'gig', slug: gig, url: `https://www.fiverr.com/${v.cfg.me}/${gig}` };
    const stale = v.keywords
      .filter((k) => k.on && k.q.trim())
      .map((k) => ({ k, last: ((v.snaps[keyOf(k.q)] || [])[0] || {}).at || 0 }))
      .filter((x) => now - x.last > v.cfg.staleHours * 36e5)
      .sort((a, b) => a.last - b.last)[0];
    if (stale) return { kind: 'search', q: stale.k.q, gig: stale.k.gig, page: 1, url: searchUrl(stale.k.q, 1) };
    return null;
  }

  async function openWindow(url) {
    try {
      const w = await chrome.windows.create({ url, focused: false, state: 'minimized' });
      return { winId: w.id, tabId: w.tabs[0].id };
    } catch (e) {
      const t = await chrome.tabs.create({ url, active: false });
      return { winId: null, tabId: t.id };
    }
  }
  async function closeJob(job) {
    if (!job) return;
    try { if (job.winId) await chrome.windows.remove(job.winId); else await chrome.tabs.remove(job.tabId); } catch (e) { /* sudah ditutup */ }
  }

  async function tick(force, only) {
    const v = await load();
    if (!force && !v.cfg.on) return { skipped: 'mati' };
    if (v.blocked) return { skipped: 'menunggu verifikasi Fiverr' };
    if (v.job && Date.now() - v.job.at < 3 * 60000) return { skipped: 'masih memeriksa ' + (v.job.q || v.job.slug) };
    if (v.job) { await closeJob(v.job); v.job = null; }
    let task = nextTask(v);
    if (only) { const k = v.keywords.find((x) => keyOf(x.q) === keyOf(only)) || KW(only, ''); task = { kind: 'search', q: k.q, gig: k.gig, page: 1, url: searchUrl(k.q, 1) }; }
    if (!task) { await save(v); return { skipped: 'semua kata kunci sudah dicek hari ini' }; }
    const win = await openWindow(task.url);
    v.job = Object.assign(task, win, { at: Date.now(), found: [], first: null });
    await save(v);
    chrome.alarms.create('fiverrTimeout', { delayInMinutes: 2.5 });
    return { started: task.q || task.slug };
  }

  async function timeout() {
    const v = await load();
    if (!v.job || Date.now() - v.job.at < 2 * 60000) return;
    await closeJob(v.job);
    if (v.job.kind === 'search' && v.job.first) finishSearch(v, v.job);
    else { pushLog(v, `Halaman ${v.job.q || v.job.slug} tidak terbaca (terlalu lama)`); if (v.job.kind === 'gig' && v.gigs[v.job.slug]) v.gigs[v.job.slug].failAt = Date.now(); }
    v.job = null;
    await save(v);
  }

  /* ---------- menyimpan hasil ---------- */
  function finishSearch(v, job) {
    const first = job.first;
    const stats = FiverrCore.marketStats(first);
    const mine = job.found.slice().sort((a, b) => a.rank - b.rank);
    const target = mine.find((g) => g.slug === job.gig) || null;
    const best = mine[0] || null;
    const snap = {
      at: Date.now(), q: job.q, target: job.gig || '', pages: job.page,
      rank: target ? target.rank : null, organic: target ? target.organic : null,
      best: best ? { slug: best.slug, rank: best.rank, organic: best.organic, sub: best.sub } : null,
      mine: mine.map((g) => ({ slug: g.slug, rank: g.rank, organic: g.organic })),
      stats,
      top: first.gigs.filter((g) => !g.promoted).slice(0, 15).map((g) => ({ rank: g.rank, seller: g.seller, slug: g.slug, url: g.url, title: g.title, reviews: g.reviews, rating: g.rating, level: g.level, price: g.price, sub: g.sub })),
      promoted: first.gigs.filter((g) => g.promoted).length,
      suggestions: first.suggestions,
      source: job.manual ? 'manual' : 'otomatis',
    };
    // Cadangan: judul dan subkategori gig kamu juga terbaca dari hasil pencarian.
    mine.forEach((g) => {
      const cur = v.gigs[g.slug];
      if (g.title && (!cur || cur.src === 'slug' || cur.src === 'seed')) v.gigs[g.slug] = Object.assign({}, cur || { tags: [], desc: '' }, { title: g.title, sub: g.sub || (cur && cur.sub) || null, src: cur && cur.src === 'seed' ? 'seed' : 'pencarian' });
    });
    const k = keyOf(job.q);
    v.snaps[k] = [snap].concat(v.snaps[k] || []).slice(0, HISTORY);
    const where = best ? `posisi ${best.rank}` : `tidak muncul di ${job.page} halaman`;
    pushLog(v, `"${job.q}": ${where}, ${stats.demandLabel.toLowerCase()} (${stats.total} gig)`);
  }

  function absorb(job, snap, me) {
    if (snap.page === 1 || !job.first) job.first = snap;
    let organicBefore = (job.organicSeen || 0);
    snap.gigs.forEach((g) => {
      if (!g.promoted) organicBefore++;
      if (g.seller === me && !job.found.some((f) => f.slug === g.slug)) job.found.push({ slug: g.slug, rank: g.rank, organic: g.promoted ? null : organicBefore, sub: g.sub, title: g.title });
    });
    job.organicSeen = organicBefore;
  }

  async function onPage(m, sender) {
    const v = await load();
    const tabId = sender && sender.tab && sender.tab.id;
    const isJob = v.job && tabId === v.job.tabId;
    const me = String(v.cfg.me).toLowerCase();

    if (m.kind === 'blocked') {
      if (!isJob) return;
      v.blocked = { at: Date.now(), url: m.url, winId: v.job.winId, tabId };
      if (v.job.first) finishSearch(v, v.job);
      v.job = null;
      pushLog(v, 'Fiverr minta verifikasi manusia. Radar Fiverr berhenti dulu.');
      await save(v);
      chrome.notifications.create('fv-blocked', { type: 'basic', iconUrl: 'icons/icon128.png', title: 'Fiverr minta verifikasi', message: 'Klik untuk membuka jendelanya, lalu selesaikan verifikasinya sendiri. Radar Fiverr lanjut setelah itu.', requireInteraction: true, priority: 2 });
      return;
    }
    // Halaman Fiverr normal terbuka lagi: berarti verifikasi sudah beres.
    if (v.blocked && (m.kind === 'search' || m.kind === 'gig')) { v.blocked = null; pushLog(v, 'Fiverr bisa dibuka lagi. Radar Fiverr lanjut.'); chrome.notifications.clear('fv-blocked'); }

    if (m.kind === 'gig' && m.seller === me) {
      const old = v.gigs[m.slug] || {};
      if (old.src !== 'manual' && (m.gig.title || m.gig.tags.length)) v.gigs[m.slug] = Object.assign({}, m.gig, { at: Date.now(), src: 'halaman gig' });
      else if (old.src === 'manual' && !old.sub && m.gig.sub) old.sub = m.gig.sub;
      if (isJob) {
        await closeJob(v.job);
        if (m.gig.title || m.gig.tags.length) pushLog(v, `Gig "${(m.gig.title || m.slug).slice(0, 50)}" dibaca: ${m.gig.tags.length} tag`);
        else { pushLog(v, `Halaman gig ${m.slug} terbuka tapi datanya tidak terbaca`); if (v.gigs[m.slug]) v.gigs[m.slug].failAt = Date.now(); }
        v.job = null;
      }
    } else if (isJob && v.job.kind === 'gig' && m.kind === 'gig') {
      // Fiverr mengalihkan ke halaman lain (misalnya gig dijeda atau dihapus).
      await closeJob(v.job);
      pushLog(v, `Gig ${v.job.slug} dialihkan ke ${m.url.replace('https://www.fiverr.com', '')}`);
      if (v.gigs[v.job.slug]) v.gigs[v.job.slug].failAt = Date.now();
      v.job = null;
    } else if (m.kind === 'search' && m.snap && m.snap.query) {
      if (isJob && v.job.kind === 'search') {
        const job = v.job;
        absorb(job, m.snap, me);
        const gotTarget = job.gig ? job.found.some((f) => f.slug === job.gig) : job.found.length > 0;
        // Kata kunci riset (tanpa gig) cukup halaman 1: yang dicari datanya, bukan posisi.
        const limit = job.gig ? v.cfg.maxPages : 1;
        if (gotTarget || job.page >= limit || !m.snap.hasMore) {
          await closeJob(job); finishSearch(v, job); v.job = null;
        } else {
          job.page++; job.at = Date.now();
          const url = searchUrl(job.q, job.page);
          // Jeda acak seperti orang yang menggulir ke halaman berikutnya.
          setTimeout(() => chrome.tabs.update(tabId, { url }).catch(() => {}), 6000 + Math.random() * 8000);
          chrome.alarms.create('fiverrTimeout', { delayInMinutes: 2.5 });
        }
      } else if (!isJob && m.snap.page === 1) {
        // Kamu sendiri yang mencari di Fiverr: hasil halaman 1 ikut dicatat.
        const k = v.keywords.find((x) => keyOf(x.q) === keyOf(m.snap.query));
        const job = { q: m.snap.query, gig: k ? k.gig : '', page: 1, found: [], first: null, manual: true };
        absorb(job, m.snap, me);
        finishSearch(v, job);
      }
    } else if (isJob && m.kind === 'empty') {
      await closeJob(v.job); pushLog(v, `Halaman "${v.job.q || v.job.slug}" kosong atau berubah bentuk`); v.job = null;
    }
    await save(v);
  }

  async function handle(m, sender) {
    if (m.type === 'fiverrPage') return onPage(m, sender);
    if (m.type === 'fiverrTick') return tick(true, m.q);
    if (m.type === 'fiverrSetup') return setup();
    if (m.type === 'fiverrResume') { const v = await load(); v.blocked = null; await save(v); return tick(true); }
    if (m.type === 'fiverrShowBlocked') return showBlocked();
    if (m.type === 'fiverrState') return load();
    if (m.type === 'fiverrSave') {
      // Perubahan dari halaman Radar SEO Fiverr: pengaturan, daftar kata kunci, data gig manual.
      const v = await load();
      if (m.cfg) v.cfg = Object.assign(v.cfg, m.cfg);
      if (m.keywords) v.keywords = m.keywords;
      if (m.gig) v.gigs[m.gig.slug] = Object.assign({}, v.gigs[m.gig.slug] || {}, m.gig.data, { at: Date.now() });
      if (m.dropSnaps) delete v.snaps[keyOf(m.dropSnaps)];
      await save(v);
      return v;
    }
    return null;
  }

  async function showBlocked() {
    const v = await load();
    const b = v.blocked;
    try {
      if (b && b.winId) { await chrome.windows.update(b.winId, { state: 'normal', focused: true }); return true; }
      if (b && b.tabId) { const t = await chrome.tabs.update(b.tabId, { active: true }); await chrome.windows.update(t.windowId, { focused: true }); return true; }
    } catch (e) { /* jendela sudah ditutup */ }
    await chrome.tabs.create({ url: (b && b.url) || 'https://www.fiverr.com/' });
    return true;
  }

  chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'fiverr') tick(false); if (a.name === 'fiverrTimeout') timeout(); });
  chrome.notifications.onClicked.addListener((id) => { if (id === 'fv-blocked') { chrome.notifications.clear(id); showBlocked(); } });
  chrome.runtime.onInstalled.addListener(setup);
  chrome.runtime.onStartup.addListener(setup);
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area === 'local' && ch.fv && JSON.stringify((ch.fv.newValue || {}).cfg) !== JSON.stringify((ch.fv.oldValue || {}).cfg)) setup();
  });

  self.FiverrBg = { handle, DEFAULTS, tick };
})();
