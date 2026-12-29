// Tiga halaman di dashboard: Portofolio (halaman awal), Radar, dan Review klien. Radar sendiri diurus dashboard.js.
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const send = (m) => chrome.runtime.sendMessage(m);
  const toast = (msg) => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2400); };
  const copy = async (text, ok) => { try { await navigator.clipboard.writeText(text); toast(ok); } catch (e) { toast('Gagal menyalin.'); } };

  /* ---------- pindah halaman ---------- */
  // Alamat lama seperti #notif atau #setelan adalah bagian di dalam halaman radar.
  const viewOf = (h) => (!h || h === '#home' ? 'home' : h === '#review' ? 'review' : 'radar');
  function paintView() {
    const h = location.hash, v = viewOf(h);
    document.body.classList.toggle('v-radar', v === 'radar');
    $('#homePage').hidden = v !== 'home'; $('#radarPage').hidden = v !== 'radar'; $('#revPage').hidden = v !== 'review';
    document.querySelectorAll('#views [data-view]').forEach((a) => a.classList.toggle('on', a.dataset.view === v));
    const part = v === 'radar' && h !== '#radar' && document.getElementById(h.slice(1));
    if (part) part.scrollIntoView(); else window.scrollTo(0, 0);
    if (v === 'review') loadReviews();
  }
  window.addEventListener('hashchange', paintView);

  /* ---------- portofolio ---------- */
  const SITE = 'https://akirayui.carrd.co/';
  const PARTS = [['vtuber', 'VTuber'], ['pngtuber', 'PNGTuber'], ['pfp', 'PFP dan furry'], ['chibi', 'Chibi dan emote'], ['anime', 'Anime character'], ['stream', 'Stream overlay']];
  const VIDEOS = [['Dxiw3xLgCGo', 'VTuber'], ['h3hi7FZmzQc', 'PNGTuber'], ['G4xDG02OYsk', 'PFP'], ['uPr5kWl4CiM', 'Chibi VTuber']];
  const card = (url, name, img) => `<article class="p-card"><a href="${url}" target="_blank" rel="noopener"><img src="${img}" alt="${name}" loading="lazy"></a><div><b>${name}</b><button class="btn sm" data-url="${url}">Salin link</button></div></article>`;
  $('#pGal').innerHTML = PARTS.map(([k, n]) => card(SITE + '#' + k, n, `img/home/${k}.jpg`)).join('');
  $('#pVid').innerHTML = VIDEOS.map(([id, n]) => card('https://youtu.be/' + id, n, `https://i.ytimg.com/vi/${id}/mqdefault.jpg`)).join('');
  $('#pOpen').href = SITE; $('#pCopy').dataset.url = SITE; $('#pPrice').href = SITE + '#prices';
  $('#homePage').addEventListener('click', (e) => { const b = e.target.closest('[data-url]'); if (b) copy(b.dataset.url, 'Link disalin.'); });

  /* ---------- review klien (dibaca lewat background.js, memakai login dashboard online) ---------- */
  let rows = [], filter = 'pending';
  const F = [['pending', 'Baru'], ['approved', 'Disetujui'], ['hidden', 'Disembunyikan'], ['all', 'Semua']];
  async function loadReviews() {
    const r = await send({ type: 'reviews' }).catch(() => null);
    if (!r || !r.ok) {
      $('#revFilter').innerHTML = ''; $('#revSum').innerHTML = ''; $('#revN').hidden = true;
      $('#revList').innerHTML = r && r.off
        ? '<p class="note">Hubungkan dashboard online dulu supaya review bisa dibaca. <a href="#online">Buka pengaturan Online</a></p>'
        : `<p class="note">Gagal memuat review${r && r.error ? ': ' + esc(r.error) : ''}. Coba buka halaman ini lagi.</p>`;
      return;
    }
    rows = r.rows || []; paintReviews();
  }
  function paintReviews() {
    const n = rows.filter((r) => r.status === 'pending').length;
    $('#revN').hidden = !n; $('#revN').textContent = n + ' baru';
    $('#revSum').innerHTML = rows.length ? `<b>${(rows.reduce((s, r) => s + r.rating, 0) / rows.length).toFixed(1)}</b> <span class="stars">★</span> dari ${rows.length} review lewat form` : '';
    $('#revFilter').innerHTML = F.map(([k, t]) => `<button class="tag ${k === filter ? 'o' : 'b'}" data-rf="${k}">${t} ${k === 'all' ? rows.length : rows.filter((r) => r.status === k).length}</button>`).join('');
    const list = rows.filter((r) => filter === 'all' || r.status === filter);
    $('#revList').innerHTML = list.length ? list.map((r) => `<div class="rev" data-rid="${esc(r.id)}">
      <div><span class="stars">${RadarSync.stars(r.rating)}</span> <b>${esc(r.name)}</b>${r.country ? ' · ' + esc(r.country) : ''} <span class="note">${esc(r.order_type)}${r.order_ref ? ' via ' + esc(r.order_ref) : ''} · ${new Date(r.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</span></div>
      <p>${esc(r.comment)}</p>
      <div class="acts">${r.status !== 'approved' ? '<button class="btn sm pri" data-ra="approved">Setujui</button>' : ''}${r.status !== 'hidden' ? '<button class="btn sm" data-ra="hidden">Sembunyikan</button>' : ''}<button class="btn sm" data-ra="copy">Salin untuk Carrd</button></div>
    </div>`).join('') : '<p class="note">Belum ada review di sini.</p>';
  }
  $('#revPage').addEventListener('click', async (e) => {
    const f = e.target.closest('[data-rf]'); if (f) { filter = f.dataset.rf; paintReviews(); return; }
    const b = e.target.closest('[data-ra]'); if (!b) return;
    const r = rows.find((x) => String(x.id) === b.closest('[data-rid]').dataset.rid); if (!r) return;
    if (b.dataset.ra === 'copy') { copy(RadarSync.carrdReview(r), 'Teks review disalin. Tempel di kartu review baru di Carrd.'); return; }
    b.disabled = true;
    const res = await send({ type: 'reviewSet', id: r.id, status: b.dataset.ra }).catch(() => null);
    if (!res || !res.ok) { b.disabled = false; toast('Gagal menyimpan' + (res && res.error ? ': ' + res.error : '.')); return; }
    r.status = b.dataset.ra; paintReviews();
    toast(r.status === 'approved' ? 'Review disetujui. Salin lalu tempel di Carrd supaya tampil.' : 'Review disembunyikan.');
  });

  RadarWip.start(async () => { const a = await send({ type: 'cloudToken' }); if (!a || !a.ok) throw new Error((a && a.error) || 'Reload ekstensi dulu di chrome://extensions.'); return a; });

  paintView();
  if (viewOf(location.hash) !== 'review') loadReviews();
  setInterval(() => { if (!document.hidden) loadReviews(); }, 120000);
})();
