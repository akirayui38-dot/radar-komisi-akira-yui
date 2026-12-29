// Halaman Planning: tempat menaruh link konten planning per orang, per periode mingguan.
// Dipakai dashboard ekstensi dan online. Link disimpan di Supabase (tabel content_links), lewat login yang sama dengan folder karya.
(function (g) {
  'use strict';
  const page = document.getElementById('planPage');
  if (!page) return;
  // Periode pertama mengikuti sheet masing-masing. days = jumlah hari posting per periode.
  // skip: Minggu dan libur nasional tidak dihitung, jadi periodenya memanjang dan yang berikutnya mulai sesudahnya.
  const PEOPLE = [
    { key: 'difa', name: 'Difa', what: 'Reddit dan Instagram', rule: 'Posting setiap hari, Selasa sampai Senin.', from: '2026-12-29', days: 7, skip: false },
    { key: 'juan', name: 'Juan', what: 'Twitter dan Discord', rule: '7 hari posting. Minggu dan libur nasional tidak dihitung.', from: '2026-12-30', days: 7, skip: true },
  ];
  // Libur nasional menurut SKB 3 Menteri (cuti bersama tetap posting). Tambahkan tahun berikutnya kalau SKB-nya sudah terbit.
  const HOL = {
    '2027-01-01': 'Tahun Baru', '2027-01-05': 'Isra Mikraj', '2027-02-06': 'Imlek', '2027-03-08': 'Nyepi', '2027-03-10': 'Idulfitri', '2027-03-11': 'Idulfitri',
    '2027-03-26': 'Wafat Yesus Kristus', '2027-03-28': 'Paskah', '2027-05-01': 'Hari Buruh', '2027-05-06': 'Kenaikan Yesus Kristus', '2027-05-17': 'Iduladha', '2027-05-20': 'Waisak',
    '2027-06-01': 'Hari Lahir Pancasila', '2027-06-06': 'Tahun Baru Islam', '2027-08-15': 'Maulid Nabi', '2027-08-17': 'Hari Kemerdekaan', '2027-12-25': 'Natal', '2027-12-26': 'Isra Mikraj',
  };
  const DAY = 864e5;
  const ms = (iso) => Date.parse(iso + 'T00:00:00Z'), iso = (t) => new Date(t).toISOString().slice(0, 10);
  const fmt = (d, o) => new Intl.DateTimeFormat('id-ID', Object.assign({ timeZone: 'UTC' }, o)).format(ms(d));
  const long = (d) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const today = () => { const d = new Date(); return iso(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); };
  const off = (p, d) => p.skip && (new Date(ms(d)).getUTCDay() === 0 || !!HOL[d]);
  // Periode ke-i: { start, end, hol: [libur nasional di dalamnya] }. Hasilnya disimpan supaya tidak dihitung ulang.
  function period(p, i) {
    const c = p.cache || (p.cache = []);
    while (c.length <= i) {
      let t = c.length ? ms(c[c.length - 1].end) + DAY : ms(p.from), n = 0, start = '', end = ''; const hol = [];
      while (n < p.days) {
        const d = iso(t);
        if (!off(p, d)) { if (!start) start = d; end = d; n++; } else if (start && HOL[d]) hol.push(d);
        t += DAY;
      }
      c.push({ start, end, hol });
    }
    return c[i];
  }
  const indexOf = (p, d) => { let i = 0; while (period(p, i).end < d) i++; return i; };
  const when = (p, i) => {
    const n = i - indexOf(p, today());
    return n === 0 ? (today() < period(p, i).start ? 'Segera mulai' : 'Minggu ini') : n === 1 ? 'Minggu depan' : n === -1 ? 'Minggu lalu' : n > 0 ? `${n} minggu lagi` : `${-n} minggu lalu`;
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let rows = [];
  const view = {}; // orang -> periode yang sedang dilihat; kosong berarti minggu ini
  page.innerHTML = `<h1 class="plan-h">Jadwal content planning</h1><p class="plan-sub">Taruh link planning di minggunya. Geser minggu dengan tombol panah.</p><p class="plan-msg" role="status"></p><div class="plan-grid">`
    + PEOPLE.map((p) => `<section class="plan-box" data-p="${p.key}" aria-label="Planning ${p.name}">
      <h2>${p.name}</h2><p class="plan-sub">${p.what}. ${p.rule}</p>
      <div class="plan-nav"><button type="button" data-go="-1" aria-label="Minggu sebelumnya">‹</button><div class="plan-when" aria-live="polite"></div><button type="button" data-go="1" aria-label="Minggu berikutnya">›</button></div>
      <ul></ul>
      <form><p class="plan-add"></p><input name="url" type="text" inputmode="url" maxlength="2000" autocomplete="off" required placeholder="https://docs.google.com/spreadsheets/d/..." aria-label="Link planning ${p.name}"><input name="title" type="text" maxlength="80" autocomplete="off" placeholder="Nama (boleh kosong)" aria-label="Nama link ${p.name}"><button type="submit" class="btn pri">+ Simpan</button></form>
    </section>`).join('') + '</div>';
  // Pesan muncul di dekat form yang sedang dipakai, supaya terlihat di HP.
  const msgEl = page.querySelector('.plan-msg');
  const msg = (t, bad) => { msgEl.textContent = t || ''; msgEl.classList.toggle('bad', !!bad); };
  const at = (p) => (view[p.key] == null ? indexOf(p, today()) : view[p.key]);

  function paint() {
    PEOPLE.forEach((p) => {
      const el = page.querySelector(`[data-p="${p.key}"]`), i = at(p), w = period(p, i), label = when(p, i);
      el.querySelector('.plan-when').innerHTML = `<small>${label}</small><b>${long(w.start)} – ${long(w.end)}</b><span>${p.days} hari posting${w.hol.length ? '. Libur: ' + w.hol.map((d) => `${fmt(d, { day: 'numeric', month: 'short' })} (${HOL[d]})`).join(', ') : ''}</span>`;
      el.querySelector('[data-go="-1"]').disabled = i === 0;
      el.querySelector('.plan-add').textContent = `Tambah link untuk ${fmt(w.start, { day: 'numeric', month: 'short' })} – ${fmt(w.end, { day: 'numeric', month: 'short' })}`;
      const list = rows.filter((r) => r.person === p.key && indexOf(p, r.period) === i);
      el.querySelector('ul').innerHTML = list.length ? list.map((r) => {
        const t = esc(r.title || r.url.replace(/^https?:\/\/(www\.)?/, ''));
        return `<li><a href="${esc(r.url)}" target="_blank" rel="noopener">${t}</a><button type="button" data-copy="${r.id}" aria-label="Salin link ${t}">Salin</button><button type="button" class="plan-del" data-del="${r.id}" aria-label="Hapus link ${t}">Hapus</button></li>`;
      }).join('') : '<li class="plan-none">Belum ada link di periode ini.</li>';
    });
  }
  // Hanya http dan https. Alamat tanpa awalan, misalnya docs.google.com/..., diberi https://.
  function clean(v) {
    v = v.trim(); if (!/^[a-z][a-z\d+.-]*:/i.test(v)) v = 'https://' + v;
    try { const u = new URL(v); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !/\s/.test(v) ? u.href : ''; } catch (e) { return ''; }
  }
  async function load() {
    paint();
    try { rows = await g.RadarFolders.call('/rest/v1/content_links?select=*&order=created_at.desc&limit=1000') || []; msg(''); paint(); } catch (e) { msg('Gagal memuat link: ' + e.message, true); }
  }
  page.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, el = f.closest('.plan-box'), p = PEOPLE.find((x) => x.key === el.dataset.p), url = clean(f.elements.url.value), btn = f.querySelector('button');
    el.append(msgEl);
    if (!url) { msg('Link belum benar. Contoh: https://docs.google.com/...', true); f.elements.url.focus(); return; }
    btn.disabled = true; msg('Menyimpan...');
    try {
      const r = await g.RadarFolders.call('/rest/v1/content_links', { method: 'POST', body: JSON.stringify({ person: p.key, period: period(p, at(p)).start, url, title: f.elements.title.value.trim() || null }), headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' } });
      rows = r.concat(rows); f.reset(); paint(); msg('Link tersimpan.');
    } catch (err) { msg('Gagal menyimpan: ' + err.message, true); }
    btn.disabled = false;
  });
  page.addEventListener('click', async (e) => {
    const go = e.target.closest('[data-go]');
    if (go) { const p = PEOPLE.find((x) => x.key === go.closest('.plan-box').dataset.p); view[p.key] = Math.max(0, at(p) + +go.dataset.go); msg(''); paint(); return; }
    const b = e.target.closest('[data-copy],[data-del]'); if (!b) return;
    const r = rows.find((x) => String(x.id) === (b.dataset.copy || b.dataset.del)); if (!r) return;
    b.closest('.plan-box').append(msgEl);
    if (b.dataset.copy) { try { await navigator.clipboard.writeText(r.url); msg('Link disalin.'); } catch (err) { msg('Gagal menyalin.', true); } return; }
    if (!confirm(`Hapus link "${r.title || r.url}"?`)) return;
    b.disabled = true;
    try { await g.RadarFolders.call('/rest/v1/content_links?id=eq.' + r.id, { method: 'DELETE' }); rows = rows.filter((x) => x !== r); paint(); msg('Link dihapus.'); } catch (err) { b.disabled = false; msg('Gagal menghapus: ' + err.message, true); }
  });
  paint();
  g.RadarPlan = { load, clear() { rows = []; msg(''); paint(); } };
})(typeof self !== 'undefined' ? self : this);
