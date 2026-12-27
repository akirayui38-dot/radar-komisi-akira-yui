// Tampilan dashboard. Data lead disimpan dan diubah oleh background.js.
(function () {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const store = chrome.storage.local;
  const get = async (k, d) => { const o = await store.get(k); return o[k] === undefined ? d : o[k]; };
  const send = (m) => chrome.runtime.sendMessage(m);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ago = (ms) => {
    const m = Math.floor((Date.now() - ms) / 60000);
    if (isNaN(m)) return '';
    if (m < 1) return 'baru saja';
    if (m < 60) return `${m} menit lalu`;
    if (m < 1440) return `${Math.floor(m / 60)} jam lalu`;
    return `${Math.floor(m / 1440)} hari lalu`;
  };
  const LABEL = { asli: 'Beneran cari artist', waspada: 'Waspada', engagement: 'Cuma cari engagement', bot: 'Bot atau pancingan' };
  const SKIP = (lab) => lab === 'bot' || lab === 'engagement';

  let cfg = Object.assign({}, RADAR_DEFAULTS);
  let leads = [];
  let scanLog = [];
  let scanning = null;
  let paused = false;
  let filter = 'perlu';
  let known = null;
  let unseenTitle = 0;

  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [[0, 988], [0.11, 1319]].forEach(([t, f]) => {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.frequency.value = f;
        g.gain.setValueAtTime(0.07, ctx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.25);
        o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.26);
      });
      setTimeout(() => ctx.close(), 600);
    } catch (e) { /* tanpa audio */ }
  }
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2400);
  }
  function updateTitle() { document.title = (unseenTitle ? `(${unseenTitle}) ` : '') + 'Radar Komisi Akira Yui'; }

  /* ---------- muat dan pantau data ---------- */
  async function loadAll() {
    cfg = Object.assign({}, RADAR_DEFAULTS, await get('cfg', {}));
    leads = await get('leads', []);
    scanLog = await get('scanLog', []);
    scanning = await get('scanning', null);
    paused = await get('paused', false);
    replyLog = await get('replyLog', []);
  }

  function onLeads(next) {
    leads = next || [];
    if (known) {
      const fresh = leads.filter((l) => !known.has(l.id) && l.bot && !SKIP(l.bot.label));
      if (fresh.length) {
        if (cfg.sound) beep();
        if (document.hidden || !document.hasFocus()) unseenTitle += fresh.length;
        updateTitle();
      }
    }
    known = new Set(leads.map((l) => l.id));
    render();
  }

  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local') return;
    if (ch.leads) onLeads(ch.leads.newValue);
    if (ch.scanLog) { scanLog = ch.scanLog.newValue || []; paintScanLog(); paintStatus(); }
    if (ch.scanning) { scanning = ch.scanning.newValue; paintStatus(); }
    if (ch.paused) { paused = !!ch.paused.newValue; paintStatus(); }
    if (ch.replyLog) { replyLog = ch.replyLog.newValue || []; paintSafety(); paintLeads(); }
    if (ch.cloud || ch.cloudStatus) paintCloud();
  });
  window.addEventListener('focus', () => { unseenTitle = 0; updateTitle(); });

  /* ---------- status pemindai ---------- */
  let nextAt = 0;
  async function refreshNextAt() {
    try { const a = await chrome.alarms.get('scan'); nextAt = a ? a.scheduledTime : 0; } catch (e) { nextAt = 0; }
  }

  function paintStatus() {
    const dot = $('#dot'), txt = $('#scanTxt');
    $('#pauseBtn').textContent = paused ? '▶' : '⏸';
    $('#pauseBtn').classList.toggle('paused', paused);
    $('#pauseBtn2').innerHTML = paused ? '<span>🌤️</span><b>Lanjutkan</b>' : '<span>☀️</span><b>Aktif, klik untuk jeda</b>';
    $('#pauseBtn2').classList.toggle('warm', paused);
    const big = (n, u) => { $('#bigNum').textContent = n; $('#bigUnit').textContent = u; };
    big(paused ? 'Jeda' : '--', paused ? '' : 'dtk');
    const last = scanLog[0];
    if (last && last.note === 'belum login X') {
      dot.className = 'dot err';
      txt.textContent = 'Login X dulu di Chrome ini';
      $('#warn').innerHTML = '<div class="warn">Pemindai belum bisa membaca X karena Chrome ini belum login. Klik <b>Buka X</b>, login dengan akun kamu, lalu tekan Pindai sekarang.</div>';
      return;
    }
    $('#warn').innerHTML = last && /429|status|gagal/.test(last.note || '')
      ? `<div class="warn">Pindaian terakhir bermasalah (${esc(last.note)}). Radar akan mencoba lagi di giliran berikutnya.</div>` : '';
    if (paused) { dot.className = 'dot off'; txt.textContent = 'Pemindai dijeda'; return; }
    if (!cfg.queries.some((q) => q.on)) { dot.className = 'dot off'; txt.textContent = 'Tidak ada pencarian aktif'; return; }
    dot.className = 'dot';
    if (scanning) { txt.textContent = `Sedang memindai "${scanning.name}"`; big('...', ''); return; }
    const left = nextAt ? Math.max(0, Math.round((nextAt - Date.now()) / 1000)) : null;
    const lastCatch = leads.reduce((m, l) => Math.max(m, l.foundAt || 0), 0);
    if (left !== null) big(left, 'dtk');
    txt.textContent = (left !== null ? `Pindaian berikutnya dalam ${left} dtk` : 'Pemindai aktif') + (lastCatch ? `, tangkapan terakhir ${ago(lastCatch)}` : '');
  }

  function paintScanLog() {
    $('#scanNote').innerHTML = scanLog.length
      ? scanLog.map((e) => `<div>${esc(new Date(e.at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }))} ${esc(e.name)}: ${e.read} tweet dibaca, ${e.added} lead baru${e.note ? `, ${esc(e.note)}` : ''}</div>`).join('')
      : 'Pemindai membaca halaman pencarian X bergiliran memakai login kamu, walau tab ini ditutup. Chrome cukup dibiarkan terbuka.';
  }

  /* ---------- daftar lead ---------- */
  function visible() {
    const q = ($('#search').value || '').trim().toLowerCase();
    return leads.filter((l) => {
      if (q && !((l.text || '') + ' ' + (l.user.name || '') + ' @' + (l.user.handle || '')).toLowerCase().includes(q)) return false;
      if (l.ignoredAt) return filter === 'dibuang';
      if (filter === 'dibuang') return false;
      const lab = l.bot ? l.bot.label : 'waspada';
      if (filter === 'perlu') return !l.repliedAt && !SKIP(lab);
      if (filter === 'engagement') return lab === 'engagement';
      if (filter === 'asli') return lab === 'asli';
      if (filter === 'waspada') return lab === 'waspada';
      if (filter === 'bot') return lab === 'bot';
      if (filter === 'dibalas') return !!l.repliedAt;
      return true;
    });
  }

  function paintStats() {
    const live = leads.filter((l) => !l.ignoredAt);
    const day = Date.now() - 86400000;
    const c = (fn) => live.filter(fn).length;
    const s = [
      ['pink', c((l) => l.foundAt > day && !SKIP(l.bot.label)), 'Calon klien 24 jam terakhir'],
      ['mint', c((l) => l.bot.label === 'asli'), 'Beneran cari artist'],
      ['amber', c((l) => l.bot.label === 'waspada'), 'Perlu dicek dulu'],
      ['lav', c((l) => l.bot.label === 'engagement'), 'Cuma cari engagement'],
      ['red', c((l) => l.bot.label === 'bot'), 'Bot atau akun pancingan'],
      ['', c((l) => l.repliedAt), 'Sudah kamu balas']
    ];
    $('#stats').innerHTML = s.map(([k, n, t]) => `<div class="stat ${k}"><div class="n">${n}</div><div class="l">${t}</div></div>`).join('');
  }

  function paintChips() {
    const live = leads.filter((l) => !l.ignoredAt);
    const n = {
      perlu: live.filter((l) => !l.repliedAt && !SKIP(l.bot.label)).length,
      engagement: live.filter((l) => l.bot.label === 'engagement').length,
      asli: live.filter((l) => l.bot.label === 'asli').length,
      waspada: live.filter((l) => l.bot.label === 'waspada').length,
      bot: live.filter((l) => l.bot.label === 'bot').length,
      dibalas: live.filter((l) => l.repliedAt).length,
      semua: live.length,
      dibuang: leads.filter((l) => l.ignoredAt).length
    };
    const chips = [['perlu', 'Perlu dibalas'], ['asli', 'Beneran cari'], ['waspada', 'Waspada'], ['engagement', 'Cari engagement'], ['bot', 'Bot atau pancingan'], ['dibalas', 'Sudah dibalas'], ['semua', 'Semua'], ['dibuang', 'Dibuang']];
    const ICO = { perlu: '🏠', asli: '💙', waspada: '⚠️', engagement: '📣', bot: '🤖', dibalas: '💬', semua: '⭐', dibuang: '🗑️' };
    $('#chips').innerHTML = chips.map(([k, t]) => `<button class="chip ${filter === k ? 'on' : ''}" data-f="${k}"><span class="ico">${ICO[k]}</span>${t}<span class="ct">${n[k]}</span></button>`).join('');
    $('#radN').textContent = n.perlu;
    $('#tags').innerHTML = [['perlu', 'PERLU DIBALAS', 'o'], ['asli', 'ASLI', 'b'], ['waspada', 'CEK DULU', 'o'], ['dibalas', 'DIBALAS', 'b']]
      .map(([k, t, c]) => `<button class="tag ${c}" data-f="${k}">${t} ${n[k]}</button>`).join('');
    $('#tags').querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.f; render(); }));
    $('#listTitle').textContent = (chips.find((c) => c[0] === filter) || ['', 'Lead'])[1];
    const unseen = live.filter((l) => !l.seenAt && !SKIP(l.bot.label)).length;
    $('#bellTag').textContent = unseen ? `${unseen} baru` : 'Notifikasi';
    paintToday(live);
    $('#chips').querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.f; render(); }));
  }

  function paintLeads() {
    const list = visible();
    if (!list.length) {
      $('#leads').innerHTML = `<div class="empty">${filter === 'perlu'
        ? 'Belum ada calon klien baru. Pemindai terus berjalan, dan kamu dapat notifikasi begitu ada yang cocok.'
        : 'Kosong untuk filter ini.'}</div>`;
      return;
    }
    $('#leads').innerHTML = list.map((l) => {
      const u = l.user || {};
      const b = l.bot || { label: 'waspada', score: 0, reasons: [], good: [] };
      const av = (u.avatar || '').replace('_normal.', '_bigger.');
      const initial = esc((u.name || u.handle || '?').replace(/[^\p{L}\p{N}]/gu, '').slice(0, 1).toUpperCase() || '?');
      const facts = [
        ago(l.createdAt),
        b.ageDays !== undefined ? `akun ${b.ageDays} hari` : (u.oldAccount ? 'akun lama' : ''),
        u.followers !== undefined ? `${u.followers} follower` : '',
        u.statuses !== undefined ? `${u.statuses} post` : '',
        l.replyCount !== undefined ? `${l.replyCount} balasan` : '',
        l.quoteCount ? `${l.quoteCount} quote` : ''
      ].filter(Boolean);
      const isNew = !l.seenAt && !l.ignoredAt;
      const safe = safetyCheck(l);
      return `<article class="card ${isNew ? 'new' : ''} ${l.repliedAt ? 'done' : ''}" data-id="${esc(l.id)}">
        ${isNew ? '<span class="newtag">BARU</span>' : ''}
        ${!l.repliedAt && !SKIP(b.label) && l.createdAt && Date.now() - l.createdAt < 30 * 60000 ? '<span class="urgent">SEGERA, baru ' + ago(l.createdAt) + '</span>' : ''}
        <div class="who">
          ${av ? `<img src="${esc(av)}" alt="" loading="lazy">` : `<span class="ini">${initial}</span>`}
          <div class="meta"><a class="nm" href="https://x.com/${esc(u.handle)}" target="_blank">${esc(u.name)}</a><span class="hd">@${esc(u.handle)}</span></div>
          <span class="badge b-${b.label}" title="Skor akun ${b.score}, skor engagement ${b.engage || 0}">${LABEL[b.label] || b.label}</span>
        </div>
        <div class="facts">${facts.map((f) => `<span class="fact">${esc(f)}</span>`).join('')}</div>
        <div class="txt">${esc(l.text)}</div>
        <div class="why">${(b.reasons || []).map((r) => `<span>${esc(r)}</span>`).join('')}${(b.good || []).map((r) => `<span class="g">${esc(r)}</span>`).join('')}</div>
        ${cfg.attachSamples ? sampleStrip(l) : ''}
        <div class="acts">
          ${cfg.templates.map((t, i) => `<button class="btn sm ${SKIP(b.label) ? '' : 'pri'} ${safe.ok ? '' : 'blocked'}" title="${esc(safe.ok ? '' : safe.why)}" data-a="reply" data-t="${i}">Balas: ${esc(t.name)}</button>`).join('')}
          <button class="btn sm" data-a="open">Buka tweet</button>
          <button class="btn sm" data-a="done">${l.repliedAt ? 'Batal dibalas' : 'Tandai dibalas'}</button>
          <button class="btn sm" data-a="${l.ignoredAt ? 'restore' : 'ignore'}">${l.ignoredAt ? 'Kembalikan' : 'Buang'}</button>
        </div>
        ${l.repliedAt ? `<span class="note">Dibalas ${ago(l.repliedAt)}</span>` : ''}
      </article>`;
    }).join('');
    $('#leads').querySelectorAll('.card').forEach((card) => {
      card.querySelectorAll('[data-a]').forEach((btn) => btn.addEventListener('click', () => act(card.dataset.id, btn.dataset.a, +btn.dataset.t)));
      const sel = card.querySelector('[data-s]');
      if (sel) sel.addEventListener('change', () => { sampleChoice[card.dataset.id] = sel.value; paintLeads(); });
    });
  }

  /* ---------- contoh karya yang ikut dilampirkan ---------- */
  const sampleChoice = {};
  function pickSamples(l) {
    const c = sampleChoice[l.id];
    if (c === 'none') return null;
    if (c) { const s = RadarCore.SAMPLE_SETS.find((x) => x.key === c); if (s) return { key: s.key, label: s.label, files: s.files.slice() }; }
    return RadarCore.samplesFor(l.text);
  }
  function sampleStrip(l) {
    const p = pickSamples(l);
    const opts = RadarCore.SAMPLE_SETS.map((s) => `<option value="${s.key}" ${p && p.key === s.key ? 'selected' : ''}>${esc(s.label)}</option>`).join('')
      + `<option value="none" ${p ? '' : 'selected'}>Tanpa gambar</option>`;
    return `<div class="samples"><span class="note">Contoh karya yang ikut dikirim</span><select data-s>${opts}</select>
      <div class="sthumbs">${p ? chooseImages(p.files).map((f) => `<img src="img/samples/${esc(f)}" alt="">`).join('') : '<span class="note">Balasan dikirim tanpa gambar</span>'}</div></div>`;
  }

  /* ---------- pengaman: supaya akun tidak terlihat seperti bot promosi ---------- */
  let replyLog = []; // terbaru di depan: { at, handle, files, withLink, text }
  const SAFE = () => Object.assign({}, RADAR_DEFAULTS.safety, cfg.safety || {});
  const mins = (ms) => Math.max(1, Math.ceil(ms / 60000));

  function safetyCheck(l) {
    const s = SAFE(), now = Date.now();
    const last = replyLog[0];
    const gap = s.minGapMin * 60000;
    if (last && now - last.at < gap) return { ok: false, why: `Tunggu ${mins(gap - (now - last.at))} menit lagi. Balasan beruntun dalam waktu dekat gampang terbaca sebagai bot.` };
    const hour = replyLog.filter((r) => now - r.at < 3600000).length;
    if (hour >= s.maxPerHour) {
      const oldest = replyLog.filter((r) => now - r.at < 3600000).pop();
      return { ok: false, why: `Sudah ${hour} balasan dalam 1 jam terakhir (batas ${s.maxPerHour}). Bisa lagi dalam ${mins(oldest.at + 3600000 - now)} menit.` };
    }
    const day = replyLog.filter((r) => now - r.at < 86400000).length;
    if (day >= s.maxPerDay) return { ok: false, why: `Sudah ${day} balasan dalam 24 jam terakhir (batas ${s.maxPerDay}). Lanjutkan besok supaya akun tetap aman.` };
    if (l) {
      const h = (l.user.handle || '').toLowerCase();
      const prev = replyLog.find((r) => r.handle === h && now - r.at < s.sameUserDays * 86400000);
      if (prev) return { ok: false, why: `Kamu sudah membalas @${l.user.handle} ${ago(prev.at)}. Membalas orang yang sama berulang kali terlihat seperti spam.` };
      if (l.createdAt && now - l.createdAt > s.maxTweetAgeHours * 3600000) return { ok: false, why: `Tweet ini sudah ${Math.floor((now - l.createdAt) / 3600000)} jam. Membalas tweet lama dengan promosi mudah ditandai spam.` };
    }
    return { ok: true, hour, day };
  }

  function paintSafety() {
    const el = $('#safeBox');
    if (!el) return;
    const s = SAFE(), now = Date.now();
    const day = replyLog.filter((r) => now - r.at < 86400000).length;
    const chk = safetyCheck(null);
    el.innerHTML = `<b>Batas aman</b><span>${day} dari ${s.maxPerDay} balasan hari ini</span><span class="${chk.ok ? 'ok' : 'wait'}">${chk.ok ? 'Siap membalas' : chk.why.split('.')[0]}</span>`;
  }

  // Pilih gambar yang paling jarang dikirim belakangan ini, supaya tiap balasan tidak sama.
  function chooseImages(files) { return RadarCore.chooseSamples(files, replyLog, SAFE().imagesPerReply); }

  function act(id, a, ti) {
    const l = leads.find((x) => x.id === id);
    if (!l) return;
    if (a === 'reply') {
      const chk = safetyCheck(l);
      if (!chk.ok) { toast(chk.why); return; }
      const s = SAFE();
      const tpl = cfg.templates[ti];
      const set = cfg.attachSamples ? pickSamples(l) : null;
      const files = set ? chooseImages(set.files) : [];
      const sinceLink = replyLog.findIndex((r) => r.withLink);
      const withLink = s.linkAlways !== false || (sinceLink === -1 ? replyLog.length === 0 || replyLog.length >= s.linkEvery - 1 : sinceLink >= s.linkEvery - 1);
      const recent = new Set(replyLog.slice(0, 15).map((r) => r.text));
      let text = '';
      for (let i = 0; i < 8; i++) { // jangan sampai teksnya persis sama dengan balasan sebelumnya
        text = RadarCore.fillTemplate(tpl ? tpl.text : '', l, { jenis: set ? set.label.toLowerCase() : 'character', setLabel: set ? set.label : '', withLink, lang: 'auto', tplIndex: ti });
        if (!recent.has(text)) break;
      }
      if (files.length) store.set({ pendingAttach: { tweetId: l.id, files, label: set.label, at: Date.now() } });
      try { navigator.clipboard.writeText(text); } catch (e) { /* tidak apa */ }
      window.open(`https://x.com/intent/post?in_reply_to=${encodeURIComponent(l.id)}&text=${encodeURIComponent(text)}`, '_blank');
      replyLog.unshift({ at: Date.now(), leadId: l.id, handle: (l.user.handle || '').toLowerCase(), files, withLink, text });
      replyLog = replyLog.slice(0, 300);
      store.set({ replyLog });
      paintSafety();
      toast(`Jendela balasan dibuka${files.length ? ` dengan ${files.length} contoh ${set.label}` : ''}${withLink ? '' : ', tanpa link'}. Ubah sedikit kalimatnya biar terasa personal, lalu tekan Post.`);
    }
    if (a === 'open') window.open(l.url, '_blank');
    send({ type: 'act', id, a });
  }
  /* ---------- pencarian, template, pengaturan ---------- */
  const saveCfg = () => store.set({ cfg });

  function paintQueries() {
    const cur = scanning && scanning.name;
    $('#queries').innerHTML = cfg.queries.map((q, i) => `<div class="q ${cur === q.name ? 'cur' : ''}">
      <input type="checkbox" data-qi="${i}" ${q.on ? 'checked' : ''}>
      <div class="qc"><div class="qn">${esc(q.name)}</div><div class="qs">${esc(q.q)}</div></div>
      <button class="x" data-qx="${i}" title="Hapus">×</button></div>`).join('');
    $('#queries').querySelectorAll('[data-qi]').forEach((c) => c.addEventListener('change', () => { cfg.queries[+c.dataset.qi].on = c.checked; saveCfg(); }));
    $('#queries').querySelectorAll('[data-qx]').forEach((b) => b.addEventListener('click', () => {
      if (!confirm('Hapus pencarian ini?')) return;
      cfg.queries.splice(+b.dataset.qx, 1); saveCfg(); paintQueries();
    }));
  }

  function paintTemplates() {
    $('#tpls').innerHTML = cfg.templates.map((t, i) => `<div class="tpl">
      <div class="row" style="margin-top:0"><input type="text" data-tn="${i}" value="${esc(t.name)}" style="flex:1"><button class="x" data-tx="${i}" title="Hapus">×</button></div>
      <textarea data-tt="${i}" rows="4" style="margin-top:6px">${esc(t.text)}</textarea></div>`).join('');
    $('#tpls').querySelectorAll('[data-tx]').forEach((b) => b.addEventListener('click', () => { readTemplates(); cfg.templates.splice(+b.dataset.tx, 1); paintTemplates(); }));
  }
  function readTemplates() {
    cfg.templates = [...document.querySelectorAll('[data-tn]')].map((n) => ({
      name: n.value.trim() || 'Template',
      text: document.querySelector(`[data-tt="${n.dataset.tn}"]`).value.trim()
    })).filter((t) => t.text);
  }

  function paintSettings() {
    $('#sSec').value = cfg.scanSeconds;
    $('#nSticky').checked = cfg.stickyNotify !== false;
    $('#nAge').value = cfg.notifyMaxAgeMin || 120;
    $('#nRemind').value = cfg.remindMin == null ? 15 : cfg.remindMin;
    $('#nTopic').value = cfg.ntfyTopic || '';
    $('#sMin').value = cfg.minLeadScore;
    $('#sSnd').checked = cfg.sound;
    $('#sNtf').checked = cfg.notify;
    $('#sAtt').checked = cfg.attachSamples !== false;
    const z = SAFE();
    $('#zGap').value = z.minGapMin; $('#zHour').value = z.maxPerHour; $('#zDay').value = z.maxPerDay; $('#zImg').value = z.imagesPerReply;
    $('#zLink').value = z.linkEvery; $('#zUser').value = z.sameUserDays; $('#zAge').value = z.maxTweetAgeHours;
    $('#sSvc').value = cfg.serviceWords.join('\n');
    $('#sInt').value = cfg.intentWords.join('\n');
    $('#sSel').value = cfg.sellerWords.join('\n');
    $('#sExc').value = cfg.excludeWords.join('\n');
  }

  function paintToday(live) {
    const d = new Date();
    $('#monthTxt').textContent = d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    $('#dayNum').textContent = d.getDate();
    $('#dayName').textContent = d.toLocaleDateString('id-ID', { weekday: 'short' });
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const n = live.filter((l) => l.foundAt >= start && !SKIP(l.bot.label)).length;
    $('#heroCount').textContent = n ? `${n} orang cari artist hari ini` : 'Belum ada yang baru, radar tetap jalan';
  }

  function render() { paintStats(); paintChips(); paintLeads(); paintQueries(); }
  $('#search').addEventListener('input', () => paintLeads());
  $('#pauseBtn2').addEventListener('click', () => $('#pauseBtn').click());
  $('#nextBtn2').addEventListener('click', () => $('#nextBtn').click());
  document.querySelectorAll('.pages a').forEach((a) => a.addEventListener('click', () => {
    document.querySelectorAll('.pages a').forEach((x) => x.classList.toggle('on', x === a));
  }));

  /* ---------- tombol ---------- */
  $('#pauseBtn').addEventListener('click', () => store.set({ paused: !paused }));
  $('#nextBtn').addEventListener('click', async () => {
    toast('Memindai...');
    if (paused) await store.set({ paused: false });
    const r = await send({ type: 'scanNow' });
    if (r && r.skipped) toast('Belum bisa memindai: ' + r.skipped);
    refreshNextAt();
  });
  $('#qAdd').addEventListener('click', () => {
    const name = $('#qName').value.trim(), q = $('#qText').value.trim();
    if (!q) return toast('Isi kata kuncinya dulu');
    cfg.queries.push({ name: name || q.slice(0, 24), q, on: true });
    saveCfg(); paintQueries();
    $('#qName').value = ''; $('#qText').value = '';
    toast('Pencarian ditambahkan');
  });
  $('#tplAdd').addEventListener('click', () => { readTemplates(); cfg.templates.push({ name: 'Baru', text: 'Hi {name}! ' }); paintTemplates(); });
  $('#tplSave').addEventListener('click', () => { readTemplates(); saveCfg(); paintTemplates(); render(); toast('Template disimpan'); });
  const lines = (s) => $(s).value.split('\n').map((x) => x.trim()).filter(Boolean);
  $('#sSave').addEventListener('click', async () => {
    cfg.scanSeconds = Math.max(30, +$('#sSec').value || 75);
    cfg.minLeadScore = Math.max(0, Math.min(100, +$('#sMin').value || 0));
    cfg.sound = $('#sSnd').checked;
    cfg.notify = $('#sNtf').checked;
    cfg.attachSamples = $('#sAtt').checked;
    const num = (id, min, max, def) => { const v = +$(id).value; return isNaN(v) || $(id).value === '' ? def : Math.max(min, Math.min(max, v)); };
    const d0 = RADAR_DEFAULTS.safety;
    cfg.safety = {
      minGapMin: num('#zGap', 1, 1440, d0.minGapMin), maxPerHour: num('#zHour', 1, 60, d0.maxPerHour), maxPerDay: num('#zDay', 1, 300, d0.maxPerDay),
      imagesPerReply: num('#zImg', 0, 4, d0.imagesPerReply), linkEvery: num('#zLink', 1, 50, d0.linkEvery),
      sameUserDays: num('#zUser', 0, 365, d0.sameUserDays), maxTweetAgeHours: num('#zAge', 1, 720, d0.maxTweetAgeHours)
    };
    cfg.serviceWords = lines('#sSvc');
    cfg.intentWords = lines('#sInt');
    cfg.sellerWords = lines('#sSel');
    cfg.excludeWords = lines('#sExc');
    await saveCfg();
    await send({ type: 'rescore' });
    toast('Pengaturan disimpan, semua lead dinilai ulang');
  });
  $('#sReset').addEventListener('click', async () => {
    if (!confirm('Kembalikan semua pengaturan, pencarian dan template ke bawaan?')) return;
    await store.remove('cfg');
    cfg = Object.assign({}, RADAR_DEFAULTS);
    paintSettings(); paintTemplates(); render();
    send({ type: 'rescore' });
  });
  function readNotif() {
    cfg.stickyNotify = $('#nSticky').checked;
    cfg.notifyMaxAgeMin = Math.max(5, +$('#nAge').value || 120);
    cfg.remindMin = Math.max(0, +$('#nRemind').value || 0);
    cfg.ntfyTopic = $('#nTopic').value.trim().replace(/[^\w-]/g, '');
    $('#nTopic').value = cfg.ntfyTopic;
  }
  /* ---------- dashboard online ---------- */
  const WEB_URL = 'https://akirayui38-dot.github.io/radar-komisi-akira-yui/web/';
  const webLink = (c) => `${WEB_URL}#u=${encodeURIComponent(c.url)}&k=${encodeURIComponent(c.key)}`;
  async function paintCloud() {
    const c = await get('cloud', null);
    const st = await get('cloudStatus', null);
    if (!$('#cUrl').value) { $('#cUrl').value = RadarSync.PROJECT.url; $('#cKey').value = RadarSync.PROJECT.key; }
    $('#cloudOut').hidden = !!c;
    $('#cloudIn').hidden = !c;
    if (!c) return;
    const when = st ? ago(st.at) : 'belum pernah';
    $('#cloudTxt').innerHTML = `Terhubung sebagai <b>${esc(c.email || '')}</b>. Sinkron terakhir ${esc(when)}${st && st.note ? `, <span style="color:#e0475f">gagal: ${esc(st.note)}</span>` : ''}.`;
  }
  $('#cLogin').addEventListener('click', async () => {
    const b = $('#cLogin'); b.disabled = true; b.textContent = 'Menghubungkan...';
    const r = await send({ type: 'cloudLogin', url: $('#cUrl').value, key: $('#cKey').value, email: $('#cEmail').value, password: $('#cPass').value });
    b.disabled = false; b.textContent = 'Hubungkan';
    $('#cPass').value = '';
    if (!r || !r.ok) { toast('Gagal terhubung: ' + ((r && r.error) || 'tidak ada jawaban')); return; }
    toast(r.status && r.status.note ? 'Login berhasil, tapi sinkron gagal: ' + r.status.note : 'Terhubung. Lead mulai dikirim ke dashboard online.');
    paintCloud();
  });
  $('#cOpen').addEventListener('click', async () => { const c = await get('cloud', null); if (c) window.open(webLink(c), '_blank'); });
  $('#cCopy').addEventListener('click', async () => {
    const c = await get('cloud', null); if (!c) return;
    try { await navigator.clipboard.writeText(webLink(c)); toast('Link disalin. Kirim ke HP kamu (misalnya lewat WhatsApp ke diri sendiri), lalu buka dan login.'); } catch (e) { toast(webLink(c)); }
  });
  $('#cNow').addEventListener('click', async () => { const st = await send({ type: 'cloudSync' }); toast(st && !st.note ? `Sinkron selesai: ${st.up} terkirim, ${st.down} diterima` : 'Sinkron gagal: ' + ((st && st.note) || 'belum terhubung')); paintCloud(); });
  $('#cOut').addEventListener('click', async () => { await send({ type: 'cloudLogout' }); toast('Dashboard online diputus. Data di Supabase tidak dihapus.'); paintCloud(); });
  paintCloud();
  setInterval(paintCloud, 30000);

  $('#nGen').addEventListener('click', () => {
    const r = crypto.getRandomValues(new Uint8Array(6));
    $('#nTopic').value = 'radar-yui-' + [...r].map((b) => b.toString(36).padStart(2, '0')).join('').slice(0, 10);
  });
  $('#nSave').addEventListener('click', async () => { readNotif(); await saveCfg(); toast('Pengaturan notifikasi disimpan'); });
  $('#nTest').addEventListener('click', async () => {
    readNotif(); await saveCfg();
    const r = await send({ type: 'testNotify' });
    const hp = r && r.subs ? (r.web === r.subs ? ` dan ${r.web} HP (dashboard online)` : `. HP dashboard online: ${r.web} dari ${r.subs} terkirim`) : "";
    toast(`Tes terkirim ke desktop${hp}.` + (r && r.phone === false ? " ntfy gagal." : "") + (r && !r.subs ? " Belum ada HP yang menyalakan notifikasi di dashboard online." : ""));
  });
  $('#seenAll').addEventListener('click', () => send({ type: 'seenAll' }));
  $('#wipe').addEventListener('click', () => { if (confirm('Hapus semua lead yang tersimpan? Ini tidak bisa dibatalkan.')) send({ type: 'wipe' }); });
  $('#csv').addEventListener('click', () => {
    const q = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const rows = [['tanggal', 'handle', 'nama', 'label', 'skor_bot', 'skor_engagement', 'skor_lead', 'follower', 'umur_akun_hari', 'dibalas', 'url', 'teks', 'alasan']]
      .concat(leads.map((l) => [isNaN(l.createdAt) ? '' : new Date(l.createdAt).toISOString(), l.user.handle, l.user.name, l.bot.label, l.bot.score, l.bot.engage || 0, l.lead.score,
        l.user.followers, l.bot.ageDays, l.repliedAt ? 'ya' : '', l.url, l.text, l.bot.reasons.join(', ')]));
    const blob = new Blob(['﻿' + rows.map((r) => r.map(q).join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'radar-komisi-akira-yui.csv'; a.click();
  });

  /* ---------- mulai ---------- */
  (async () => {
    await loadAll();
    known = new Set(leads.map((l) => l.id));
    await refreshNextAt();
    paintSettings(); paintTemplates(); paintScanLog(); render(); paintStatus(); updateTitle();
    setInterval(async () => { await refreshNextAt(); paintStatus(); paintSafety(); }, 1000);
    setInterval(render, 60000);
  })();
})();
