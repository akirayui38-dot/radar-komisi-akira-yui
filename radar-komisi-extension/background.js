// Pemindai latar belakang. Jalan selama Chrome terbuka, walau dashboard ditutup.
importScripts('core.js', 'sync.js', 'webpush.js', 'fiverr-core.js', 'fiverr-bg.js', 'reddit-core.js', 'reddit-bg.js', 'carrd-bg.js');

const get = async (k, d) => { const o = await chrome.storage.local.get(k); return o[k] === undefined ? d : o[k]; };
const set = (obj) => chrome.storage.local.set(obj);
const getCfg = async () => Object.assign({}, RADAR_DEFAULTS, await get('cfg', {}));
const DASH = () => chrome.runtime.getURL('dashboard.html');
const cloud = RadarSync.create({ load: () => get('cloud', null), save: (v) => set({ cloud: v }) });
const iso = RadarSync.iso;

// Pencarian yang ditambahkan belakangan, supaya ikut masuk ke daftar pencarian yang sudah tersimpan.
const NEW_QUERIES = ['Pembeli umum', 'Minta digambar', 'Ref sheet commission', 'Hashtag komisi', 'Bahasa Spanyol', 'Bahasa Portugis', 'Stream overlay'];

// Jeda pindai mengikuti jam ramai pembeli Amerika (21.00 sampai 09.00 WIB). Di jam sepi jedanya lebih longgar.
// Kalau X membatasi (429), jedanya dilipatgandakan selama 20 menit.
async function scanGapSec(cfg) {
  const base = Math.max(30, cfg.scanSeconds || 45);
  const wib = (new Date().getUTCHours() + 7) % 24;
  const peak = wib >= 21 || wib < 9;
  let gap = peak ? Math.max(30, Math.round(base * 0.67)) : Math.round(base * 1.6);
  if (Date.now() < (await get('backoffUntil', 0))) gap *= 3;
  return { gap, peak };
}

async function setupAlarm() {
  const cfg = await getCfg();
  await chrome.alarms.clear('scan');
  // Alarm berdetak tiap 30 detik, lalu scan() sendiri yang memutuskan apakah jedanya sudah cukup.
  chrome.alarms.create('scan', { delayInMinutes: 0.1, periodInMinutes: 0.5 });
  if (!(await chrome.alarms.get('sync'))) chrome.alarms.create('sync', { delayInMinutes: 0.2, periodInMinutes: 1 });
  await chrome.alarms.clear('remind');
  if (cfg.remindMin) chrome.alarms.create('remind', { delayInMinutes: 5, periodInMinutes: 5 });
  updateBadge();
}
chrome.runtime.onInstalled.addListener(async () => {
  // Pencarian baru dari versi terbaru ikut masuk walaupun kamu pernah menyimpan daftar pencarian sendiri.
  const saved = await get('cfg', null);
  if (saved && Array.isArray(saved.queries)) {
    const names = new Set(saved.queries.map((q) => q.name));
    const add = RADAR_DEFAULTS.queries.filter((q) => NEW_QUERIES.includes(q.name) && !names.has(q.name));
    // Tweet berbahasa Indonesia sudah tidak dipakai, jadi pencarian Indonesia dimatikan sekali saja.
    const idq = (await get('idQueryOff', false)) ? null : saved.queries.find((q) => q.name === 'Bahasa Indonesia' && q.on);
    if (idq) idq.on = false;
    // #LFA ternyata kebanyakan tweet MMA, jadi dihapus dari pencarian hashtag yang tersimpan.
    let lfaFixed = false;
    saved.queries.forEach((q) => { if (/#lfa OR /i.test(q.q || '')) { q.q = q.q.replace(/#lfa OR /i, ''); lfaFixed = true; } });
    if (add.length) saved.queries = add.concat(saved.queries);
    if (add.length || idq || lfaFixed) await set({ cfg: saved });
    await set({ idQueryOff: true });
  }
  setupAlarm(); handle({ type: 'rescore' });
});
chrome.runtime.onStartup.addListener(setupAlarm);
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== 'local') return;
  if (ch.cfg) setupAlarm();
  if (ch.leads || ch.rd) updateBadge();
});
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'scan') scan(false); if (a.name === 'remind') remind(); if (a.name === 'sync') cloudSync().finally(() => CarrdBg.tick()); });

// Ikon ekstensi membuka halaman awal (portofolio). Notifikasi lead langsung ke halaman radar.
async function openDash(radar) {
  const url = DASH(), go = url + (radar ? '#radar' : '');
  try {
    const tabs = await chrome.tabs.query({ url });
    if (tabs.length) {
      await chrome.tabs.update(tabs[0].id, radar ? { active: true, url: go } : { active: true });
      await chrome.windows.update(tabs[0].windowId, { focused: true });
      return;
    }
  } catch (e) { /* buka tab baru */ }
  chrome.tabs.create({ url: go });
}
chrome.action.onClicked.addListener(() => openDash(false));
chrome.notifications.onClicked.addListener((id) => { if (id.startsWith('fv-') || id.startsWith('rd-')) return; chrome.notifications.clear(id); openDash(true); });

/* ---------- memindai ---------- */
let busy = false;
async function scan(force) {
  if (busy) return { skipped: 'sibuk' };
  if (!force && (await get('paused', false))) return { skipped: 'dijeda' };
  const cfg = await getCfg();
  const qs = cfg.queries.filter((q) => q.on && q.q.trim());
  if (!qs.length) return { skipped: 'tidak ada pencarian' };
  if (!force) {
    const { gap } = await scanGapSec(cfg);
    if (Date.now() - (await get('lastScanAt', 0)) < gap * 1000 - 3000) return { skipped: 'menunggu jeda' };
  }
  busy = true;
  await set({ lastScanAt: Date.now() });
  const qi = ((await get('qi', -1)) + 1) % qs.length;
  const q = qs[qi];
  const entry = { name: q.name, at: Date.now(), read: 0, added: 0, note: '' };
  await set({ qi, scanning: { name: q.name, at: Date.now() } });
  try {
    const path = q.q.trim().startsWith('/') ? q.q.trim() : `/search?q=${encodeURIComponent(q.q)}&f=live&src=typed_query`;
    const r = await fetch('https://x.com' + path, { credentials: 'include', cache: 'no-store' });
    const html = await r.text();
    const loggedIn = /\\?"viewerScreenName\\?":\\?"[^"\\]+/.test(html);
    const tweets = RadarCore.extractFromHtml(html);
    entry.read = tweets.length;
    if (r.status === 429) { entry.note = 'dibatasi X (429), pindai diperlambat 20 menit'; await set({ backoffUntil: Date.now() + 20 * 60000 }); }
    else if (!loggedIn && !tweets.length) entry.note = 'belum login X';
    else if (!r.ok) entry.note = 'status ' + r.status;
    else entry.added = (await ingest(tweets, cfg)).length;
    if (r.ok && loggedIn) await watchBlind(entry, qs.length);
  } catch (e) {
    entry.note = 'gagal terhubung';
  }
  const log = await get('scanLog', []);
  log.unshift(entry);
  await set({ scanLog: log.slice(0, 12), scanning: null });
  busy = false;
  cloudSync();
  return entry;
}

// Kalau satu putaran penuh pencarian tidak menemukan satu tweet pun, kemungkinan besar X mengubah halamannya
// dan radar tidak bisa membaca. Beri tahu sekali, supaya radar tidak berhenti diam-diam.
async function watchBlind(entry, round) {
  if (entry.read) { if (await get('blindRun', 0)) await set({ blindRun: 0 }); return; }
  const n = (await get('blindRun', 0)) + 1;
  await set({ blindRun: n });
  if (n >= round) entry.note = 'tidak ada tweet terbaca, mungkin X mengubah halamannya';
  if (n !== round) return;
  const title = 'Radar X tidak bisa membaca tweet', message = 'Satu putaran pencarian tidak menemukan tweet sama sekali. Kemungkinan X mengubah halamannya, jadi radar perlu diperbarui.';
  chrome.notifications.create('rkx-blind-' + Date.now(), { type: 'basic', iconUrl: 'icons/icon128.png', title, message, requireInteraction: true, priority: 2 });
  await webPushAll({ title, body: message, url: WEB_DASH, tag: 'blind' });
}

async function ingest(tweets, cfg) {
  const leads = await get('leads', []);
  const map = new Map(leads.map((l) => [l.id, l]));
  const now = Date.now();
  const added = [];
  // Teks yang sama dari beberapa akun berbeda = template akun pancingan.
  const owners = new Map();
  const own = (x) => {
    const k = RadarCore.templateKey(x.text);
    if (k.length < 40) return;
    if (!owners.has(k)) owners.set(k, new Set());
    owners.get(k).add((x.user && x.user.handle || '').toLowerCase());
  };
  leads.forEach(own);
  tweets.forEach(own);
  const dupOf = (x) => { const k = RadarCore.templateKey(x.text); return owners.has(k) ? owners.get(k).size - 1 : 0; };
  for (const l of leads) {
    const d = dupOf(l);
    if (d !== (l.dupCount || 0)) { l.dupCount = d; const a = RadarCore.analyze(l, cfg, now); l.lead = a.lead; l.bot = a.bot; }
  }
  for (const t of tweets) {
    t.dupCount = dupOf(t);
    const a = RadarCore.analyze(t, cfg, now);
    const ex = map.get(t.id);
    if (ex) {
      Object.assign(ex, { replyCount: t.replyCount, likeCount: t.likeCount, user: t.user, bot: a.bot, lead: a.lead });
      continue;
    }
    if (a.lead.score < cfg.minLeadScore) continue;
    const rec = Object.assign({}, t, { lead: a.lead, bot: a.bot, foundAt: now });
    map.set(t.id, rec);
    added.push(rec);
  }
  await saveLeads(map);
  const good = added.filter((l) => l.bot.label !== 'bot' && l.bot.label !== 'engagement');
  // Hanya tweet yang masih segar yang dibunyikan. Tweet lama yang baru ketemu tetap masuk dashboard tanpa notifikasi.
  const fresh = good.filter((l) => !l.createdAt || now - l.createdAt <= (cfg.notifyMaxAgeMin || 120) * 60000);
  if (fresh.length) await notifyLeads(fresh, cfg);
  return added;
}

/* ---------- notifikasi ---------- */
const LBL = { asli: 'Beneran cari artist', waspada: 'Perlu dicek dulu' };
const minsAgo = (ms) => { const m = Math.max(0, Math.round((Date.now() - ms) / 60000)); return m < 1 ? 'baru saja' : m < 60 ? `${m} menit lalu` : `${Math.floor(m / 60)} jam lalu`; };

async function notifyLeads(list, cfg) {
  const map = (await chrome.storage.session.get('notifMap')).notifMap || {};
  const show = list.slice(0, 3);
  if (cfg.notify) {
    for (const l of show) {
      const id = 'rkx-' + l.id;
      map[id] = l.url;
      chrome.notifications.create(id, {
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: `🔔 Perlu dibidding: @${l.user.handle}`,
        message: l.text.slice(0, 160),
        contextMessage: `${l.createdAt ? 'Diposting ' + minsAgo(l.createdAt) : 'Baru ketemu'} · ${LBL[l.bot.label] || l.bot.label}`,
        buttons: [{ title: 'Buka dashboard' }, { title: 'Buka tweet' }],
        requireInteraction: cfg.stickyNotify !== false,
        priority: 2
      });
    }
    if (list.length > show.length) {
      chrome.notifications.create('rkx-more-' + Date.now(), { type: 'basic', iconUrl: 'icons/icon128.png', title: `+${list.length - show.length} calon klien lain`, message: 'Buka dashboard untuk melihat semuanya.', priority: 1 });
    }
    await chrome.storage.session.set({ notifMap: map });
  }
  for (const l of show) await webPushAll(leadPush(l));
  if (list.length > show.length) await webPushAll({ title: `+${list.length - show.length} calon klien lain`, body: 'Buka dashboard untuk melihat semuanya.', url: WEB_DASH, tag: 'more' });
  if (cfg.ntfyTopic) {
    for (const l of show) {
      await pushPhone(cfg.ntfyTopic, `Perlu dibidding: @${l.user.handle}`, `${l.text.slice(0, 220)}\n\n${l.createdAt ? 'Diposting ' + minsAgo(l.createdAt) : ''}`, l.url);
    }
  }
}

/* ---------- notifikasi push ke dashboard online di HP ---------- */
const WEB_DASH = 'https://akirayui38-dot.github.io/radar-komisi-akira-yui/web/';
async function pushKeys() {
  let k = await get('vapid', null);
  if (!k) { k = await RadarPush.makeKeys(); await set({ vapid: k }); }
  return k;
}
async function dropSub(endpoint) {
  try { await cloud.req(`radar_push?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'DELETE', prefer: 'return=minimal' }); } catch (e) { /* dicoba lagi nanti */ }
}
// Kirim ke semua HP yang menyalakan notifikasi. Hasil: jumlah HP yang menerima.
async function webPushAll(data) {
  await cloud.ready;
  if (!cloud.on()) return 0;
  const subs = await get('pushSubs', []);
  if (!subs.length) return 0;
  const keys = await pushKeys();
  let ok = 0;
  const dead = [];
  for (const row of subs) {
    try {
      const st = await RadarPush.send(row.sub, data, keys, WEB_DASH);
      if (st >= 200 && st < 300) ok++;
      else if (st === 404 || st === 410) dead.push(row.endpoint);
      else await set({ pushNote: `Notifikasi ke HP ditolak (status ${st}). Matikan lalu nyalakan lagi notifikasi di HP.` });
    } catch (e) { /* jaringan putus, dicoba di notifikasi berikutnya */ }
  }
  if (ok) await set({ pushNote: '' });
  if (dead.length) {
    await set({ pushSubs: subs.filter((r) => !dead.includes(r.endpoint)) });
    for (const ep of dead) await dropSub(ep);
  }
  return ok;
}
const leadPush = (l) => ({
  title: `Perlu dibidding: @${l.user.handle}`,
  body: l.text.slice(0, 180) + (l.createdAt ? `\nDiposting ${minsAgo(l.createdAt)}` : ''),
  url: WEB_DASH + '#lead=' + encodeURIComponent(l.id),
  tag: 'lead-' + l.id
});

// Notifikasi ke HP lewat ntfy.sh (aplikasi gratis di Android dan iPhone, tanpa akun).
async function pushPhone(topic, title, message, click) {
  try {
    const r = await fetch('https://ntfy.sh/', {
      method: 'POST',
      body: JSON.stringify({ topic, title, message, click, priority: 4, tags: ['bell'] })
    });
    return r.ok;
  } catch (e) { return false; }
}

chrome.notifications.onButtonClicked.addListener(async (id, btn) => {
  if (id.startsWith('rd-')) return; // ditangani reddit-bg.js
  const map = (await chrome.storage.session.get('notifMap')).notifMap || {};
  chrome.notifications.clear(id);
  if (btn === 1 && map[id]) chrome.tabs.create({ url: map[id] });
  else openDash(true);
});

// Pengingat: lead bagus yang belum dilihat dan belum dibalas setelah sekian menit.
async function remind() {
  const cfg = await getCfg();
  const every = cfg.remindMin || 0;
  if (!every) return;
  const leads = await get('leads', []);
  const now = Date.now();
  const due = leads.filter((l) => !l.seenAt && !l.repliedAt && !l.ignoredAt && l.bot && (l.bot.label === 'asli' || l.bot.label === 'waspada')
    && now - (l.foundAt || now) >= every * 60000 && (!l.createdAt || now - l.createdAt < 24 * 3600000) && !l.remindedAt);
  if (!due.length) return;
  const newest = due.reduce((a, b) => ((a.createdAt || 0) > (b.createdAt || 0) ? a : b));
  const title = `⏰ ${due.length} calon klien belum kamu balas`;
  const msg = `Terbaru: @${newest.user.handle}, ${newest.createdAt ? 'diposting ' + minsAgo(newest.createdAt) : ''}. Makin cepat dibalas, makin besar peluangnya.`;
  if (cfg.notify) chrome.notifications.create('rkx-remind-' + now, { type: 'basic', iconUrl: 'icons/icon128.png', title, message: msg, requireInteraction: cfg.stickyNotify !== false, priority: 2 });
  if (cfg.ntfyTopic) await pushPhone(cfg.ntfyTopic, title, msg, newest.url);
  await webPushAll({ title, body: msg, url: WEB_DASH + '#lead=' + encodeURIComponent(newest.id), tag: 'remind' });
  const ids = new Set(due.map((l) => l.id));
  const fresh = await get('leads', []);
  fresh.forEach((l) => { if (ids.has(l.id)) l.remindedAt = now; });
  await set({ leads: fresh });
}

function saveLeads(map) {
  const arr = [...map.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 600);
  return set({ leads: arr });
}

// Lead Reddit yang belum dilihat, tanpa subreddit yang disembunyikan atau yang ketat (kalau disembunyikan).
async function redditUnseen() {
  const rd = await get('rd', {});
  const subs = rd.subs || {};
  const hideStrict = !rd.cfg || rd.cfg.hideStrict !== false;
  return (rd.leads || []).filter((l) => {
    const lv = RedditCore.subLevel(subs[String(l.sub || '').toLowerCase()] || RedditCore.SUB_SEED[String(l.sub || '').toLowerCase()]);
    return !l.seenAt && !l.ignoredAt && !l.repliedAt && lv !== 'sembunyi' && !(hideStrict && lv === 'ketat');
  }).length;
}

async function updateBadge(leads) {
  if (!leads) leads = await get('leads', []);
  const n = leads.filter((l) => !l.seenAt && !l.ignoredAt && l.bot && l.bot.label !== 'bot' && l.bot.label !== 'engagement').length
    + (await redditUnseen()); // lead Reddit ikut dihitung
  chrome.action.setBadgeBackgroundColor({ color: '#ff8fc8' });
  chrome.action.setBadgeText({ text: n ? String(n > 99 ? '99+' : n) : '' });
}

/* ---------- perintah dari dashboard (semua perubahan lead lewat sini supaya tidak bentrok) ---------- */
async function handle(m) {
  if (m.type === 'scanNow') return scan(true);
  if (m.type === 'cloudLogin') {
    try { await cloud.login(m.url, m.key, m.email, m.password); await set({ cloudPull: null, cloudReplyIds: [], cloudReplyPush: 0, rdSynced: {}, fvSync: null }); await clearSynced(); const st = await cloudSync(true); return { ok: true, status: st }; }
    catch (e) { return { ok: false, error: e.message }; }
  }
  if (m.type === 'cloudLogout') { await cloud.logout(); await set({ cloudStatus: null }); return { ok: true }; }
  if (m.type === 'cloudSync') return cloudSync(true);
  if (m.type === 'cloudToken') { // untuk upload WIP dari dashboard
    await cloud.ready;
    if (!cloud.on()) return { ok: false, error: 'Hubungkan dashboard online dulu lewat tombol ONLINE.' };
    try { const token = await cloud.token(); return Object.assign({ ok: true, token }, cloud.info()); } catch (e) { return { ok: false, error: e.message }; }
  }
  if (m.type === 'reviews' || m.type === 'reviewSet') {
    await cloud.ready;
    if (!cloud.on()) return { ok: false, off: true };
    try {
      if (m.type === 'reviews') return { ok: true, carrd: await CarrdBg.status(), rows: await cloud.req('client_reviews?select=*&order=created_at.desc&limit=200') };
      await cloud.req(`client_reviews?id=eq.${encodeURIComponent(m.id)}`, { method: 'PATCH', prefer: 'return=minimal', body: { status: m.status } });
      if (m.status === 'approved') CarrdBg.tick(true);
      return { ok: true };
    } catch (e) { return { ok: false, error: e.message }; }
  }
  if (m.type === 'carrdRetry') { CarrdBg.tick(true); return { ok: true }; }
  if (m.type === 'testNotify') {
    const cfg = await getCfg();
    chrome.notifications.create('rkx-test-' + Date.now(), { type: 'basic', iconUrl: 'icons/icon128.png', title: '🔔 Tes notifikasi Radar', message: 'Kalau ini muncul, notifikasi desktop sudah jalan.', contextMessage: 'Radar Komisi Akira Yui', buttons: [{ title: 'Buka dashboard' }], requireInteraction: cfg.stickyNotify !== false, priority: 2 });
    const phone = cfg.ntfyTopic ? await pushPhone(cfg.ntfyTopic, 'Tes notifikasi Radar', 'Kalau ini muncul di HP, notifikasi HP sudah jalan.', 'https://x.com/home') : null;
    const web = await webPushAll({ title: 'Tes notifikasi Radar', body: 'Kalau ini muncul di HP, notifikasi dashboard online sudah jalan.', url: WEB_DASH, tag: 'test' });
    return { phone, web, subs: (await get('pushSubs', [])).length };
  }
  const leads = await get('leads', []);
  const map = new Map(leads.map((l) => [l.id, l]));
  const now = Date.now();
  if (m.type === 'act') {
    const l = map.get(m.id);
    if (!l) return null;
    l.seenAt = l.seenAt || now;
    if (m.a === 'reply') l.repliedAt = now;
    if (m.a === 'done') l.repliedAt = l.repliedAt ? undefined : now;
    if (m.a === 'ignore') l.ignoredAt = now;
    if (m.a === 'restore') l.ignoredAt = undefined;
    if (m.a !== 'open') l.dirty = true;
  } else if (m.type === 'seenAll') {
    map.forEach((l) => { l.seenAt = l.seenAt || now; });
  } else if (m.type === 'wipe') {
    map.clear();
  } else if (m.type === 'rescore') {
    const cfg = await getCfg();
    map.forEach((l, id) => {
      const a = RadarCore.analyze(l, cfg, now);
      l.lead = a.lead; l.bot = a.bot; l.dirty = true;
      // Lead lama yang ternyata bukan permintaan untuk jasa kamu dibuang dari dashboard (juga di dashboard online).
      if (a.lead.score < cfg.minLeadScore && !l.repliedAt && !l.ignoredAt) l.ignoredAt = now;
    });
  }
  await saveLeads(map);
  if (m.type === 'act') setTimeout(cloudSync, 300);
  return true;
}
chrome.runtime.onMessage.addListener((m, sender, send) => {
  const t = m && typeof m.type === 'string' ? m.type : '';
  // Token login hanya untuk halaman ekstensi sendiri, bukan untuk skrip yang jalan di x.com atau fiverr.com.
  if (t === 'cloudToken' && !(sender.url || '').startsWith(chrome.runtime.getURL(''))) { send(null); return; }
  const run = t.startsWith('fiverr') ? FiverrBg.handle(m, sender) : t.startsWith('reddit') ? RedditBg.handle(m) : handle(m);
  run.then(send, () => send(null));
  return true;
});

/* ---------- dashboard online (Supabase) ---------- */
async function clearSynced() {
  const leads = await get('leads', []);
  leads.forEach((l) => { delete l.syncedAt; });
  await set({ leads });
}

let syncing = null;
function cloudSync(force) {
  if (!syncing) syncing = doSync(force).finally(() => { syncing = null; });
  return syncing;
}
async function doSync() {
  await cloud.ready;
  if (!cloud.on()) {
    // Sesi online habis (misalnya password diganti). Beri tahu sekali, jangan diam-diam berhenti.
    if (await get('cloudWasOn', false)) {
      await set({ cloudWasOn: false, cloudStatus: { at: Date.now(), note: 'Terputus dari dashboard online. Klik ONLINE lalu login lagi.', up: 0, down: 0 } });
      chrome.notifications.create('rkx-cloud-off-' + Date.now(), { type: 'basic', iconUrl: 'icons/icon128.png', title: 'Dashboard online terputus', message: 'Buka dashboard Radar, klik ONLINE, lalu login lagi dengan password terbaru.', requireInteraction: true, priority: 2 });
    }
    return null;
  }
  const st = { at: Date.now(), note: '', up: 0, down: 0 };
  try {
    const uid = cloud.info().uid;
    const now = Date.now();
    let leads = await get('leads', []);
    // Langkah 1 sampai 3 boleh gagal tanpa menghentikan kabar status laptop di langkah 4.
    try {

    // 1. Lead baru atau yang statusnya berubah di laptop
    const push = leads.filter((l) => !l.syncedAt || l.dirty).slice(0, 80);
    if (push.length) {
      await cloud.req('radar_leads?on_conflict=owner,id', {
        method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
        body: push.map((l) => ({
          owner: uid, id: l.id, data: RadarSync.packLead(l), label: l.bot && l.bot.label,
          created_at: iso(l.createdAt), found_at: iso(l.foundAt || now),
          replied_at: iso(l.repliedAt), ignored_at: iso(l.ignoredAt),
          updated_at: iso(now), updated_by: 'laptop'
        }))
      });
      st.up = push.length;
    }

    // 2. Balasan yang dikirim dari laptop (untuk batas aman di HP)
    const log = await get('replyLog', []);
    const lastPush = await get('cloudReplyPush', 0);
    const mine = log.filter((r) => r.at > lastPush && r.from !== 'hp');
    if (mine.length) {
      await cloud.req('radar_replies?on_conflict=owner,id', {
        method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
        body: mine.map((r) => ({ owner: uid, id: `l${r.at}-${r.handle}`, at: iso(r.at), lead_id: r.leadId || null, handle: r.handle, with_link: !!r.withLink, files: r.files || [], text: r.text || '', source: 'laptop' }))
      });
    }

    // 3. Perubahan dari HP atau laptop lain
    const since = (await get('cloudPull', null)) || iso(now - 3 * 86400000);
    const rows = await cloud.req(`radar_leads?select=id,replied_at,ignored_at,updated_at&updated_by=eq.web&updated_at=gt.${encodeURIComponent(since)}&order=updated_at.asc&limit=300`);
    const reps = await cloud.req(`radar_replies?select=id,at,handle,with_link,files,text&source=eq.web&at=gt.${encodeURIComponent(iso(now - 3 * 86400000))}&order=at.desc&limit=200`);
    const seenIds = new Set(await get('cloudReplyIds', []));
    const newReps = reps.filter((r) => !seenIds.has(r.id));

    // Simpan semuanya dalam satu kali tulis, dari data lead terbaru
    leads = await get('leads', []);
    const map = new Map(leads.map((l) => [l.id, l]));
    const pushed = new Map(push.map((l) => [l.id, l]));
    map.forEach((l, id) => {
      const p = pushed.get(id);
      if (p) { l.syncedAt = now; if (l.repliedAt === p.repliedAt && l.ignoredAt === p.ignoredAt) delete l.dirty; }
    });
    const rdRows = [];
    for (const r of rows) {
      if (r.id.startsWith('rd_')) { rdRows.push({ id: r.id.slice(3), repliedAt: RadarSync.ms(r.replied_at), ignoredAt: RadarSync.ms(r.ignored_at) }); st.down++; continue; }
      const l = map.get(r.id);
      if (!l) continue;
      l.repliedAt = RadarSync.ms(r.replied_at);
      l.ignoredAt = RadarSync.ms(r.ignored_at);
      l.seenAt = l.seenAt || now;
      st.down++;
    }
    const upd = { leads: [...map.values()] };
    if (rows.length) upd.cloudPull = rows[rows.length - 1].updated_at;
    if (mine.length) upd.cloudReplyPush = Math.max(...mine.map((r) => r.at));
    if (newReps.length) {
      const cur = await get('replyLog', []);
      newReps.forEach((r) => { cur.push({ at: RadarSync.ms(r.at), handle: r.handle, files: r.files || [], withLink: !!r.with_link, text: r.text || '', from: 'hp' }); seenIds.add(r.id); });
      cur.sort((a, b) => b.at - a.at);
      upd.replyLog = cur.slice(0, 300);
      upd.cloudReplyIds = [...seenIds].slice(-400);
      st.down += newReps.length;
    }
    await set(upd);
    if (rdRows.length) await RedditBg.handle({ type: 'redditCloud', rows: rdRows });

    } catch (e) {
      st.note = e.message || 'gagal';
      if (!cloud.on()) throw e; // sesi habis: langkah 4 juga pasti gagal
    }

    // 3b. HP yang menyalakan notifikasi push. HP baru langsung dapat notifikasi sambutan sebagai tanda sudah jalan.
    const vapid = await pushKeys();
    try {
      const subRows = await cloud.req('radar_push?select=endpoint,sub,device');
      await set({ pushSubs: subRows });
      const greeted = new Set(await get('pushGreeted', []));
      for (const r of subRows.filter((x) => !greeted.has(x.endpoint))) {
        try {
          const code = await RadarPush.send(r.sub, { title: 'Notifikasi radar sudah aktif', body: 'Setiap ada calon klien baru, notifikasinya muncul di sini walau dashboard ditutup.', url: WEB_DASH, tag: 'welcome' }, vapid, WEB_DASH);
          if (code >= 200 && code < 300) { greeted.add(r.endpoint); await set({ pushNote: '' }); }
          else if (code === 404 || code === 410) { greeted.add(r.endpoint); await dropSub(r.endpoint); }
          else await set({ pushNote: `Notifikasi ke HP ditolak (status ${code}).` });
        } catch (e) { /* dicoba lagi di sinkron berikutnya */ }
      }
      await set({ pushGreeted: [...greeted].slice(-50) });
    } catch (e) {
      st.note = st.note || ('Notifikasi HP: ' + e.message);
    }

    // 3c. Radar Reddit dan peta SEO Fiverr ikut ke dashboard online
    let rdCfg = null;
    try { rdCfg = await syncReddit(uid, now, st); } catch (e) { st.note = st.note || ('Reddit: ' + e.message); }
    try { await syncFiverr(uid, now); } catch (e) { st.note = st.note || ('Fiverr: ' + e.message); }

    // 4. Status laptop dan pengaturan yang dipakai halaman web
    const cfg = await getCfg();
    const scanLog = await get('scanLog', []);
    await cloud.req('radar_state?on_conflict=owner', {
      method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
      body: [{
        owner: uid, updated_at: iso(now),
        cfg: { templates: cfg.templates, safety: cfg.safety, attachSamples: cfg.attachSamples, reddit: rdCfg && rdCfg.cfg },
        scan: { carrd: await CarrdBg.status(), reddit: rdCfg && rdCfg.scan, last: scanLog[0] || null, paused: await get('paused', false), seconds: (await scanGapSec(cfg)).gap, version: chrome.runtime.getManifest().version, syncNote: st.note || '', vapid: vapid.pub, pushNote: await get('pushNote', '') }
      }]
    });
    await set({ cloudWasOn: true });

    // 5. Bersih-bersih data lama, paling sering 6 jam sekali
    if (now - (await get('cloudClean', 0)) > 6 * 3600000) {
      await cloud.req(`radar_leads?found_at=lt.${encodeURIComponent(iso(now - 14 * 86400000))}`, { method: 'DELETE', prefer: 'return=minimal' });
      await cloud.req(`radar_replies?at=lt.${encodeURIComponent(iso(now - 30 * 86400000))}`, { method: 'DELETE', prefer: 'return=minimal' });
      await set({ cloudClean: now });
    }
  } catch (e) {
    st.note = e.message || 'gagal';
  }
  await set({ cloudStatus: st });
  return st;
}

// Lead Reddit ke dashboard online. id diberi awalan rd_ supaya tidak tertukar dengan lead X.
// Hanya lead yang baru atau berubah yang dikirim; lead yang sudah dibuang radar ikut dihapus dari online.
async function syncReddit(uid, now, st) {
  const v = await RedditBg.load();
  const sig = (l) => [l.repliedAt || 0, l.ignoredAt || 0, l.comments || 0, (l.a && l.a.score) || 0, l.auto ? 1 : 0].join('|');
  const done = await get('rdSynced', {});
  const push = v.leads.filter((l) => done[l.id] !== sig(l)).slice(0, 60);
  if (push.length) {
    await cloud.req('radar_leads?on_conflict=owner,id', {
      method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
      body: push.map((l) => {
        const d = Object.assign({}, l, { body: String(l.body || '').slice(0, 2000) });
        delete d.seenAt;
        return {
          owner: uid, id: 'rd_' + l.id, data: d, label: 'reddit',
          created_at: iso(l.createdAt), found_at: iso(l.foundAt || now),
          replied_at: iso(l.repliedAt), ignored_at: iso(l.ignoredAt),
          updated_at: iso(now), updated_by: 'laptop'
        };
      })
    });
    push.forEach((l) => { done[l.id] = sig(l); });
    st.up += push.length;
  }
  const live = new Set(v.leads.map((l) => l.id));
  const gone = Object.keys(done).filter((id) => !live.has(id)).slice(0, 40);
  if (gone.length) {
    await cloud.req(`radar_leads?id=in.(${gone.map((id) => encodeURIComponent('rd_' + id)).join(',')})`, { method: 'DELETE', prefer: 'return=minimal' });
    gone.forEach((id) => { delete done[id]; });
  }
  if (push.length || gone.length) await set({ rdSynced: done });
  // Template, link pengganti dan tingkat subreddit dipakai halaman web untuk mengisi komentar dan DM.
  const levels = {};
  Object.entries(v.subs || {}).forEach(([k, info]) => { levels[k] = RedditCore.subLevel(info); });
  const last = (v.log || [])[0] || null;
  return {
    cfg: { comment: v.cfg.comment, dm: v.cfg.dm, altPortfolio: v.cfg.altPortfolio || '', hideStrict: !!v.cfg.hideStrict, me: v.cfg.me, levels },
    scan: { on: !!v.cfg.on, last: last && { at: last.at, name: last.name, note: last.note || '', read: last.read || 0, added: last.added || 0 }, backoff: Date.now() < (v.backoffUntil || 0) }
  };
}

// Peta SEO Fiverr versi ringkas: posisi, riwayat, ramai atau sepi, peluang dan skor SEO tiap kata kunci.
// Dikirim sebagai satu baris (id fv_map) saat ada perubahan, dan paling lambat 12 jam sekali supaya tidak terhapus.
async function syncFiverr(uid, now) {
  const F = FiverrCore;
  const v = await FiverrBg.handle({ type: 'fiverrState' });
  if (!v || !v.keywords) return;
  const rankOf = (s) => (s ? (s.target ? s.rank || null : (s.best && s.best.rank) || null) : null);
  const keywords = v.keywords.map((k) => {
    const list = v.snaps[F.norm(k.q)] || [];
    const s = list[0];
    const o = { q: k.q, svc: k.svc, gig: k.gig || '', on: k.on !== false };
    if (!s) return o;
    const st = s.stats || {};
    let seo = null;
    if (k.gig) {
      try {
        const gig = v.gigs[k.gig] || { title: F.slugTitle(k.gig), tags: [], desc: '' };
        const mySub = gig.sub || (s.best && s.best.slug === k.gig ? s.best.sub : null);
        const a = F.audit(gig, k.q, s.top || [], mySub, st.mainSub);
        if (a) seo = { score: a.score, label: a.label };
      } catch (e) { /* audit gagal: lewati */ }
    }
    return Object.assign(o, {
      at: s.at, pages: s.pages, rank: rankOf(s), other: s.target && !s.rank && s.best ? s.best.rank : null,
      hist: list.slice(0, 14).map((x) => [x.at, rankOf(x)]),
      total: st.total, isHead: !!st.isHead, demand: st.demand, competition: st.competition,
      demandLabel: st.demandLabel, compLabel: st.compLabel, verdict: st.verdict, smallShare: st.smallShare,
      opp: F.opportunity(st), seo
    });
  });
  const gigs = {};
  Object.entries(v.gigs || {}).forEach(([slug, g]) => { gigs[slug] = g.title || F.slugTitle(slug); });
  const data = {
    keywords, gigs, on: !!v.cfg.on, everyMin: v.cfg.everyMin, maxPages: v.cfg.maxPages, me: v.cfg.me,
    blocked: v.blocked ? { at: v.blocked.at || null } : null,
    log: (v.log || []).slice(0, 8)
  };
  const sigStr = JSON.stringify(data);
  let h = 0; for (let i = 0; i < sigStr.length; i++) h = (h * 31 + sigStr.charCodeAt(i)) | 0;
  const prev = await get('fvSync', null);
  if (prev && prev.h === h && now - prev.at < 12 * 3600000) return;
  await cloud.req('radar_leads?on_conflict=owner,id', {
    method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal',
    body: [{ owner: uid, id: 'fv_map', data, label: 'fiverr', found_at: iso(now), updated_at: iso(now), updated_by: 'laptop' }]
  });
  await set({ fvSync: { h, at: now } });
}