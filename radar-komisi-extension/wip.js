// Folder WIP di halaman Portofolio, dipakai dashboard ekstensi dan online.
// Karya baru ditambah lewat tombol Upload, tempel (Ctrl+V), atau seret file. Filenya disimpan privat di Supabase (bucket wip).
// WIP di bawah ini adalah karya lama yang filenya ada di img/wip/.
(function (g) {
  'use strict';
  const WIP = [
    ['Rubah biru', [['rubah-1-lineart', 'Lineart'], ['rubah-2-warna', 'Warna dasar']]],
    ['Tanduk merah', [['tanduk-1-lineart', 'Lineart'], ['tanduk-2-warna', 'Warna dasar']]],
    ['Takhta ungu', [['takhta-1-lineart', 'Lineart'], ['takhta-2-warna', 'Warna dasar']]],
    ['Kucing stroberi', [['kucing-1-lineart', 'Lineart'], ['kucing-2-warna', 'Warna dasar'], ['kucing-3-proses.mp4', 'Video proses']]],
    ['Max', [['max-1-sketsa', 'Sketsa'], ['max-2-proses.mp4', 'Video proses']]],
    ['Tanduk berkacamata', [['kacamata-1-proses.mp4', 'Video proses']]],
    ['Tanduk pelangi', [['pelangi-1-proses.mp4', 'Video proses']]],
    ['Naga di sungai', [['naga-1-lineart', 'Lineart']]],
  ];
  const STEPS = ['Sketsa', 'Lineart', 'Warna dasar', 'Shading', 'Selesai', 'Video proses'];
  const MAX = 50 * 1024 * 1024;
  const box = document.getElementById('wipBox');
  if (!box) return;
  const base = box.dataset.img;
  const $ = (s) => box.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let auth = null;   // async () => ({ url, key, uid, token })
  let rows = [];     // file yang sudah diunggah
  let queue = [];    // file yang menunggu disimpan: { file, step, url }
  let busy = false;

  box.innerHTML = `<div class="wip-head"><h2>Karya yang sedang dikerjakan</h2><button type="button" class="btn pri" data-w="open">Upload WIP</button></div>
    <form class="wip-form" hidden>
      <p class="wip-tip">Salin gambar dari WhatsApp, lalu tekan <b>Ctrl+V</b> di halaman ini. Bisa juga seret file ke sini.</p>
      <div class="wip-btns"><button type="button" class="btn" data-w="pick">Pilih file</button><button type="button" class="btn" data-w="paste">Tempel</button></div>
      <input type="file" accept="image/*,video/mp4,video/webm,video/quicktime" multiple hidden>
      <div class="wip-queue"></div>
      <label class="wip-name">Nama karakter atau klien (boleh kosong)<input type="text" maxlength="60" list="wipNames" autocomplete="off"></label>
      <datalist id="wipNames"></datalist>
      <p class="wip-msg" role="status"></p>
      <div class="wip-btns"><button type="submit" class="btn pri">Simpan</button><button type="button" class="btn" data-w="cancel">Batal</button></div>
    </form>
    <details class="wip"></details>`;
  const form = $('form'), input = $('input[type=file]'), nameIn = $('.wip-name input');
  const msg = (t, bad) => { const m = $('.wip-msg'); m.textContent = t || ''; m.classList.toggle('bad', !!bad); };

  /* ---------- tampilan folder ---------- */
  function items() {
    const map = new Map(); // nama -> tahap[]
    const add = (name, it) => { const k = [...map.keys()].find((x) => x.toLowerCase() === name.toLowerCase()) || name; if (!map.has(k)) map.set(k, []); map.get(k).push(it); };
    const old = new Set(WIP.map((w) => w[0].toLowerCase()));
    rows.filter((r) => !old.has(r.name.toLowerCase())).forEach((r) => add(r.name, r));
    WIP.forEach(([name, steps]) => steps.forEach(([f, step]) => { const v = f.endsWith('.mp4'); add(name, { step, kind: v ? 'video' : 'image', src: base + f + (v ? '' : '.webp'), poster: v ? base + f.replace('.mp4', '.jpg') : '' }); }));
    rows.filter((r) => old.has(r.name.toLowerCase())).forEach((r) => add(r.name, r));
    return map;
  }
  function paint() {
    const map = items(), all = [...map.values()].flat(), vids = all.filter((x) => x.kind === 'video').length;
    const cell = (name, it) => {
      const cap = `<span>${esc(it.step)}${it.id ? ` <button type="button" class="wip-del" data-del="${it.id}" aria-label="Hapus ${esc(name)}, ${esc(it.step)}">Hapus</button>` : ''}</span>`;
      if (!it.src) return `<div class="wip-item"><div class="wip-none">Gagal dimuat</div>${cap}</div>`;
      return it.kind === 'video'
        ? `<div class="wip-item"><div class="wip-vid"><video src="${esc(it.src)}"${it.poster ? ` poster="${esc(it.poster)}"` : ''} muted playsinline preload="${it.poster ? 'none' : 'metadata'}"></video><button type="button" class="wip-play" aria-label="Putar video ${esc(name)}">▶</button></div>${cap}</div>`
        : `<div class="wip-item"><a href="${esc(it.src)}" target="_blank" rel="noopener"><img src="${esc(it.src)}" alt="${esc(name)}, ${esc(it.step)}" loading="lazy"></a>${cap}</div>`;
    };
    $('details').innerHTML = `<summary><span class="wip-ico">📁</span><b>WIP</b><small>${map.size} karakter, ${all.length - vids} gambar, ${vids} video</small></summary><div class="wip-list">`
      + [...map].map(([name, its]) => `<section><h3>${esc(name)}</h3><div class="wip-row">${its.map((it) => cell(name, it)).join('')}</div></section>`).join('') + '</div>';
    $('datalist').innerHTML = [...map.keys()].map((n) => `<option value="${esc(n)}">`).join('');
  }

  /* ---------- Supabase ---------- */
  async function call(path, opt) {
    if (!auth) throw new Error('Login dashboard online dulu.');
    const a = await auth();
    const r = await fetch(a.url + path, { method: (opt && opt.method) || 'GET', cache: 'no-store', body: opt && opt.body,
      headers: Object.assign({ apikey: a.key, Authorization: 'Bearer ' + a.token }, opt && opt.headers) });
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { /* bukan JSON */ }
    if (!r.ok) {
      const m = (j && (j.message || j.error)) || 'status ' + r.status;
      throw new Error(/does not exist|find the table|Bucket not found/i.test(m) ? 'Tempat simpan belum dibuat. Jalankan supabase-setup.sql di Supabase.' : /maximum allowed size/i.test(m) ? 'File lebih dari 50 MB.' : m);
    }
    return j;
  }
  const json = (method, body, extra) => ({ method, body: JSON.stringify(body), headers: Object.assign({ 'Content-Type': 'application/json' }, extra) });
  async function load() {
    const list = await call('/rest/v1/wip_files?select=*&order=created_at.asc&limit=500') || [];
    const paths = list.flatMap((r) => [r.path, r.cover]).filter(Boolean);
    const link = {};
    if (paths.length) {
      const a = await auth();
      (await call('/storage/v1/object/sign/wip', json('POST', { expiresIn: 43200, paths }))).forEach((s) => { if (s.signedURL) link[s.path] = a.url + '/storage/v1' + s.signedURL; });
    }
    rows = list.map((r) => ({ id: r.id, name: r.name, step: r.step, kind: r.kind, path: r.path, cover: r.cover, src: link[r.path], poster: link[r.cover] }));
    paint();
  }
  const put = (path, blob) => call('/storage/v1/object/wip/' + path, { method: 'POST', body: blob, headers: { 'Content-Type': blob.type } });

  /* ---------- siapkan file ---------- */
  const toBlob = (c, type, q) => new Promise((r) => c.toBlob(r, type, q));
  // Gambar besar dikecilkan ke 2000 px supaya hemat tempat. GIF dibiarkan supaya animasinya tetap jalan.
  async function shrink(file) {
    if (file.type === 'image/gif') return file;
    let bmp;
    try { bmp = await createImageBitmap(file); } catch (e) { throw new Error(`Format ${file.name || 'gambar'} tidak didukung.`); }
    const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 600000 && /jpeg|png|webp/.test(file.type)) return file;
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await toBlob(c, 'image/webp', 0.9) || file;
  }
  // Sampul video diambil menjelang akhir, karena awal timelapse sering masih putih.
  function cover(url) {
    return new Promise((done) => {
      const v = document.createElement('video'); const end = (b) => { clearTimeout(t); v.removeAttribute('src'); v.load(); done(b); };
      const t = setTimeout(() => end(null), 12000);
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.onerror = () => end(null);
      v.onloadeddata = () => { v.currentTime = Math.max(0, (isFinite(v.duration) ? v.duration : 0) * 0.93); };
      v.onseeked = async () => {
        const k = Math.min(1, 900 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas');
        c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); end(await toBlob(c, 'image/jpeg', 0.85));
      };
      v.src = url;
    });
  }
  const isVid = (f) => f.type.startsWith('video/');
  function addFiles(files) {
    if (busy) return;
    openForm(); let bad = '';
    [...files].forEach((f) => {
      if (!/^image\//.test(f.type) && !/^video\/(mp4|webm|quicktime)$/.test(f.type)) { bad = `${f.name || 'File'} bukan gambar atau video.`; return; }
      if (isVid(f) && f.size > MAX) { bad = `${f.name || 'Video'} lebih dari 50 MB.`; return; }
      queue.push({ file: f, step: isVid(f) ? 'Video proses' : 'Sketsa', url: URL.createObjectURL(f) });
    });
    msg(bad, true); paintQueue();
  }
  function paintQueue() {
    $('.wip-queue').innerHTML = queue.map((q, i) => `<div>${isVid(q.file) ? `<video src="${q.url}" muted preload="metadata"></video>` : `<img src="${q.url}" alt="">`}
      <select data-i="${i}" aria-label="Tahap file ${i + 1}">${STEPS.map((s) => `<option${s === q.step ? ' selected' : ''}>${s}</option>`).join('')}</select>
      <button type="button" class="wip-del" data-drop="${i}">Buang</button></div>`).join('');
    $('[type=submit]').disabled = !queue.length || busy;
  }
  function openForm() { if (form.hidden) { form.hidden = false; msg(''); paintQueue(); } }
  function closeForm() { queue.forEach((q) => URL.revokeObjectURL(q.url)); queue = []; nameIn.value = ''; form.hidden = true; msg(''); paintQueue(); }

  async function save() {
    if (busy || !queue.length) return;
    const name = nameIn.value.trim() || 'WIP ' + new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long' });
    busy = true; paintQueue();
    const total = queue.length; let n = 0;
    try {
      while (queue.length) {
        const q = queue[0]; msg(`Mengunggah ${++n} dari ${total}...`);
        const a = await auth(), vid = isVid(q.file), blob = vid ? q.file : await shrink(q.file);
        if (blob.size > MAX) throw new Error('File lebih dari 50 MB.');
        const id = `${a.uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' }[blob.type];
        const path = `${id}.${ext}`; let cov = null;
        await put(path, blob);
        if (vid) { const c = await cover(q.url); if (c) { cov = id + '-sampul.jpg'; await put(cov, c); } }
        try { await call('/rest/v1/wip_files', json('POST', { name, step: q.step, kind: vid ? 'video' : 'image', path, cover: cov }, { Prefer: 'return=minimal' })); }
        catch (e) { await call('/storage/v1/object/wip', json('DELETE', { prefixes: [path, cov].filter(Boolean) })).catch(() => {}); throw e; }
        URL.revokeObjectURL(q.url); queue.shift();
      }
      busy = false; closeForm(); await load(); $('details').open = true;
      const at = [...box.querySelectorAll('h3')].find((h) => h.textContent.toLowerCase() === name.toLowerCase()); if (at) at.scrollIntoView({ block: 'center' });
    } catch (e) {
      busy = false;
      if (form.hidden) openForm(); else paintQueue();
      msg('Gagal: ' + e.message, true);
      if (n > 1) load().catch(() => {});
    }
  }

  /* ---------- tombol, tempel, seret ---------- */
  box.addEventListener('click', async (e) => {
    const play = e.target.closest('.wip-play');
    if (play) { const v = play.previousElementSibling; play.remove(); v.controls = true; v.play().catch(() => {}); return; }
    const drop = e.target.closest('[data-drop]');
    if (drop && !busy) { const [q] = queue.splice(+drop.dataset.drop, 1); URL.revokeObjectURL(q.url); paintQueue(); return; }
    const del = e.target.closest('[data-del]');
    if (del) {
      const r = rows.find((x) => String(x.id) === del.dataset.del);
      if (!r || !confirm(`Hapus ${r.name}, ${r.step}? File ini tidak bisa dikembalikan.`)) return;
      del.disabled = true;
      try {
        await call('/storage/v1/object/wip', json('DELETE', { prefixes: [r.path, r.cover].filter(Boolean) }));
        await call('/rest/v1/wip_files?id=eq.' + r.id, { method: 'DELETE' });
        rows = rows.filter((x) => x !== r); paint();
      } catch (err) { del.disabled = false; openForm(); msg('Gagal menghapus: ' + err.message, true); }
      return;
    }
    const b = e.target.closest('[data-w]'); if (!b || busy) return;
    if (b.dataset.w === 'open') openForm();
    if (b.dataset.w === 'cancel') closeForm();
    if (b.dataset.w === 'pick') input.click();
    if (b.dataset.w === 'paste') {
      try {
        const files = [];
        for (const it of await navigator.clipboard.read()) { const t = it.types.find((x) => x.startsWith('image/')); if (t) files.push(new File([await it.getType(t)], 'tempelan', { type: t })); }
        if (files.length) addFiles(files); else msg('Belum ada gambar yang disalin. Untuk video, pakai Pilih file atau seret ke sini.', true);
      } catch (err) { msg('Browser tidak mengizinkan tombol ini. Tekan Ctrl+V, atau pakai Pilih file.', true); }
    }
  });
  $('.wip-queue').addEventListener('change', (e) => { if (e.target.dataset.i) queue[+e.target.dataset.i].step = e.target.value; });
  input.addEventListener('change', () => { addFiles(input.files); input.value = ''; });
  form.addEventListener('submit', (e) => { e.preventDefault(); save(); });
  const seen = () => box.getClientRects().length > 0; // hanya saat halaman Portofolio terbuka
  document.addEventListener('paste', (e) => {
    const f = e.clipboardData && e.clipboardData.files;
    if (!seen() || !f || !f.length) return;
    e.preventDefault(); addFiles(f); form.scrollIntoView({ block: 'center' });
  });
  const hasFiles = (e) => seen() && e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  document.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  document.addEventListener('drop', (e) => { if (!hasFiles(e)) return; e.preventDefault(); addFiles(e.dataTransfer.files); form.scrollIntoView({ block: 'center' }); });

  paint();
  g.RadarWip = {
    // Dipanggil dashboard setelah login. Kalau belum login, folder tetap menampilkan karya lama.
    start(fn) { auth = fn; load().catch((e) => console.warn('WIP:', e.message)); },
    stop() { auth = null; rows = []; closeForm(); paint(); }
  };
})(typeof self !== 'undefined' ? self : this);
