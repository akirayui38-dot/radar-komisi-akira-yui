// Halaman Radar Reddit. Semua perubahan data lewat background (reddit-bg.js) supaya tidak bentrok.
(function () {
  'use strict';
  const R = RedditCore;
  const $ = (s) => document.querySelector(s);
  const send = (m) => chrome.runtime.sendMessage(m);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ago = (ms) => {
    if (!ms) return 'belum pernah';
    const m = Math.floor((Date.now() - ms) / 60000);
    if (m < 1) return 'baru saja';
    if (m < 60) return `${m} menit lalu`;
    if (m < 1440) return `${Math.floor(m / 60)} jam lalu`;
    return `${Math.floor(m / 1440)} hari lalu`;
  };
  function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }

  let v = null;
  let want = 'all';
  let view = 'baru';
  let q = '';
  const open = new Set();
  let formDirty = false;

  const VIEWS = {
    baru: { name: 'Perlu dibalas', f: (l) => !l.repliedAt && !l.ignoredAt },
    balas: { name: 'Sudah dibalas', f: (l) => !!l.repliedAt && !l.ignoredAt },
    abai: { name: 'Diabaikan', f: (l) => !!l.ignoredAt },
    semua: { name: 'Semua', f: () => true }
  };
  const inWant = (l) => want === 'all' || (l.a && l.a.want.includes(want));
  const inSearch = (l) => !q || `${l.title} ${l.body} ${l.sub} ${l.author}`.toLowerCase().includes(q);

  /* ---------- tingkat aturan subreddit ---------- */
  const subKey = (n) => String(n || '').toLowerCase();
  const subInfo = (n) => (v.subs || {})[subKey(n)] || R.SUB_SEED[subKey(n)];
  const levelOf = (n) => R.subLevel(subInfo(n));
  const hidden = (l) => { const lv = levelOf(l.sub); return lv === 'sembunyi' || (v.cfg.hideStrict && lv === 'ketat'); };
  // Lead yang tampil. Lead dari subreddit yang disembunyikan tetap tersimpan, hanya tidak ditampilkan.
  const shown = () => v.leads.filter((l) => !hidden(l));
  // Alasan tingkat sebuah subreddit, untuk keterangan di kartu dan di daftar subreddit.
  function subReasons(n) {
    const info = subInfo(n) || {};
    const out = [];
    if (info.manual) out.push('Kamu tandai ' + R.LEVEL_NAME[info.manual].toLowerCase());
    if (info.removed && info.removed.n) out.push(`AutoModerator pernah menghapus komentarmu (${info.removed.n}x): ${info.removed.reason || ''}`);
    if (info.rules && info.rules.count) out.push(`${info.rules.count} aturan` + (info.rules.tags.length ? ': ' + info.rules.tags.map(R.tagLabel).join(', ') : ''));
    return out;
  }
  // Subreddit ketat yang membatasi link: pakai link portofolio pengganti kalau sudah diisi.
  const linkFor = (l) => (levelOf(l.sub) === 'ketat' && v.cfg.altPortfolio ? v.cfg.altPortfolio : '');

  /* ---------- status dan ringkasan ---------- */
  function paintStatus() {
    const dot = $('#dot');
    const last = (v.log || [])[0];
    let txt;
    if (v.scanning) txt = `Membaca ${v.scanning.name}`;
    else if (!v.cfg.on) txt = 'Dijeda';
    else if (Date.now() < v.backoffUntil) txt = 'Istirahat, dibatasi Reddit';
    else txt = last ? `Aktif · terakhir ${ago(last.at)}` : 'Aktif, menunggu pindai pertama';
    dot.className = 'dot' + (!v.cfg.on ? ' off' : last && last.note && !last.read ? ' err' : '');
    $('#statusTxt').textContent = txt;
    $('#toggle').textContent = v.cfg.on ? 'Jeda' : 'Lanjutkan';
    $('#meName').textContent = 'u/' + (v.cfg.me || '?');
  }
  function paintSummary() {
    const day = Date.now() - 864e5;
    const L = shown();
    const tiles = [
      [L.filter(VIEWS.baru.f).length, 'Perlu dibalas', 'belum dibalas atau diabaikan'],
      [L.filter((l) => l.foundAt > day).length, 'Ketemu 24 jam', 'lead baru hari ini'],
      [L.filter((l) => l.a && l.a.budget && l.a.budget !== 'fleksibel').length, 'Menyebut budget', 'angka budget tertulis'],
      [L.filter((l) => l.repliedAt).length, 'Sudah dibalas', 'termasuk dari komentar kamu'],
      [(v.log || []).filter((e) => e.at > day).reduce((n, e) => n + (e.read || 0), 0), 'Postingan dibaca', 'dalam 24 jam']
    ];
    $('#summary').innerHTML = tiles.map(([n, t, s]) => `<div class="panel tile"><b>${n}</b><span>${t}</span><small>${s}</small></div>`).join('');
  }
  function paintChips() {
    const L = shown().filter(VIEWS[view].f);
    const chip = (key, label, n, cur) => `<button class="fchip ${cur === key ? 'on' : ''}" data-k="${key}">${label}<span>${n}</span></button>`;
    $('#wantChips').innerHTML = chip('all', 'Semua jasa', L.length, want) + R.WANT.map((w) => chip(w.key, w.label, L.filter((l) => l.a && l.a.want.includes(w.key)).length, want)).join('');
    $('#viewChips').innerHTML = Object.entries(VIEWS).map(([k, x]) => chip(k, x.name, shown().filter(x.f).filter(inWant).length, view)).join('');
    // Saringan subreddit ketat, dengan jumlah lead yang sedang disembunyikan.
    const nStrict = v.leads.filter((l) => levelOf(l.sub) === 'ketat' && VIEWS[view].f(l)).length;
    $('#strictToggle').innerHTML = `<label class="fchip ${v.cfg.hideStrict ? 'on' : ''}"><input type="checkbox" ${v.cfg.hideStrict ? 'checked' : ''}> Sembunyikan subreddit ketat<span>${nStrict}</span></label>`;
    $('#strictToggle input').onchange = async (e) => { v = await send({ type: 'redditCfg', cfg: { hideStrict: e.target.checked } }); paint(); };
    $('#wantChips').querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { want = b.dataset.k; paint(); });
    $('#viewChips').querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { view = b.dataset.k; paint(); });
  }

  /* ---------- kartu lead ---------- */
  const CONTACT = { komentar: 'Minta komentar di postingan', dm: 'Minta DM atau chat', discord: 'Menyebut Discord' };
  function card(l) {
    const a = l.a || { want: [], flags: [], good: [] };
    const cls = a.score >= 75 ? 's-hi' : a.score >= 60 ? 's-mid' : 's-lo';
    const isNew = !l.seenAt;
    const urgent = !l.repliedAt && l.createdAt && Date.now() - l.createdAt < 60 * 60000;
    const facts = [
      ...a.want.map((w) => `<span class="fact want">${esc(R.labelOf(w))}</span>`),
      a.budget ? `<span class="fact money">Budget ${esc(a.budget)}</span>` : '',
      a.contact ? `<span class="fact how">${CONTACT[a.contact]}</span>` : '',
      l.flair ? `<span class="fact">Flair: ${esc(l.flair)}</span>` : '',
      `<span class="fact">${l.comments} komentar</span>`,
      l.nsfw ? '<span class="fact">NSFW</span>' : '',
      l.repliedAt ? `<span class="fact">${l.auto ? 'Kamu sudah komentar' : 'Ditandai dibalas'} ${ago(l.repliedAt)}</span>` : ''
    ].join('');
    const why = [...a.flags.map((x) => `<span>${esc(x)}</span>`), ...a.good.map((x) => `<span class="g">${esc(x)}</span>`)].join('');
    const body = l.body.trim();
    const lv = levelOf(l.sub);
    const subTip = subReasons(l.sub).join('\n') || 'Aturan subreddit ini belum dibaca';
    const subNote = lv === 'ketat' ? `<div class="subnote">r/${esc(l.sub)} ketat. ${esc(subReasons(l.sub).join('. '))}${v.cfg.altPortfolio ? ' Komentar memakai link portofolio pengganti.' : ' Isi link portofolio pengganti (Carrd atau ArtStation) di Pengaturan sebelum membalas di sini.'}</div>` : '';
    return `<article class="card ${isNew ? 'new' : ''} ${l.repliedAt || l.ignoredAt ? 'done' : ''}" data-id="${esc(l.id)}">
      ${urgent ? '<span class="urgent">SEGAR, BALAS CEPAT</span>' : ''}${isNew ? '<span class="newtag">BARU</span>' : ''}
      <div class="who">
        <div class="sub">r/</div>
        <div class="meta">
          <a class="ttl" href="${esc(l.url)}" target="_blank" rel="noopener" data-act="open">${esc(l.title)}</a>
          <span class="hd"><a href="https://www.reddit.com/r/${encodeURIComponent(l.sub)}/about/rules" target="_blank" rel="noopener" title="Buka aturan subreddit">r/${esc(l.sub)}</a> <span class="lv lv-${lv}" title="${esc(subTip)}">${R.LEVEL_NAME[lv]}</span> · <a href="https://www.reddit.com/user/${encodeURIComponent(l.author)}" target="_blank" rel="noopener">u/${esc(l.author)}</a> · ${ago(l.createdAt)}</span>
        </div>
        <span class="score ${cls}" title="Skor kecocokan">${a.score}</span>
      </div>
      <div class="facts">${facts}</div>
      ${body ? `<div class="txt ${open.has(l.id) ? 'open' : ''}">${esc(body)}</div>${body.length > 350 ? `<button class="more" data-act="more">${open.has(l.id) ? 'Ringkas' : 'Baca semua'}</button>` : ''}` : ''}
      ${l.image ? `<img class="thumb" src="${esc(l.image)}" alt="Gambar di postingan" loading="lazy" referrerpolicy="no-referrer">` : ''}
      ${why ? `<div class="why">${why}</div>` : ''}
      ${subNote}
      <div class="acts">
        <button class="btn sm pri" data-act="comment">Salin komentar dan buka post</button>
        <button class="btn sm pink" data-act="dm">Kirim DM</button>
        <button class="btn sm" data-act="port" title="${esc(linkFor(l) || R.portfolioUrl(a.want))}">Salin link portofolio</button>
        <button class="btn sm" data-act="done">${l.repliedAt ? 'Batal dibalas' : 'Tandai dibalas'}</button>
        <button class="btn sm" data-act="${l.ignoredAt ? 'restore' : 'ignore'}">${l.ignoredAt ? 'Kembalikan' : 'Abaikan'}</button>
      </div>
    </article>`;
  }
  function paintLeads() {
    const list = shown().filter(VIEWS[view].f).filter(inWant).filter(inSearch);
    $('#leads').innerHTML = list.length ? list.map(card).join('')
      : `<div class="empty">${v.leads.length ? 'Tidak ada lead di pilihan ini.' : 'Belum ada calon klien dari Reddit. Pastikan kamu sudah login di reddit.com di Chrome ini, lalu klik "Pindai sekarang".'}</div>`;
  }
  const WAY = { langsung: 'dibaca langsung', tab: 'dibaca lewat tab reddit.com', html: 'dibaca dari halaman old.reddit.com' };
  function paintLog() {
    $('#log').innerHTML = (v.log || []).map((e) => `<div><b>${esc(e.name)}</b> · ${ago(e.at)}<br>${e.note ? `<span style="color:var(--red)">${esc(e.note)}</span>` : `${e.read} dibaca, ${e.added} masuk${WAY[e.way] ? ', ' + WAY[e.way] : ''}`}${e.info ? `<br><span>${esc(e.info)}</span>` : ''}</div>`).join('') || 'Belum ada pindai.';
  }

  /* ---------- pengaturan ---------- */
  function paintForm() {
    if (formDirty) return;
    const c = v.cfg;
    $('#cMe').value = c.me || '';
    $('#cMin').value = c.minScore;
    $('#cNotifyAge').value = c.notifyMaxAgeMin;
    $('#cMaxAge').value = c.maxAgeHours;
    $('#cMaxCom').value = c.maxComments;
    $('#cAlt').value = c.altPortfolio || '';
    $('#cNsfw').checked = !!c.hideNsfw;
    $('#cNotify').checked = !!c.notify;
    $('#tComment').value = c.comment;
    $('#tDm').value = c.dm;
    $('#sources').innerHTML = c.sources.map((s, i) => `<div class="src" data-i="${i}">
      <input type="checkbox" class="on" ${s.on ? 'checked' : ''} title="Aktif">
      <input type="text" class="nm" value="${esc(s.name)}" placeholder="Nama">
      <input type="number" class="ev" value="${s.everyMin}" min="1" title="Baca ulang tiap (menit)">
      <button class="x" title="Hapus">×</button>
      <input type="text" class="path" value="${esc(s.path)}" placeholder="/r/HungryArtists/new">
      <small class="note" style="grid-column:1/-1">Terakhir dibaca ${ago(v.last[s.name])}</small>
    </div>`).join('');
    $('#sources').querySelectorAll('.x').forEach((b) => b.onclick = () => { b.closest('.src').remove(); formDirty = true; });
  }
  function readSources() {
    return [...document.querySelectorAll('#sources .src')].map((el) => ({
      on: el.querySelector('.on').checked,
      name: el.querySelector('.nm').value.trim() || 'Sumber',
      everyMin: Math.max(1, +el.querySelector('.ev').value || 5),
      path: el.querySelector('.path').value.trim()
    })).filter((s) => s.path);
  }

  /* ---------- daftar subreddit ---------- */
  function paintSubs() {
    const count = {};
    v.leads.forEach((l) => { const k = subKey(l.sub); count[k] = (count[k] || 0) + 1; });
    const all = Object.assign({}, R.SUB_SEED, v.subs || {});
    Object.keys(count).forEach((k) => { if (!all[k]) all[k] = { name: (v.leads.find((l) => subKey(l.sub) === k) || {}).sub || k }; });
    const order = { ketat: 0, sembunyi: 1, sedang: 2, belum: 3, aman: 4 };
    const rows = Object.entries(all).map(([k, info]) => ({ k, info, lv: R.subLevel(info), n: count[k] || 0 }))
      .sort((a, b) => (order[a.lv] - order[b.lv]) || (b.n - a.n) || a.k.localeCompare(b.k));
    $('#subs').innerHTML = rows.length ? rows.map(({ k, info, lv, n }) => {
      const name = info.name || k;
      const why = subReasons(name);
      return `<div class="subrow">
        <div class="subhead"><a href="https://www.reddit.com/r/${encodeURIComponent(name)}/about/rules" target="_blank" rel="noopener">r/${esc(name)}</a><span class="lv lv-${lv}">${R.LEVEL_NAME[lv]}</span><small>${n} lead</small>
          <select data-sub="${esc(name)}" title="Pilihanmu sendiri">
            ${[['', 'Otomatis'], ['aman', 'Aman'], ['sedang', 'Sedang'], ['ketat', 'Ketat'], ['sembunyi', 'Sembunyikan']].map(([val, t]) => `<option value="${val}" ${(info.manual || '') === val ? 'selected' : ''}>${t}</option>`).join('')}
          </select></div>
        <small class="note">${why.length ? esc(why.join('. ')) : 'Aturannya belum dibaca. Radar membacanya saat subreddit ini muncul di pindai.'}</small>
      </div>`;
    }).join('') : '<p class="note">Belum ada subreddit.</p>';
    $('#subs').querySelectorAll('select[data-sub]').forEach((s) => s.onchange = async () => {
      v = await send({ type: 'redditSub', name: s.dataset.sub, manual: s.value });
      paint();
      toast(`r/${s.dataset.sub}: ${s.value ? R.LEVEL_NAME[s.value] : 'otomatis'}`);
    });
  }

  function paint() { paintStatus(); paintSummary(); paintChips(); paintLeads(); paintLog(); paintSubs(); paintForm(); }
  async function refresh() { v = await send({ type: 'redditGet' }); if (v) paint(); }

  /* ---------- tombol ---------- */
  $('#leads').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const el = b.closest('.card');
    const l = v.leads.find((x) => x.id === el.dataset.id);
    if (!l) return;
    const act = b.dataset.act;
    if (act === 'more') { open.has(l.id) ? open.delete(l.id) : open.add(l.id); paintLeads(); return; }
    if (act === 'open') { send({ type: 'redditAct', id: l.id, a: 'open' }); return; }
    if (act === 'comment') {
      await navigator.clipboard.writeText(R.fill(v.cfg.comment, l, l.a.want, linkFor(l)));
      toast('Komentar disalin. Tempel di kolom komentar postingan.');
      window.open(l.url, '_blank');
      v = await send({ type: 'redditAct', id: l.id, a: 'open' });
      paint();
      return;
    }
    if (act === 'port') {
      await navigator.clipboard.writeText(linkFor(l) || R.portfolioUrl(l.a.want));
      toast('Link portofolio disalin.');
      return;
    }
    if (act === 'dm') {
      const msg = R.fill(v.cfg.dm, l, l.a.want, linkFor(l));
      const subject = `About your ${l.a.want.map(R.labelOf).join(' / ') || 'art'} post`;
      // Reddit membuka halaman kirim pesan yang sudah terisi. Kamu tetap yang menekan Send.
      window.open(`https://www.reddit.com/message/compose/?to=${encodeURIComponent(l.author)}&subject=${encodeURIComponent(subject)}&message=${encodeURIComponent(msg)}`, '_blank');
      v = await send({ type: 'redditAct', id: l.id, a: 'open' });
      paint();
      return;
    }
    v = await send({ type: 'redditAct', id: l.id, a: act });
    paint();
  });
  $('#scanNow').onclick = async () => { $('#scanNow').disabled = true; const r = await send({ type: 'redditScan' }); $('#scanNow').disabled = false; toast(r && r.skipped ? 'Dilewati: ' + r.skipped : r && r.note ? r.note : `${(r && r.read) || 0} dibaca, ${(r && r.added) || 0} masuk`); refresh(); };
  $('#toggle').onclick = async () => { v = await send({ type: 'redditCfg', cfg: { on: !v.cfg.on } }); paint(); };
  $('#seenAll').onclick = async () => { v = await send({ type: 'redditSeenAll' }); paint(); };
  $('#checkMine').onclick = async () => { v = await send({ type: 'redditMine' }); paint(); toast('Komentar kamu sudah dicek.'); };
  $('#search').oninput = (e) => { q = e.target.value.trim().toLowerCase(); paintLeads(); };
  document.querySelector('.side').addEventListener('input', (e) => { if (e.target.closest('#sources, .safegrid, .row, textarea')) formDirty = true; });
  $('#tSave').onclick = async () => { formDirty = false; v = await send({ type: 'redditCfg', cfg: { comment: $('#tComment').value, dm: $('#tDm').value } }); paint(); toast('Template disimpan.'); };
  $('#addSrc').onclick = () => {
    formDirty = true;
    const d = document.createElement('div');
    d.className = 'src';
    d.innerHTML = '<input type="checkbox" class="on" checked><input type="text" class="nm" placeholder="Nama"><input type="number" class="ev" value="10" min="1"><button class="x">×</button><input type="text" class="path" placeholder="/r/NamaSubreddit/new">';
    d.querySelector('.x').onclick = () => d.remove();
    $('#sources').appendChild(d);
  };
  $('#resetSrc').onclick = async () => { formDirty = false; v = await send({ type: 'redditResetSources' }); paint(); toast('Sumber bawaan dikembalikan.'); };
  $('#cSave').onclick = async () => {
    const cfg = {
      me: $('#cMe').value.trim().replace(/^\/?u\//i, ''),
      minScore: Math.max(0, Math.min(100, +$('#cMin').value || 55)),
      notifyMaxAgeMin: Math.max(10, +$('#cNotifyAge').value || 180),
      maxAgeHours: Math.max(6, +$('#cMaxAge').value || 72),
      maxComments: Math.max(0, Math.round(+$('#cMaxCom').value || 0)),
      altPortfolio: (() => { const s = $('#cAlt').value.trim(); return !s ? '' : /^https?:\/\//i.test(s) ? s : 'https://' + s; })(),
      hideNsfw: $('#cNsfw').checked,
      notify: $('#cNotify').checked,
      sources: readSources()
    };
    formDirty = false;
    v = await send({ type: 'redditCfg', cfg });
    paint();
    toast('Pengaturan disimpan.');
  };
  $('#wipe').onclick = async () => { if (!confirm('Hapus semua lead Reddit? Lead akan terkumpul lagi dari pindai berikutnya.')) return; v = await send({ type: 'redditWipe' }); paint(); };

  // Daftar link portofolio, satu per bagian, masing-masing dengan tombol salin.
  const PORT_PARTS = [['', 'Semua karya'], ['vtuber', 'VTuber'], ['pngtuber', 'PNGTuber'], ['pfp', 'PFP dan furry'], ['chibi', 'Chibi dan emote'], ['anime', 'Anime character (full background)'], ['stream', 'Stream overlay dan package'], ['prices', 'Daftar harga']];
  $('#port').innerHTML = PORT_PARTS.map(([h, name]) => {
    const url = R.PORTFOLIO + (h ? '#' + h : '');
    return `<div class="port-row"><span><b>${name}</b><small>${esc(url.replace('https://', ''))}</small></span><button class="btn sm" data-url="${esc(url)}">Salin</button></div>`;
  }).join('');
  $('#port').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-url]');
    if (!b) return;
    await navigator.clipboard.writeText(b.dataset.url);
    toast('Link disalin.');
  });
  $('#portOpen').href = R.PORTFOLIO;

  chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch.rd) { v = ch.rd.newValue; if (v) { v.cfg = Object.assign({}, R.DEFAULTS, v.cfg); paint(); } } });
  setInterval(() => { if (v) { paintStatus(); } }, 30000);
  refresh();
})();
