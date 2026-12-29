// Halaman Planning: link konten planning per orang dan platform. Dipakai dashboard ekstensi dan online.
// Link disimpan di Supabase (tabel content_links), lewat login yang sama dengan folder karya.
(function (g) {
  'use strict';
  const page = document.getElementById('planPage');
  if (!page) return;
  const PEOPLE = [
    ['difa', 'Difa', [['reddit', 'Reddit'], ['instagram', 'Instagram']]],
    ['juan', 'Juan', [['twitter', 'Twitter'], ['discord', 'Discord']]],
  ];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let rows = [];
  page.innerHTML = `<h1 class="plan-h">Konten planning</h1><p class="plan-sub">Tempel link planning di platformnya, lalu tekan Simpan.</p><p class="plan-msg" role="status"></p><div class="plan-grid">`
    + PEOPLE.map(([p, name, plats]) => `<section class="plan-box"><h2>${name}</h2>${plats.map(([k, label]) => `<div class="plan-plat" data-p="${p}" data-k="${k}">
      <h3>${label}</h3><ul></ul>
      <form><input name="url" type="text" inputmode="url" maxlength="2000" autocomplete="off" required placeholder="Tempel link" aria-label="Link ${label} ${name}"><input name="title" type="text" maxlength="80" autocomplete="off" placeholder="Judul (boleh kosong)" aria-label="Judul link ${label} ${name}"><button type="submit" class="btn pri">Simpan</button></form>
    </div>`).join('')}</section>`).join('') + '</div>';
  // Pesan muncul di dekat form yang sedang dipakai, supaya terlihat di HP.
  const msgEl = page.querySelector('.plan-msg');
  const msg = (t, bad) => { const m = msgEl; m.textContent = t || ''; m.classList.toggle('bad', !!bad); };

  function paint() {
    page.querySelectorAll('.plan-plat').forEach((el) => {
      const list = rows.filter((r) => r.person === el.dataset.p && r.platform === el.dataset.k);
      el.querySelector('ul').innerHTML = list.length ? list.map((r) => {
        const t = esc(r.title || r.url.replace(/^https?:\/\/(www\.)?/, ''));
        return `<li><a href="${esc(r.url)}" target="_blank" rel="noopener">${t}</a><button type="button" data-copy="${r.id}" aria-label="Salin link ${t}">Salin</button><button type="button" class="plan-del" data-del="${r.id}" aria-label="Hapus link ${t}">Hapus</button></li>`;
      }).join('') : '<li class="plan-none">Belum ada link.</li>';
    });
  }
  // Hanya http dan https. Alamat tanpa awalan, misalnya docs.google.com/..., diberi https://.
  function clean(v) {
    v = v.trim(); if (!/^[a-z][a-z\d+.-]*:/i.test(v)) v = 'https://' + v;
    try { const u = new URL(v); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !/\s/.test(v) ? u.href : ''; } catch (e) { return ''; }
  }
  async function load() {
    try { rows = await g.RadarFolders.call('/rest/v1/content_links?select=*&order=created_at.desc&limit=500') || []; msg(''); paint(); } catch (e) { msg('Gagal memuat link: ' + e.message, true); }
  }
  page.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, el = f.closest('.plan-plat'), url = clean(f.elements.url.value), btn = f.querySelector('button');
    el.append(msgEl);
    if (!url) { msg('Link belum benar. Contoh: https://docs.google.com/...', true); f.elements.url.focus(); return; }
    btn.disabled = true; msg('Menyimpan...');
    try {
      const r = await g.RadarFolders.call('/rest/v1/content_links', { method: 'POST', body: JSON.stringify({ person: el.dataset.p, platform: el.dataset.k, url, title: f.elements.title.value.trim() || null }), headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' } });
      rows = r.concat(rows); f.reset(); paint(); msg('Link tersimpan.');
    } catch (err) { msg('Gagal menyimpan: ' + err.message, true); }
    btn.disabled = false;
  });
  page.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy],[data-del]'); if (!b) return;
    const r = rows.find((x) => String(x.id) === (b.dataset.copy || b.dataset.del)); if (!r) return;
    b.closest('.plan-plat').append(msgEl);
    if (b.dataset.copy) { try { await navigator.clipboard.writeText(r.url); msg('Link disalin.'); } catch (err) { msg('Gagal menyalin.', true); } return; }
    if (!confirm(`Hapus link "${r.title || r.url}"?`)) return;
    b.disabled = true;
    try { await g.RadarFolders.call('/rest/v1/content_links?id=eq.' + r.id, { method: 'DELETE' }); rows = rows.filter((x) => x !== r); paint(); msg('Link dihapus.'); } catch (err) { b.disabled = false; msg('Gagal menghapus: ' + err.message, true); }
  });
  paint();
  g.RadarPlan = { load, clear() { rows = []; msg(''); paint(); } };
})(typeof self !== 'undefined' ? self : this);
