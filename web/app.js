// Dashboard online Radar Komisi Akira Yui: membaca lead dari Supabase, bisa dibuka dari HP dan laptop mana pun.
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enc = encodeURIComponent;
  const ms = (s) => (s ? Date.parse(s) : 0);
  const ago = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'baru saja' : m < 60 ? `${m} menit lalu` : m < 1440 ? `${Math.floor(m / 60)} jam lalu` : `${Math.floor(m / 1440)} hari lalu`; };
  const fmt = (n) => (n == null ? '?' : n >= 10000 ? Math.round(n / 1000) + 'rb' : String(n));
  const IMG = '../radar-komisi-extension/img/samples/';

  // Data project bisa dibawa lewat link dari ekstensi (#u=...&k=...). Bagian setelah # tidak dikirim ke server mana pun.
  const hp = new URLSearchParams(location.hash.slice(1));
  if (hp.get('u')) {
    localStorage.setItem('rw_url', hp.get('u'));
    localStorage.setItem('rw_key', hp.get('k') || '');
    history.replaceState(null, '', location.pathname + location.search);
  }

  const cloud = RadarSync.create({
    load: async () => JSON.parse(localStorage.getItem('rw_session') || 'null'),
    save: async (v) => (v ? localStorage.setItem('rw_session', JSON.stringify(v)) : localStorage.removeItem('rw_session'))
  });

  const LABEL = { asli: 'Beneran cari artist', waspada: 'Perlu dicek', engagement: 'Cuma cari engagement', bot: 'Bot atau pancingan' };
  const SKIP = (lb) => lb === 'bot' || lb === 'engagement';
  const FILTERS = [['todo', 'Perlu dibalas'], ['asli', 'Beneran cari'], ['waspada', 'Waspada'], ['engagement', 'Engagement'], ['bot', 'Bot'], ['done', 'Sudah dibalas'], ['ignored', 'Dibuang'], ['all', 'Semua']];
  const match = (r, f) => {
    if (f === 'ignored') return !!r.ignored_at;
    if (r.ignored_at) return false;
    if (f === 'todo') return !r.replied_at && !SKIP(r.label);
    if (f === 'done') return !!r.replied_at;
    if (f === 'all') return true;
    return r.label === f;
  };

  let leads = new Map();
  let replies = []; // { at, handle, withLink, text }
  let state = null;
  let since = null;
  let filter = 'todo';
  let query = '';
  let timer = null;

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 6000);
  }

  /* ---------- login ---------- */
  function showLogin(msg) {
    $('#app').hidden = true; $('#login').hidden = false;
    $('#refresh').hidden = true; $('#menuBtn').hidden = true;
    $('#lUrl').value = localStorage.getItem('rw_url') || RadarSync.PROJECT.url;
    $('#lKey').value = localStorage.getItem('rw_key') || RadarSync.PROJECT.key;
    $('#lErr').textContent = msg || '';
    clearInterval(timer);
  }
  $('#lGo').addEventListener('click', async () => {
    const b = $('#lGo'); b.disabled = true; b.textContent = 'Masuk...'; $('#lErr').textContent = '';
    try {
      localStorage.setItem('rw_url', $('#lUrl').value.trim());
      localStorage.setItem('rw_key', $('#lKey').value.trim());
      await cloud.login($('#lUrl').value, $('#lKey').value, $('#lEmail').value, $('#lPass').value);
      $('#lPass').value = '';
      start();
    } catch (e) {
      $('#lErr').textContent = /invalid login/i.test(e.message) ? 'Email atau password salah.' : 'Gagal masuk: ' + e.message;
    }
    b.disabled = false; b.textContent = 'Masuk';
  });
  $('#menuBtn').addEventListener('click', () => { $('#menu').hidden = !$('#menu').hidden; });
  /* ---------- ganti password ---------- */
  const pwFields = ['#pwOld', '#pwNew', '#pwNew2'];
  function pwErr(m) { $('#pwErr').textContent = m || ''; $('#pwErr').hidden = !m; }
  $('#pwOpen').addEventListener('click', () => {
    $('#menu').hidden = true;
    pwFields.forEach((f) => { $(f).value = ''; $(f).type = 'password'; });
    $('#pwShow').checked = false; pwErr(''); $('#pwSheet').hidden = false; $('#pwOld').focus();
  });
  $('#pwCancel').addEventListener('click', () => { $('#pwSheet').hidden = true; });
  $('#pwShow').addEventListener('change', (e) => pwFields.forEach((f) => { $(f).type = e.target.checked ? 'text' : 'password'; }));
  $('#pwForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if ($('#pwNew').value !== $('#pwNew2').value) { pwErr('Password baru dan ulangannya tidak sama.'); return; }
    $('#pwSave').disabled = true; $('#pwSave').textContent = 'Menyimpan...'; pwErr('');
    try {
      await cloud.changePassword($('#pwOld').value, $('#pwNew').value);
      pwFields.forEach((f) => { $(f).value = ''; });
      $('#pwSheet').hidden = true;
      toast('Password berhasil diganti. Pakai password baru saat login berikutnya, termasuk di ekstensi.');
    } catch (err) { pwErr(err.message); }
    $('#pwSave').disabled = false; $('#pwSave').textContent = 'Simpan password baru';
  });

  $('#logout').addEventListener('click', async () => { $('#menu').hidden = true; await cloud.logout(); leads = new Map(); since = null; showLogin('Kamu sudah keluar.'); });
  $('#refresh').addEventListener('click', () => load(true));

  /* ---------- memuat data ---------- */
  async function load(full) {
    try {
      const cut = new Date(Date.now() - 3 * 86400000).toISOString();
      const path = full || !since
        ? `radar_leads?select=*&found_at=gt.${enc(cut)}&order=found_at.desc&limit=400`
        : `radar_leads?select=*&updated_at=gt.${enc(since)}&order=updated_at.asc&limit=400`;
      const [rows, reps, st] = await Promise.all([
        cloud.req(path),
        cloud.req(`radar_replies?select=at,handle,with_link,text,files&at=gt.${enc(new Date(Date.now() - 8 * 86400000).toISOString())}&order=at.desc&limit=300`),
        cloud.req('radar_state?select=*')
      ]);
      if (full) leads = new Map();
      rows.forEach((r) => { leads.set(r.id, r); if (!since || ms(r.updated_at) > ms(since)) since = r.updated_at; });
      replies = reps.map((r) => ({ at: ms(r.at), handle: (r.handle || '').toLowerCase(), withLink: !!r.with_link, text: r.text || '', files: r.files || [] }));
      state = st[0] || null;
      render();
      paintPush();
      focusLead();
    } catch (e) {
      if (/belum login|invalid|JWT/i.test(e.message)) return showLogin('Sesi habis, silakan masuk lagi.');
      toast('Gagal memuat: ' + e.message);
    }
  }

  function start() {
    $('#login').hidden = true; $('#app').hidden = false;
    $('#refresh').hidden = false; $('#menuBtn').hidden = false;
    load(true);
    clearInterval(timer);
    timer = setInterval(() => { if (!document.hidden) load(false); }, 30000);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && cloud.on()) load(false); });

  /* ---------- batas aman (sama dengan ekstensi) ---------- */
  const SAFE = () => Object.assign({}, RADAR_DEFAULTS.safety, (state && state.cfg && state.cfg.safety) || {});
  const TEMPLATES = () => ((state && state.cfg && state.cfg.templates && state.cfg.templates.length) ? state.cfg.templates : RADAR_DEFAULTS.templates);
  const mins = (x) => Math.max(1, Math.ceil(x / 60000));
  function safetyCheck(l) {
    const s = SAFE(), now = Date.now();
    const last = replies[0];
    const gap = s.minGapMin * 60000;
    if (last && now - last.at < gap) return { ok: false, why: `Tunggu ${mins(gap - (now - last.at))} menit lagi. Balasan beruntun gampang terbaca sebagai bot.` };
    const inHour = replies.filter((r) => now - r.at < 3600000);
    if (inHour.length >= s.maxPerHour) return { ok: false, why: `Sudah ${inHour.length} balasan dalam 1 jam terakhir (batas ${s.maxPerHour}). Bisa lagi dalam ${mins(inHour[inHour.length - 1].at + 3600000 - now)} menit.` };
    const day = replies.filter((r) => now - r.at < 86400000).length;
    if (day >= s.maxPerDay) return { ok: false, why: `Sudah ${day} balasan dalam 24 jam terakhir (batas ${s.maxPerDay}). Lanjutkan besok.` };
    if (l) {
      const h = (l.user && l.user.handle || '').toLowerCase();
      const prev = replies.find((r) => r.handle === h && now - r.at < s.sameUserDays * 86400000);
      if (prev) return { ok: false, why: `Kamu sudah membalas @${l.user.handle} ${ago(prev.at)}.` };
      if (l.createdAt && now - l.createdAt > s.maxTweetAgeHours * 3600000) return { ok: false, why: `Tweet ini sudah ${Math.floor((now - l.createdAt) / 3600000)} jam. Membalas tweet lama dengan promosi mudah ditandai spam.` };
    }
    return { ok: true, day };
  }

  /* ---------- tampilan ---------- */
  function paintStatus() {
    const el = $('#status');
    if (!state) { el.className = 'status warn'; el.innerHTML = '<span class="dot"></span><div>Laptop belum pernah mengirim data. Hubungkan dulu di ekstensi, kotak Dashboard online.</div>'; return; }
    const age = Date.now() - ms(state.updated_at);
    const sc = (state.scan && state.scan.last) || null;
    const paused = state.scan && state.scan.paused;
    const off = age > 6 * 60000;
    const syncErr = state.scan && state.scan.syncNote;
    el.className = 'status' + (off || paused || syncErr ? ' warn' : '');
    el.innerHTML = `<span class="dot"></span><div>${off
      ? `<b>Laptop tidak memberi kabar sejak ${ago(ms(state.updated_at))}.</b> Kemungkinan laptop sleep, Chrome tertutup, atau ekstensi terputus dari dashboard online. Di laptop, buka dashboard Radar lalu cek kotak ONLINE.`
      : syncErr ? `<b>Laptop aktif, tapi lead gagal terkirim:</b> ${esc(syncErr)}`
      : paused ? '<b>Pemindai sedang dijeda</b> di laptop.'
      : `<b>Laptop aktif.</b> ${sc ? `Pindaian terakhir ${esc(sc.name)}, ${ago(sc.at)}${sc.note ? `, ${esc(sc.note)}` : ''}.` : ''}`}</div>`;
  }
  function paintSafe() {
    const s = SAFE(); const chk = safetyCheck(null);
    const day = replies.filter((r) => Date.now() - r.at < 86400000).length;
    $('#safe').innerHTML = `<b>Batas aman:</b> ${day} dari ${s.maxPerDay} balasan hari ini. <span class="${chk.ok ? 'ok' : 'wait'}">${chk.ok ? 'Siap membalas' : esc(chk.why.split('.')[0])}</span>`;
  }
  function paintChips() {
    const all = [...leads.values()];
    $('#chips').innerHTML = FILTERS.map(([k, n]) => `<button class="chip ${filter === k ? 'on' : ''}" data-f="${k}">${n}<span class="n">${all.filter((r) => match(r, k)).length}</span></button>`).join('');
    $('#chips').querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.f; render(); }));
    const todo = all.filter((r) => match(r, 'todo') && !r.data.seen).length;
    document.title = (todo ? `(${todo}) ` : '') + 'Radar Komisi Akira Yui';
  }

  function card(r) {
    const l = r.data, b = l.bot || {}, u = l.user || {};
    const fresh = !r.replied_at && !SKIP(r.label) && l.createdAt && Date.now() - l.createdAt < 30 * 60000;
    const set = RadarCore.samplesFor(l.text);
    const chk = safetyCheck(l);
    const tpls = TEMPLATES();
    const reasons = (b.reasons || []).slice(0, 5).map((x) => `<span>${esc(x)}</span>`).join('') + (b.good || []).slice(0, 3).map((x) => `<span class="g">${esc(x)}</span>`).join('');
    return `<article class="lead ${r.replied_at ? 'done' : ''}" data-id="${esc(r.id)}">
      ${fresh ? `<span class="urgent">SEGERA, baru ${ago(l.createdAt)}</span>` : ''}
      <div class="who">
        <img class="av" src="${esc(u.avatar || '')}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
        <div><div class="nm">${esc(u.name || u.handle)}</div><div class="hd">@${esc(u.handle)}</div></div>
        <span class="badge b-${esc(r.label)}">${esc(LABEL[r.label] || r.label)}</span>
      </div>
      <div class="meta"><span>${l.createdAt ? ago(l.createdAt) : 'waktu tidak diketahui'}</span><span>${fmt(u.followers)} follower</span><span>${fmt(l.replyCount)} balasan</span>${r.replied_at ? `<span>dibalas ${ago(ms(r.replied_at))}</span>` : ''}</div>
      <p class="txt">${esc(l.text)}</p>
      ${reasons ? `<div class="why">${reasons}</div>` : ''}
      ${!SKIP(r.label) && !r.replied_at ? `<div class="samp"><div class="t">Layout ${esc(set.label)} yang ikut ditawarkan</div><div class="th">${pickFiles(set).map((f) => `<img src="${IMG + f}" alt="" loading="lazy">`).join('')}</div></div>` : ''}
      <div class="acts">
        ${r.replied_at ? '' : `<select data-tpl>${tpls.map((t, i) => `<option value="${i}">${esc(t.name || 'Template ' + (i + 1))}</option>`).join('')}</select>
        <button class="btn org ${chk.ok ? '' : 'blocked'}" data-a="reply" title="${esc(chk.ok ? '' : chk.why)}">Balas</button>`}
        <button class="btn" data-a="open">Buka tweet</button>
        <button class="btn" data-a="done">${r.replied_at ? 'Batal dibalas' : 'Tandai dibalas'}</button>
        <button class="btn" data-a="${r.ignored_at ? 'restore' : 'ignore'}">${r.ignored_at ? 'Kembalikan' : 'Buang'}</button>
      </div>
    </article>`;
  }

  function render() {
    paintStatus(); paintSafe(); paintChips();
    const q = query.toLowerCase();
    const rows = [...leads.values()].filter((r) => match(r, filter))
      .filter((r) => !q || [r.data.text, r.data.user && r.data.user.name, r.data.user && r.data.user.handle].join(' ').toLowerCase().includes(q))
      .sort((a, b) => (b.data.createdAt || ms(b.found_at)) - (a.data.createdAt || ms(a.found_at)));
    $('#list').innerHTML = rows.length ? rows.map(card).join('')
      : `<div class="empty"><img src="../radar-komisi-extension/img/chibi.png" alt=""><p>${filter === 'todo' ? 'Belum ada calon klien yang perlu dibalas. Radar terus memindai selama laptop menyala.' : 'Kosong.'}</p></div>`;
    $('#list').querySelectorAll('[data-a]').forEach((btn) => btn.addEventListener('click', () => {
      const art = btn.closest('[data-id]');
      const sel = art.querySelector('[data-tpl]');
      act(art.dataset.id, btn.dataset.a, sel ? +sel.value : 0);
    }));
  }
  $('#search').addEventListener('input', (e) => { query = e.target.value; render(); });

  /* ---------- aksi ---------- */
  async function patch(id, body) {
    const now = new Date().toISOString();
    const r = leads.get(id);
    Object.assign(r, body, { updated_at: now });
    render();
    try {
      await cloud.req(`radar_leads?id=eq.${enc(id)}`, { method: 'PATCH', prefer: 'return=minimal', body: Object.assign({}, body, { updated_at: now, updated_by: 'web' }) });
    } catch (e) { toast('Gagal menyimpan: ' + e.message); }
  }

  async function act(id, a, ti) {
    const r = leads.get(id); if (!r) return;
    const l = r.data;
    if (a === 'open') { window.open(l.url, '_blank'); return; }
    if (a === 'done') return patch(id, { replied_at: r.replied_at ? null : new Date().toISOString() });
    if (a === 'ignore') return patch(id, { ignored_at: new Date().toISOString() });
    if (a === 'restore') return patch(id, { ignored_at: null });
    if (a !== 'reply') return;

    const chk = safetyCheck(l);
    if (!chk.ok) { toast(chk.why); return; }
    const s = SAFE();
    const set = RadarCore.samplesFor(l.text);
    const files = pickFiles(set);
    // Di HP layout ikut sebagai kartu gambar lewat satu link portofolio. Link Fiverr ada di halaman itu,
    // jadi teks balasan cukup menyebut "link in bio" supaya tidak ada dua link sekaligus.
    const sinceLink = replies.findIndex((x) => x.withLink);
    const withLink = files.length ? false : (sinceLink === -1 ? replies.length === 0 || replies.length >= s.linkEvery - 1 : sinceLink >= s.linkEvery - 1);
    const recent = new Set(replies.slice(0, 15).map((x) => x.text));
    const tpl = TEMPLATES()[ti] || TEMPLATES()[0];
    const card = files.length ? `${PAGES}${set.key}-${files[0].replace(/\.jpg$/, '')}.html` : '';
    let text = '';
    for (let i = 0; i < 8; i++) {
      text = RadarCore.fillTemplate(tpl.text, l, { jenis: set.label.toLowerCase(), setLabel: set.label, withLink, lang: 'auto', tplIndex: TEMPLATES().indexOf(tpl) });
      if (!recent.has(text)) break;
    }
    if (card) text += '\n' + card;
    openSheet({ id, l, text, files, withLink, label: set.label, card });
  }

  /* ---------- lembar penawaran: layout ikut sebagai kartu gambar di balasan ---------- */
  // Halaman portofolio dibuat oleh tools/buat-portofolio.ps1, satu per layout, dengan kartu gambar X.
  const PAGES = new URL('../p/', location.href).href.replace(/^http:\/\/localhost:\d+\//, 'https://akirayui38-dot.github.io/radar-komisi-akira-yui/');
  function pickFiles(set) { return RadarCore.chooseSamples(set.files, replies, 1); }
  let pending = null;
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function openSheet(p) {
    pending = p;
    $('#shWho').textContent = '@' + ((p.l.user && p.l.user.handle) || '');
    $('#shImgs').innerHTML = p.files.map((f) => `<img src="${IMG + f}" alt="">`).join('');
    $('#shNote').textContent = p.files.length
      ? `Layout ${p.label} ini ikut tampil sebagai gambar besar di bawah balasanmu, lewat link portofolio di akhir teks. Tidak perlu menyimpan ke galeri.`
      : 'Teks balasan sudah disiapkan.';
    $('#shText').textContent = p.text;
    $('#shSave').hidden = !p.files.length;
    $('#shSave').className = 'btn wide';
    $('#shSave').textContent = 'Simpan gambar juga (tidak wajib)';
    $('#shGo').textContent = 'Balas di X';
    $('#sheet').hidden = false;
    // Siapkan file lebih dulu supaya tombol Simpan langsung jalan saat diketuk
    p.fileObjs = null;
    Promise.all(p.files.map((f) => fetch(IMG + f).then((x) => x.blob()).then((b) => new File([b], 'akira-yui-' + f, { type: 'image/jpeg' }))))
      .then((arr) => { if (pending === p) p.fileObjs = arr; }).catch(() => {});
  }
  $('#shCancel').addEventListener('click', () => { $('#sheet').hidden = true; pending = null; });
  $('#shSave').addEventListener('click', async () => {
    const p = pending; if (!p) return;
    try {
      if (isIOS && p.fileObjs && navigator.canShare && navigator.canShare({ files: p.fileObjs })) {
        await navigator.share({ files: p.fileObjs }); // iPhone: pilih "Save Image"
      } else {
        p.files.forEach((f, i) => setTimeout(() => {
          const a = document.createElement('a'); a.href = IMG + f; a.download = 'akira-yui-' + f;
          document.body.appendChild(a); a.click(); a.remove();
        }, i * 400));
      }
      $('#shSave').className = 'btn done wide';
      $('#shSave').textContent = '✓ Gambar disimpan';
    } catch (e) { /* dibatalkan */ }
  });
  $('#shGo').addEventListener('click', async () => {
    const p = pending; if (!p) return;
    // Buka X dulu (harus langsung dari ketukan, kalau tidak browser HP memblokirnya)
    window.open(`https://x.com/intent/post?in_reply_to=${enc(p.l.id)}&text=${enc(p.text)}`, '_blank');
    try { navigator.clipboard.writeText(p.text); } catch (e) { /* tidak apa */ }
    $('#sheet').hidden = true; pending = null;
    const now = new Date();
    const handle = ((p.l.user && p.l.user.handle) || '').toLowerCase();
    replies.unshift({ at: now.getTime(), handle, withLink: p.withLink, text: p.text, files: p.files });
    toast(`Jendela balasan dibuka${p.withLink ? '' : ', tanpa link'}. ${p.files.length ? 'Kartu gambar portofolio muncul di bawah teks setelah X memuat link-nya. ' : ''}Ubah sedikit kalimatnya, lalu tekan Post.`);
    const info = cloud.info();
    try {
      await cloud.req('radar_replies', { method: 'POST', prefer: 'return=minimal', body: [{ owner: info.uid, id: `w${now.getTime()}-${handle}`, at: now.toISOString(), lead_id: p.l.id, handle, with_link: p.withLink, files: p.files, text: p.text, source: 'web' }] });
    } catch (e) { toast('Balasan belum tercatat: ' + e.message); }
    await patch(p.id, { replied_at: now.toISOString() });
  });

  /* ---------- notifikasi push di HP ---------- */
  const unb64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); };
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const swReady = ('serviceWorker' in navigator) ? navigator.serviceWorker.register('sw.js?v=3.11.0').then(() => navigator.serviceWorker.ready).catch(() => null) : Promise.resolve(null);
  let pushOn = false;

  async function pushState() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return isIOS && !standalone ? 'ios-install' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    const reg = await swReady;
    const sub = reg && await reg.pushManager.getSubscription();
    const vapid = state && state.scan && state.scan.vapid;
    if (sub && vapid && localStorage.getItem('rw_push_key') === vapid) return 'on';
    return vapid ? 'off' : 'no-key';
  }
  async function paintPush() {
    const st = await pushState();
    pushOn = st === 'on';
    $('#pushMenu').textContent = pushOn ? 'Matikan notifikasi di perangkat ini' : 'Nyalakan notifikasi di perangkat ini';
    const bar = $('#pushBar');
    const note = state && state.scan && state.scan.pushNote;
    if (st === 'on' && !note) { bar.hidden = true; return; }
    if (localStorage.getItem('rw_push_hide') === '1' && st !== 'on') { bar.hidden = true; return; }
    const msg = {
      on: `<b>Notifikasi HP bermasalah:</b> ${esc(note)}`,
      off: '<b>Nyalakan notifikasi</b> supaya HP berbunyi setiap ada yang perlu dibidding, walau dashboard ditutup.',
      'no-key': '<b>Notifikasi HP belum siap.</b> Di laptop, reload ekstensi Radar ke versi 3.11.0, tunggu 1 menit, lalu muat ulang halaman ini.',
      'ios-install': '<b>Di iPhone, notifikasi hanya jalan dari ikon di layar utama.</b> Ketuk tombol Bagikan di Safari, pilih Add to Home Screen, lalu buka dashboard dari ikon itu.',
      denied: '<b>Notifikasi diblokir di browser ini.</b> Buka pengaturan situs di browser, izinkan Notifikasi untuk halaman ini, lalu muat ulang.',
      unsupported: '<b>Browser ini tidak mendukung notifikasi push.</b> Di Android pakai Chrome. Di iPhone pakai Safari lalu Add to Home Screen.'
    }[st];
    const btn = st === 'off' ? '<button class="btn org" id="pushGo">Nyalakan</button>' : st === 'on' ? '<button class="btn" id="pushGo">Nyalakan ulang</button>' : '';
    bar.innerHTML = `<span class="bell">🔔</span><div>${msg}</div>${btn}<button class="x" id="pushHide" title="Tutup">✕</button>`;
    bar.hidden = false;
    const go = $('#pushGo'); if (go) go.addEventListener('click', () => enablePush(st === 'on'));
    $('#pushHide').addEventListener('click', () => { localStorage.setItem('rw_push_hide', '1'); bar.hidden = true; });
  }

  async function enablePush(again) {
    const st = await pushState();
    if (st !== 'off' && !(again && st === 'on')) {
      localStorage.removeItem('rw_push_hide');
      await paintPush();
      $('#pushBar').scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast($('#pushBar').innerText.replace('🔔', '').replace('✕', '').trim());
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { toast('Notifikasi tidak diizinkan, jadi belum bisa dinyalakan.'); return paintPush(); }
      const reg = await swReady;
      if (!reg) throw new Error('service worker tidak jalan');
      const vapid = state.scan.vapid;
      const old = await reg.pushManager.getSubscription();
      if (old) { await dropPush(old.endpoint); await old.unsubscribe(); }
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(vapid) });
      const j = sub.toJSON();
      const device = (isIOS ? 'iPhone' : /android/i.test(navigator.userAgent) ? 'Android' : 'Komputer') + (standalone ? ' (ikon layar utama)' : '');
      await cloud.req('radar_push?on_conflict=owner,endpoint', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: [{ owner: cloud.info().uid, endpoint: j.endpoint, sub: { endpoint: j.endpoint, keys: j.keys }, device }] });
      localStorage.setItem('rw_push_key', vapid);
      localStorage.removeItem('rw_push_hide');
      toast('Notifikasi dinyalakan. Dalam 1 sampai 2 menit, laptop mengirim notifikasi sambutan ke perangkat ini sebagai tanda sudah jalan.');
    } catch (e) {
      toast('Gagal menyalakan notifikasi: ' + e.message);
    }
    paintPush();
  }
  async function dropPush(endpoint) {
    try { await cloud.req(`radar_push?endpoint=eq.${enc(endpoint)}`, { method: 'DELETE', prefer: 'return=minimal' }); } catch (e) { /* tidak apa-apa */ }
  }
  async function disablePush() {
    const reg = await swReady;
    const sub = reg && await reg.pushManager.getSubscription();
    if (sub) { await dropPush(sub.endpoint); await sub.unsubscribe(); }
    localStorage.removeItem('rw_push_key');
    toast('Notifikasi di perangkat ini dimatikan.');
    paintPush();
  }
  $('#pushMenu').addEventListener('click', () => { $('#menu').hidden = true; pushOn ? disablePush() : enablePush(); });

  // Notifikasi diketuk: buka kartu lead yang dimaksud.
  let focusId = hp.get('lead');
  if (focusId) history.replaceState(null, '', location.pathname + location.search);
  function focusLead() {
    if (!focusId || !leads.has(focusId)) return;
    let el = document.querySelector(`[data-id="${CSS.escape(focusId)}"]`);
    if (!el) { filter = 'all'; query = ''; $('#search').value = ''; render(); el = document.querySelector(`[data-id="${CSS.escape(focusId)}"]`); }
    focusId = null;
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 4000);
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
    if (!e.data || e.data.type !== 'open') return;
    try { focusId = new URLSearchParams(new URL(e.data.url).hash.slice(1)).get('lead'); } catch (err) { focusId = null; }
    if (cloud.on()) load(false);
  });

  /* ---------- mulai ---------- */
  cloud.ready.then(() => (cloud.on() ? start() : showLogin()));
  setInterval(() => { if (cloud.on() && !$('#app').hidden) { paintStatus(); paintSafe(); } }, 30000);
})();
