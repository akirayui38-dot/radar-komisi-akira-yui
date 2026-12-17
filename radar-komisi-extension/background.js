// Pemindai latar belakang. Jalan selama Chrome terbuka, walau dashboard ditutup.
importScripts('core.js');

const get = async (k, d) => { const o = await chrome.storage.local.get(k); return o[k] === undefined ? d : o[k]; };
const set = (obj) => chrome.storage.local.set(obj);
const getCfg = async () => Object.assign({}, RADAR_DEFAULTS, await get('cfg', {}));
const DASH = () => chrome.runtime.getURL('dashboard.html');

async function setupAlarm() {
  const cfg = await getCfg();
  await chrome.alarms.clear('scan');
  chrome.alarms.create('scan', { delayInMinutes: 0.1, periodInMinutes: Math.max(0.5, cfg.scanSeconds / 60) });
  await chrome.alarms.clear('remind');
  if (cfg.remindMin) chrome.alarms.create('remind', { delayInMinutes: 5, periodInMinutes: 5 });
  updateBadge();
}
chrome.runtime.onInstalled.addListener(() => { setupAlarm(); handle({ type: 'rescore' }); });
chrome.runtime.onStartup.addListener(setupAlarm);
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== 'local') return;
  if (ch.cfg) setupAlarm();
  if (ch.leads) updateBadge(ch.leads.newValue || []);
});
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'scan') scan(false); if (a.name === 'remind') remind(); });

async function openDash() {
  const url = DASH();
  try {
    const tabs = await chrome.tabs.query({ url });
    if (tabs.length) {
      await chrome.tabs.update(tabs[0].id, { active: true });
      await chrome.windows.update(tabs[0].windowId, { focused: true });
      return;
    }
  } catch (e) { /* buka tab baru */ }
  chrome.tabs.create({ url });
}
chrome.action.onClicked.addListener(openDash);
chrome.notifications.onClicked.addListener((id) => { chrome.notifications.clear(id); openDash(); });

/* ---------- memindai ---------- */
let busy = false;
async function scan(force) {
  if (busy) return { skipped: 'sibuk' };
  if (!force && (await get('paused', false))) return { skipped: 'dijeda' };
  const cfg = await getCfg();
  const qs = cfg.queries.filter((q) => q.on && q.q.trim());
  if (!qs.length) return { skipped: 'tidak ada pencarian' };
  busy = true;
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
    if (!loggedIn && !tweets.length) entry.note = 'belum login X';
    else if (r.status === 429) entry.note = 'dibatasi X (429)';
    else if (!r.ok) entry.note = 'status ' + r.status;
    else entry.added = (await ingest(tweets, cfg)).length;
  } catch (e) {
    entry.note = 'gagal terhubung';
  }
  const log = await get('scanLog', []);
  log.unshift(entry);
  await set({ scanLog: log.slice(0, 12), scanning: null });
  busy = false;
  return entry;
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
  if (cfg.ntfyTopic) {
    for (const l of show) {
      await pushPhone(cfg.ntfyTopic, `Perlu dibidding: @${l.user.handle}`, `${l.text.slice(0, 220)}\n\n${l.createdAt ? 'Diposting ' + minsAgo(l.createdAt) : ''}`, l.url);
    }
  }
}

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
  const map = (await chrome.storage.session.get('notifMap')).notifMap || {};
  chrome.notifications.clear(id);
  if (btn === 1 && map[id]) chrome.tabs.create({ url: map[id] });
  else openDash();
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
  const ids = new Set(due.map((l) => l.id));
  const fresh = await get('leads', []);
  fresh.forEach((l) => { if (ids.has(l.id)) l.remindedAt = now; });
  await set({ leads: fresh });
}

function saveLeads(map) {
  const arr = [...map.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 600);
  return set({ leads: arr });
}

async function updateBadge(leads) {
  if (!leads) leads = await get('leads', []);
  const n = leads.filter((l) => !l.seenAt && !l.ignoredAt && l.bot && l.bot.label !== 'bot' && l.bot.label !== 'engagement').length;
  chrome.action.setBadgeBackgroundColor({ color: '#ff8fc8' });
  chrome.action.setBadgeText({ text: n ? String(n > 99 ? '99+' : n) : '' });
}

/* ---------- perintah dari dashboard (semua perubahan lead lewat sini supaya tidak bentrok) ---------- */
async function handle(m) {
  if (m.type === 'scanNow') return scan(true);
  if (m.type === 'testNotify') {
    const cfg = await getCfg();
    chrome.notifications.create('rkx-test-' + Date.now(), { type: 'basic', iconUrl: 'icons/icon128.png', title: '🔔 Tes notifikasi Radar', message: 'Kalau ini muncul, notifikasi desktop sudah jalan.', contextMessage: 'Radar Komisi Akira Yui', buttons: [{ title: 'Buka dashboard' }], requireInteraction: cfg.stickyNotify !== false, priority: 2 });
    const phone = cfg.ntfyTopic ? await pushPhone(cfg.ntfyTopic, 'Tes notifikasi Radar', 'Kalau ini muncul di HP, notifikasi HP sudah jalan.', 'https://x.com/home') : null;
    return { phone };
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
  } else if (m.type === 'seenAll') {
    map.forEach((l) => { l.seenAt = l.seenAt || now; });
  } else if (m.type === 'wipe') {
    map.clear();
  } else if (m.type === 'rescore') {
    const cfg = await getCfg();
    map.forEach((l, id) => {
      const a = RadarCore.analyze(l, cfg, now);
      l.lead = a.lead; l.bot = a.bot;
      if (a.lead.seller.includes('moots') && !l.repliedAt) map.delete(id); // buang lead lama yang ternyata cari moots
    });
  }
  await saveLeads(map);
  return true;
}
chrome.runtime.onMessage.addListener((m, sender, send) => { handle(m).then(send, () => send(null)); return true; });
