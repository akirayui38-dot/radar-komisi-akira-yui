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

  let leads = new Map();   // lead X
  let rdLeads = new Map(); // lead Reddit (id rd_...)
  let fvMap = null;        // peta SEO Fiverr (baris fv_map)
  let tab = localStorage.getItem('rw_tab') || 'x';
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
    $('#app').hidden = true; $('#homePage').hidden = true; $('#revPage').hidden = true; $('#views').hidden = true; $('#login').hidden = false;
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

  $('#logout').addEventListener('click', async () => { $('#menu').hidden = true; await cloud.logout(); leads = new Map(); rdLeads = new Map(); fvMap = null; since = null; showLogin('Kamu sudah keluar.'); });
  $('#refresh').addEventListener('click', () => load(true));

  /* ---------- memuat data ---------- */
  async function load(full) {
    try {
      const cut = new Date(Date.now() - 3 * 86400000).toISOString();
      const path = full || !since
        ? `radar_leads?select=*&found_at=gt.${enc(cut)}&order=found_at.desc&limit=400`
        : `radar_leads?select=*&updated_at=gt.${enc(since)}&order=updated_at.asc&limit=400`;
      const [rows, reps, st, fv] = await Promise.all([
        cloud.req(path),
        cloud.req(`radar_replies?select=at,handle,with_link,text,files&at=gt.${enc(new Date(Date.now() - 8 * 86400000).toISOString())}&order=at.desc&limit=300`),
        cloud.req('radar_state?select=*'),
        full || !since ? cloud.req('radar_leads?select=*&id=eq.fv_map') : Promise.resolve([])
      ]);
      const wasFull = full || !since;
      if (wasFull) { leads = new Map(); rdLeads = new Map(); }
      rows.concat(fv).forEach((r) => {
        if (r.id === 'fv_map') fvMap = r;
        else if (r.id.startsWith('rd_')) rdLeads.set(r.id, r);
        else leads.set(r.id, r);
        if (!since || ms(r.updated_at) > ms(since)) since = r.updated_at;
      });
      replies = reps.map((r) => ({ at: ms(r.at), handle: (r.handle || '').toLowerCase(), withLink: !!r.with_link, text: r.text || '', files: r.files || [] }));
      state = st[0] || null;
      render();
      paintPush();
      loadReviews();
      focusLead();
    } catch (e) {
      if (/belum login|invalid|JWT/i.test(e.message)) return showLogin('Sesi habis, silakan masuk lagi.');
      toast('Gagal memuat: ' + e.message);
    }
  }

  // Tiga halaman terpisah: portofolio (halaman awal), radar (#radar), dan review klien (#review).
  function paintView() {
    const v = location.hash === '#review' ? 'review' : location.hash === '#radar' ? 'radar' : 'home';
    $('#homePage').hidden = v !== 'home'; $('#app').hidden = v !== 'radar'; $('#revPage').hidden = v !== 'review';
    document.querySelectorAll('#views [data-view]').forEach((a) => a.classList.toggle('on', a.dataset.view === v));
  }
  function goRadar() { if (location.hash !== '#radar') { history.replaceState(null, '', '#radar'); paintView(); } }
  window.addEventListener('hashchange', () => { if (cloud.on() && $('#login').hidden) { paintView(); window.scrollTo({ top: 0 }); } });

  function start() {
    $('#login').hidden = true; $('#views').hidden = false; paintView();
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
  }

  /* ---------- tab: X, Reddit, Fiverr SEO ---------- */
  function paintTabs() {
    const xTodo = [...leads.values()].filter((r) => match(r, 'todo')).length;
    const rTodo = rdShown().filter(RD_VIEWS.todo.f).length;
    const fvP1 = fvMap ? fvMap.data.keywords.filter((k) => k.rank && k.rank <= 48).length : 0;
    const T = [['x', '𝕏 Twitter', xTodo, 'perlu dibalas'], ['rd', 'Reddit', rTodo, 'perlu dibalas'], ['fv', 'Fiverr SEO', fvMap ? fvP1 : '–', 'di halaman 1']];
    $('#tabs').innerHTML = T.map(([k, n, c, t]) => `<button class="tab ${tab === k ? 'on' : ''}" data-tab="${k}"><b>${n}</b><span><i>${c}</i> ${t}</span></button>`).join('');
    $('#tabs').querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; localStorage.setItem('rw_tab', tab); render(); window.scrollTo({ top: 0 }); }));
    $('#paneX').hidden = tab !== 'x'; $('#paneRd').hidden = tab !== 'rd'; $('#paneFv').hidden = tab !== 'fv';
    const todo = xTodo + rTodo;
    $('#radBadge').hidden = !todo; $('#radBadge').textContent = todo;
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
    paintStatus(); paintTabs();
    if (tab === 'rd') return renderReddit();
    if (tab === 'fv') return renderFiverr();
    paintSafe(); paintChips();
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

  /* ---------- Reddit ---------- */
  const R = RedditCore;
  const RD_VIEWS = {
    todo: { name: 'Perlu dibalas', f: (r) => !r.replied_at && !r.ignored_at },
    done: { name: 'Sudah dibalas', f: (r) => !!r.replied_at && !r.ignored_at },
    ignored: { name: 'Diabaikan', f: (r) => !!r.ignored_at },
    all: { name: 'Semua', f: () => true }
  };
  let rdView = 'todo', rdWant = 'all', rdQuery = '';
  const rdOpen = new Set();
  const RCFG = () => Object.assign({ comment: R.DEFAULTS.comment, dm: R.DEFAULTS.dm, altPortfolio: '', hideStrict: false, levels: {} }, (state && state.cfg && state.cfg.reddit) || {});
  const rdLevel = (sub) => RCFG().levels[String(sub || '').toLowerCase()] || R.subLevel(R.SUB_SEED[String(sub || '').toLowerCase()]);
  const rdHidden = (r) => { const lv = rdLevel(r.data.sub); return lv === 'sembunyi' || (RCFG().hideStrict && lv === 'ketat'); };
  const rdShown = () => [...rdLeads.values()].filter((r) => !rdHidden(r));
  const rdLink = (l) => (rdLevel(l.sub) === 'ketat' && RCFG().altPortfolio ? RCFG().altPortfolio : '');
  const CONTACT = { komentar: 'Minta komentar di postingan', dm: 'Minta DM atau chat', discord: 'Menyebut Discord' };

  function paintRdStatus() {
    const sc = state && state.scan && state.scan.reddit;
    let t;
    if (!sc) t = 'Radar Reddit belum mengirim kabar. Reload ekstensi di laptop ke versi 3.15.0.';
    else if (!sc.on) t = '<b>Radar Reddit dijeda</b> di laptop.';
    else if (sc.backoff) t = '<b>Istirahat sebentar</b>, dibatasi Reddit.';
    else if (sc.last && sc.last.note) t = `<b>Pindai terakhir gagal</b> (${esc(sc.last.name)}, ${ago(sc.last.at)}): ${esc(sc.last.note)}`;
    else t = sc.last ? `<b>Radar Reddit aktif.</b> Terakhir membaca ${esc(sc.last.name)}, ${ago(sc.last.at)}.` : '<b>Radar Reddit aktif</b>, menunggu pindai pertama.';
    $('#rdStatus').innerHTML = t;
  }
  function rdCard(r) {
    const l = r.data, a = l.a || { want: [], flags: [], good: [] };
    const cls = a.score >= 75 ? 's-hi' : a.score >= 60 ? 's-mid' : 's-lo';
    const urgent = !r.replied_at && !r.ignored_at && l.createdAt && Date.now() - l.createdAt < 60 * 60000;
    const lv = rdLevel(l.sub);
    const facts = [
      ...(a.want || []).map((w) => `<span class="want">${esc(R.labelOf(w))}</span>`),
      a.budget ? `<span class="money">Budget ${esc(a.budget)}</span>` : '',
      a.contact ? `<span>${CONTACT[a.contact] || esc(a.contact)}</span>` : '',
      l.flair ? `<span>Flair: ${esc(l.flair)}</span>` : '',
      `<span>${l.comments || 0} komentar</span>`,
      l.nsfw ? '<span>NSFW</span>' : '',
      r.replied_at ? `<span>${l.auto ? 'Kamu sudah komentar' : 'Ditandai dibalas'} ${ago(ms(r.replied_at))}</span>` : ''
    ].join('');
    const why = [...(a.flags || []).map((x) => `<span>${esc(x)}</span>`), ...(a.good || []).map((x) => `<span class="g">${esc(x)}</span>`)].join('');
    const body = String(l.body || '').trim();
    const long = body.length > 320;
    return `<article class="lead rd ${r.replied_at || r.ignored_at ? 'done' : ''}" data-id="${esc(r.id)}">
      ${urgent ? `<span class="urgent">SEGAR, baru ${ago(l.createdAt)}</span>` : ''}
      <div class="who">
        <div class="rd-ico">r/</div>
        <div><a class="nm" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title)}</a>
          <div class="hd">r/${esc(l.sub)} <span class="lv lv-${lv}">${R.LEVEL_NAME[lv] || lv}</span> · u/${esc(l.author)} · ${l.createdAt ? ago(l.createdAt) : ''}</div></div>
        <span class="score ${cls}" title="Skor kecocokan">${a.score || 0}</span>
      </div>
      <div class="meta">${facts}</div>
      ${body ? `<p class="txt ${long && !rdOpen.has(r.id) ? 'clip' : ''}">${esc(body)}</p>${long ? `<button class="more" data-a="more">${rdOpen.has(r.id) ? 'Ringkas' : 'Baca semua'}</button>` : ''}` : ''}
      ${l.image ? `<img class="thumb" src="${esc(l.image)}" alt="Gambar di postingan" loading="lazy" referrerpolicy="no-referrer">` : ''}
      ${why ? `<div class="why">${why}</div>` : ''}
      <div class="portlink"><span>🔗 Link portofolio</span><a href="${esc(rdLink(l) || R.portfolioUrl(a.want))}" target="_blank" rel="noopener">${esc((rdLink(l) || R.portfolioUrl(a.want)).replace(/^https?:\/\//, ''))}</a></div>
      ${lv === 'ketat' ? `<div class="subnote">r/${esc(l.sub)} ketat${RCFG().altPortfolio ? ', komentar memakai link portofolio pengganti.' : '. Baca aturannya dulu sebelum menaruh link.'}</div>` : ''}
      <div class="acts">
        <button class="btn org" data-a="comment">Salin komentar, buka post</button>
        <button class="btn pink" data-a="dm">Kirim DM</button>
        <button class="btn" data-a="port">Salin link portofolio</button>
        <button class="btn" data-a="done">${r.replied_at ? 'Batal dibalas' : 'Tandai dibalas'}</button>
        <button class="btn" data-a="${r.ignored_at ? 'restore' : 'ignore'}">${r.ignored_at ? 'Kembalikan' : 'Abaikan'}</button>
      </div>
    </article>`;
  }
  function renderReddit() {
    paintRdStatus();
    const base = rdShown().filter(RD_VIEWS[rdView].f);
    const chip = (k, n, c, cur, attr) => `<button class="chip ${cur === k ? 'on' : ''}" ${attr}="${k}">${n}<span class="n">${c}</span></button>`;
    $('#rdWant').innerHTML = chip('all', 'Semua jasa', base.length, rdWant, 'data-w') + R.WANT.map((w) => chip(w.key, w.label, base.filter((r) => (r.data.a && r.data.a.want || []).includes(w.key)).length, rdWant, 'data-w')).join('');
    const inWant = (r) => rdWant === 'all' || ((r.data.a && r.data.a.want) || []).includes(rdWant);
    $('#rdChips').innerHTML = Object.entries(RD_VIEWS).map(([k, x]) => chip(k, x.name, rdShown().filter(x.f).filter(inWant).length, rdView, 'data-v')).join('');
    $('#rdWant').querySelectorAll('[data-w]').forEach((b) => b.addEventListener('click', () => { rdWant = b.dataset.w; render(); }));
    $('#rdChips').querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => { rdView = b.dataset.v; render(); }));
    const q = rdQuery.toLowerCase();
    const list = base.filter(inWant)
      .filter((r) => !q || `${r.data.title} ${r.data.body} ${r.data.sub} ${r.data.author}`.toLowerCase().includes(q))
      .sort((a, b) => (b.data.createdAt || ms(b.found_at)) - (a.data.createdAt || ms(a.found_at)));
    $('#rdList').innerHTML = list.length ? list.map(rdCard).join('')
      : `<div class="empty"><img src="../radar-komisi-extension/img/chibi.png" alt=""><p>${rdLeads.size ? 'Tidak ada lead Reddit di pilihan ini.' : 'Belum ada lead Reddit di dashboard online. Pastikan ekstensi di laptop sudah versi 3.15.0 dan login reddit.com di Chrome.'}</p></div>`;
    $('#rdList').querySelectorAll('[data-a]').forEach((btn) => btn.addEventListener('click', (e) => { e.preventDefault(); rdAct(btn.closest('[data-id]').dataset.id, btn.dataset.a); }));
  }
  $('#rdSearch').addEventListener('input', (e) => { rdQuery = e.target.value; render(); });
  // Halaman awal: portofolio Carrd per jasa dan video showcase, masing-masing bisa dibuka atau disalin link-nya.
  const PORT_IMG = '../carrd/site/';
  const PORT_PARTS = [['vtuber', 'VTuber', 'order/1-vtuber-01-order.jpg'], ['pngtuber', 'PNGTuber', 'img/pngtuber-01-utuh.jpg'], ['pfp', 'PFP dan furry', 'order/3-pfp-01-order.jpg'], ['chibi', 'Chibi dan emote', 'order/5-chibi-02-order.jpg'], ['anime', 'Anime character', 'order/7-illustration-01-order.jpg'], ['stream', 'Stream overlay', 'order/8-overlay-01-order.jpg']];
  const PORT_VIDEOS = [['c3PEdOCODh8', 'Showcase 1'], ['UmCQoxbdYKU', 'Showcase 2'], ['CPm8N9cPH30', 'Showcase 3']];
  const portCard = (url, name, img) => `<article class="gcard"><a href="${esc(url)}" target="_blank" rel="noopener"><img src="${esc(img)}" alt="${esc(name)}" loading="lazy"></a><div><b>${esc(name)}</b><button class="btn" data-url="${esc(url)}">Salin link</button></div></article>`;
  $('#rdPortList').innerHTML = PORT_PARTS.map(([h, name, img]) => portCard(R.PORTFOLIO + '#' + h, name, PORT_IMG + img)).join('');
  $('#portVideos').innerHTML = PORT_VIDEOS.map(([id, name]) => portCard('https://youtu.be/' + id, name, `https://i.ytimg.com/vi/${id}/mqdefault.jpg`)).join('');
  $('#rdPortOpen').href = R.PORTFOLIO; $('#portAll').dataset.url = R.PORTFOLIO; $('#portPrices').href = R.PORTFOLIO + '#prices';
  $('#homePage').addEventListener('click', (e) => {
    const b = e.target.closest('[data-url]'); if (!b) return;
    copy(b.dataset.url).then(() => toast('Link disalin.'), () => toast('Gagal menyalin.'));
  });
  function copy(text) { try { return navigator.clipboard.writeText(text); } catch (e) { return Promise.reject(e); } }
  // Review klien dari form review/ (tabel client_reviews). Pemilik menyetujui, menyembunyikan, atau menyalin teks siap tempel untuk Carrd.
  let reviews = [], revFilter = 'pending';
  const REV_F = [['pending', 'Baru'], ['approved', 'Disetujui'], ['hidden', 'Disembunyikan'], ['all', 'Semua']];
  const stars = (n) => '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n));
  const carrdText = (r) => '**[' + (r.rating === 5 ? '★★★★★' : stars(r.rating) + ' ' + r.rating) + ']{#FFB400}**\n[“' + r.comment + '”]{#4B5B70}\n**[' + r.name + ']{#1E3A5F}**' + ' [· ' + (r.country || r.order_type) + ']{#8A99AD} **[✔ ' + (r.order_ref && r.order_ref !== 'Other' ? r.order_ref : 'Client') + ' order]{#1DBF73}**';
  async function loadReviews() {
    try { reviews = await cloud.req('client_reviews?select=*&order=created_at.desc&limit=200'); }
    catch (e) { $('#revList').innerHTML = `<p class="muted sm">${esc(/Tabel belum dibuat/.test(e.message) ? e.message : 'Gagal memuat review: ' + e.message)}</p>`; return; }
    paintReviews();
  }
  function paintReviews() {
    const n = reviews.filter((r) => r.status === 'pending').length;
    $('#revBadge').hidden = !n; $('#revBadge').textContent = n + ' baru';
    $('#revSum').innerHTML = reviews.length ? `<b>${(reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)}</b> <span class="rev-stars">★</span> dari ${reviews.length} review lewat form` : '';
    $('#revFilter').innerHTML = REV_F.map(([k, t]) => `<button class="chip${k === revFilter ? ' on' : ''}" data-rf="${k}">${t} (${k === 'all' ? reviews.length : reviews.filter((r) => r.status === k).length})</button>`).join('');
    const list = reviews.filter((r) => revFilter === 'all' || r.status === revFilter);
    $('#revList').innerHTML = list.length ? list.map((r) => `<div class="rev" data-rid="${r.id}">
      <div class="rev-top"><span class="rev-stars">${stars(r.rating)}</span> <b>${esc(r.name)}</b>${r.country ? ' · ' + esc(r.country) : ''} <small class="muted">${esc(r.order_type)}${r.order_ref ? ' via ' + esc(r.order_ref) : ''} · ${ago(ms(r.created_at))}</small></div>
      <p>${esc(r.comment)}</p>
      <div class="rev-act">${r.status !== 'approved' ? '<button class="btn pri" data-ra="approved">Setujui</button>' : ''}${r.status !== 'hidden' ? '<button class="btn" data-ra="hidden">Sembunyikan</button>' : ''}<button class="btn" data-ra="copy">Salin untuk Carrd</button></div>
    </div>`).join('') : '<p class="muted sm">Belum ada review di sini.</p>';
  }
  $('#revBox').addEventListener('click', async (e) => {
    const f = e.target.closest('[data-rf]'); if (f) { revFilter = f.dataset.rf; paintReviews(); return; }
    const b = e.target.closest('[data-ra]'); if (!b) return;
    const r = reviews.find((x) => String(x.id) === b.closest('[data-rid]').dataset.rid); if (!r) return;
    if (b.dataset.ra === 'copy') { copy(carrdText(r)).then(() => toast('Teks review disalin. Tempel di kartu review baru di Carrd.'), () => toast('Gagal menyalin.')); return; }
    try {
      await cloud.req(`client_reviews?id=eq.${r.id}`, { method: 'PATCH', prefer: 'return=minimal', body: { status: b.dataset.ra } });
      r.status = b.dataset.ra; paintReviews();
      toast(b.dataset.ra === 'approved' ? 'Review disetujui. Salin lalu tempel di Carrd supaya tampil.' : 'Review disembunyikan.');
    } catch (err) { toast('Gagal menyimpan: ' + err.message); }
  });
  function rdAct(id, a) {
    const r = rdLeads.get(id); if (!r) return;
    const l = r.data, want = (l.a && l.a.want) || [];
    const c = RCFG();
    if (a === 'more') { rdOpen.has(id) ? rdOpen.delete(id) : rdOpen.add(id); render(); return; }
    if (a === 'comment') {
      const text = R.fill(c.comment, l, want, rdLink(l));
      copy(text).then(() => toast('Komentar disalin. Tempel di kolom komentar postingan, ubah sedikit, lalu kirim. Setelah itu ketuk Tandai dibalas.'), () => toast('Gagal menyalin. Buka postingannya lalu tulis komentar sendiri.'));
      window.open(l.url, '_blank');
      return;
    }
    if (a === 'dm') {
      const msg = R.fill(c.dm, l, want, rdLink(l));
      const subject = `About your ${want.map(R.labelOf).join(' / ') || 'art'} post`;
      window.open(`https://www.reddit.com/message/compose/?to=${enc(l.author)}&subject=${enc(subject)}&message=${enc(msg)}`, '_blank');
      toast('Halaman pesan Reddit dibuka dan sudah terisi. Kamu yang menekan Send.');
      return;
    }
    if (a === 'port') { copy(rdLink(l) || R.portfolioUrl(want)).then(() => toast('Link portofolio disalin.'), () => toast('Gagal menyalin.')); return; }
    if (a === 'done') return patch(rdLeads, id, { replied_at: r.replied_at ? null : new Date().toISOString() });
    if (a === 'ignore') return patch(rdLeads, id, { ignored_at: new Date().toISOString() });
    if (a === 'restore') return patch(rdLeads, id, { ignored_at: null });
  }

  /* ---------- Fiverr SEO ---------- */
  const F = FiverrCore;
  let fvSvc = 'all';
  let fvOpen = null;
  function fvSpark(hist, maxPages) {
    const pts = (hist || []).slice(0, 14).reverse();
    if (pts.length < 2) return '<span class="muted sm">riwayat muncul setelah 2 kali cek</span>';
    const W = 150, H = 36, P = 5;
    const maxR = Math.max(48, ...pts.map((p) => p[1] || 0), (maxPages || 3) * 48);
    const x = (i) => P + (i * (W - 2 * P)) / (pts.length - 1);
    const y = (r) => P + ((r - 1) / (maxR - 1)) * (H - 2 * P);
    let d = '', pen = false;
    pts.forEach((p, i) => { if (p[1]) { d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p[1]).toFixed(1); pen = true; } else pen = false; });
    const dots = pts.map((p, i) => p[1] ? `<circle cx="${x(i)}" cy="${y(p[1])}" r="3.5" class="sp-dot"/>` : `<circle cx="${x(i)}" cy="${H - P}" r="2.5" class="sp-miss"/>`).join('');
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Riwayat posisi"><line x1="${P}" x2="${W - P}" y1="${y(48)}" y2="${y(48)}" class="sp-p1"/><path d="${d}" class="sp-line"/>${dots}</svg>`;
  }
  function fvCard(k) {
    const d = fvMap.data;
    const o = fvOpen === k.q;
    if (!k.at) return `<div class="kw off"><div class="kw-top"><b>${esc(k.q)}</b><span class="rk none">–</span></div><div class="muted sm">Belum dicek oleh laptop.</div></div>`;
    const lab = F.rankLabel(k.rank ? { rank: k.rank } : null, k.pages);
    const prev = k.hist && k.hist[1] && k.hist[1][1];
    let move = '';
    if (k.rank && prev && k.rank !== prev) move = k.rank < prev ? `<span class="up">▲ ${prev - k.rank}</span>` : `<span class="down">▼ ${k.rank - prev}</span>`;
    else if (k.rank && k.hist && k.hist[1] && !prev) move = '<span class="up">baru muncul</span>';
    const seo = k.seo ? `<span class="tag s${k.seo.score >= 80 ? 'ok' : k.seo.score >= 50 ? 'mid' : 'bad'}">SEO ${k.seo.score}</span>` : '';
    return `<div class="kw ${k.on ? '' : 'off'} ${o ? 'open' : ''}" data-q="${esc(k.q)}">
      <div class="kw-top"><b>${esc(k.q)}</b><span class="rk ${lab.tone}">${k.rank ? '#' + k.rank : '–'}</span>${move}</div>
      <div class="muted sm">${esc(lab.text)}${k.other ? ` · gig lain kamu di #${k.other}` : ''} · dicek ${ago(k.at)}${k.on ? '' : ' · dijeda'}</div>
      <div class="kw-row">${fvSpark(k.hist, d.maxPages)}
        <div class="kw-tags"><span class="tag d-${esc(k.demandLabel)}">${esc(k.demandLabel || '?')}</span><span class="tag c-${esc(k.compLabel)}">Persaingan ${esc((k.compLabel || '?').toLowerCase())}</span><span class="tag opp">Peluang ${k.opp}</span>${seo}</div></div>
      ${o ? `<div class="kw-more">
        <p>${esc(k.verdict || '')}</p>
        <div class="meta"><span>${(k.total || 0).toLocaleString('id-ID')} gig${k.isHead ? ' · kata populer' : ''}</span><span>Ramai ${k.demand}/100</span><span>Persaingan ${k.competition}/100</span><span>${Math.round((k.smallShare || 0) * 100)}% gig kecil di halaman 1</span></div>
        <div class="muted sm">Gig diukur: ${esc(k.gig ? (d.gigs[k.gig] || F.slugTitle(k.gig)) : 'belum dipasangkan ke gig')}${k.seo ? ` · ${esc(k.seo.label)}` : ''}</div>
        <a class="btn" href="https://www.fiverr.com/search/gigs?query=${enc(k.q)}" target="_blank" rel="noopener">Lihat pencarian di Fiverr</a>
      </div>` : ''}
    </div>`;
  }
  function renderFiverr() {
    if (!fvMap) {
      $('#fvStatus').innerHTML = 'Peta SEO Fiverr belum dikirim laptop. Reload ekstensi di laptop ke versi 3.15.0, lalu tunggu 1 menit.';
      $('#fvTiles').innerHTML = ''; $('#fvChips').innerHTML = ''; $('#fvList').innerHTML = '';
      return;
    }
    const d = fvMap.data;
    const lastAt = Math.max(0, ...d.keywords.map((k) => k.at || 0));
    $('#fvStatus').innerHTML = d.blocked ? '<b>Fiverr minta verifikasi manusia.</b> Selesaikan di laptop, lalu radar Fiverr lanjut sendiri.'
      : !d.on ? '<b>Radar Fiverr dijeda</b> di laptop.'
      : `<b>Radar Fiverr aktif.</b> Satu kata kunci dicek tiap ${d.everyMin} menit${lastAt ? `, terakhir ${ago(lastAt)}` : ''}.`;
    const on = d.keywords.filter((k) => k.on && k.at);
    const p1 = on.filter((k) => k.rank && k.rank <= 48);
    const up = on.filter((k) => k.rank && k.hist && k.hist[1] && k.hist[1][1] && k.rank < k.hist[1][1]).length;
    const down = on.filter((k) => k.hist && k.hist[1] && k.hist[1][1] && (!k.rank || k.rank > k.hist[1][1])).length;
    const best = on.slice().sort((a, b) => b.opp - a.opp)[0];
    $('#fvTiles').innerHTML = [
      [`${p1.length}/${on.length}`, 'Di halaman 1', 'kata kunci yang sudah dicek'],
      [`▲${up} ▼${down}`, 'Gerak posisi', 'dibanding cek sebelumnya'],
      [best ? best.opp : '–', 'Peluang terbaik', best ? best.q : 'belum ada data']
    ].map(([n, t, s]) => `<div class="tile"><b>${esc(n)}</b><span>${t}</span><small>${esc(s)}</small></div>`).join('');
    const svcs = F.SERVICES.concat(d.keywords.some((k) => k.svc === 'lain') ? [F.OTHER] : []);
    const chip = (k, n, c) => `<button class="chip ${fvSvc === k ? 'on' : ''}" data-s="${k}">${n}<span class="n">${c}</span></button>`;
    $('#fvChips').innerHTML = chip('all', 'Semua jasa', d.keywords.length) + svcs.map((s) => chip(s.key, `${s.icon} ${esc(s.name)}`, d.keywords.filter((k) => k.svc === s.key).length)).join('');
    $('#fvChips').querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => { fvSvc = b.dataset.s; render(); }));
    $('#fvList').innerHTML = svcs.filter((s) => fvSvc === 'all' || s.key === fvSvc).map((s) => {
      const ks = d.keywords.filter((k) => k.svc === s.key);
      if (!ks.length) return '';
      const g = s.gig && d.gigs[s.gig];
      const carrd = R.PORTFOLIO + '#' + ({ vtuber: 'vtuber', chibi: 'chibi', pngtuber: 'pngtuber', furry: 'pfp' }[s.key] || '');
      return `<section class="grp"><h3>${s.icon} ${esc(s.name)}</h3>${g ? `<div class="muted sm grp-gig">${esc(g)}</div>` : ''}<div class="portlink"><span>🔗 Carrd</span><a href="${esc(carrd)}" target="_blank" rel="noopener">${esc(carrd.replace('https://', ''))}</a></div>${ks.map(fvCard).join('')}</section>`;
    }).join('') || '<div class="empty"><p>Belum ada kata kunci.</p></div>';
    $('#fvList').querySelectorAll('.kw[data-q]').forEach((el) => el.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      fvOpen = fvOpen === el.dataset.q ? null : el.dataset.q; render();
    }));
  }

  /* ---------- aksi ---------- */
  async function patch(map, id, body) {
    if (typeof map === 'string') { body = id; id = map; map = leads; }
    const now = new Date().toISOString();
    const r = map.get(id);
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
    // Di HP layout ikut sebagai kartu gambar lewat link portofolio di baris terakhir (X menampilkan kartu dari link terakhir).
    // Link Fiverr tetap ikut di teks balasan.
    const sinceLink = replies.findIndex((x) => x.withLink);
    const withLink = s.linkAlways !== false || (sinceLink === -1 ? replies.length === 0 || replies.length >= s.linkEvery - 1 : sinceLink >= s.linkEvery - 1);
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
  if (focusId) history.replaceState(null, '', '#radar'); // notifikasi lead langsung membuka radar
  function focusLead() {
    if (!focusId || !leads.has(focusId)) return;
    goRadar();
    if (tab !== 'x') { tab = 'x'; render(); }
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
    if (cloud.on()) { if (focusId) goRadar(); load(false); }
  });

  /* ---------- mulai ---------- */
  cloud.ready.then(() => (cloud.on() ? start() : showLogin()));
  setInterval(() => { if (cloud.on() && !$('#app').hidden) { paintStatus(); paintSafe(); } }, 30000);
})();
