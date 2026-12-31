// Dijalankan di dalam editor Carrd milik pengguna oleh carrd-bg.js. Menambah review yang sudah disetujui di atas daftar review, lalu publish.
// Kalau ada yang tidak sesuai dugaan, berhenti sebelum publish: perubahan yang belum di-publish hilang saat tab ditutup.
self.carrdWrite = async function (reviews, opt) {
  const st = window.__ayCarrd = { done: false, ok: false, added: [], had: [], error: '' };
  const W = (ms) => new Promise((r) => setTimeout(r, ms));
  const seen = (e) => !!e && e.getClientRects().length > 0;
  const until = async (fn, ms) => { for (let t = 0; t < ms; t += 300) { const v = fn(); if (v) return v; await W(300); } return null; };
  const comps = () => [...document.querySelectorAll('.component-wrapper[data-id]')];
  // Hanya bagian yang tidak memuat bagian lain; wadah selalu ikut berubah saat isinya bertambah.
  const snap = () => Object.fromEntries(comps().filter((e) => !e.querySelector('.component-wrapper[data-id]')).map((e) => [e.dataset.id, e.textContent.replace(/\s+/g, ' ').trim()]));
  const plain = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
  const cards = () => comps().filter((e) => /^text/.test(e.dataset.id) && /✔ .{2,40} order$/.test(e.textContent.replace(/\s+/g, ' ').trim()));
  const closeAll = async () => { [...document.querySelectorAll('button,.button')].filter((b) => b.textContent.trim() === 'Done' && seen(b)).forEach((b) => b.click()); await W(800); };
  const pick = async (id) => {
    await closeAll();
    const o = document.querySelector('.item.depth-0');
    if (!seen(o)) { document.querySelector('.do-components-panel').click(); await W(900); }
    const x = [...document.querySelectorAll('.item .id')].find((e) => e.textContent.trim() === id && seen(e));
    if (!x) throw new Error('kartu review tidak bisa dibuka di editor');
    x.parentElement.click(); await W(1000);
  };
  try {
    // Tunggu sampai semua bagian halaman termuat dan jumlahnya tidak bertambah lagi
    let last = -1, same = 0;
    for (let i = 0; i < 40 && same < 4; i++) { const n = comps().length; same = n > 20 && n === last ? same + 1 : 0; last = n; await W(500); }
    if (same < 4) throw new Error('editor Carrd tidak termuat');
    if (cards().length < 3) throw new Error('daftar review tidak ditemukan di Carrd');
    const start = snap();
    for (const r of reviews) {
      const key = plain(r.comment).slice(0, 60);
      if (cards().some((c) => { const t = plain(c.textContent); return t.includes(plain(r.name)) && t.includes(key); })) { st.had.push(r.id); continue; }
      // Kartu teratas digandakan, lalu salah satu dari pasangan itu yang posisinya paling atas diisi review baru.
      const top = cards()[0].dataset.id, old = snap();
      await pick(top);
      const clone = document.querySelector('.panel [data-action=clone]'); if (!clone) throw new Error('tombol gandakan tidak ditemukan');
      clone.click(); await W(1500);
      const fresh = Object.keys(snap()).filter((id) => !(id in old));
      if (fresh.length !== 1 || snap()[fresh[0]] !== old[top]) throw new Error('kartu review gagal digandakan');
      const pair = cards().slice(0, 2).map((c) => c.dataset.id), to = pair[0], rest = pair[1];
      if (![top, fresh[0]].includes(to) || ![top, fresh[0]].includes(rest)) throw new Error('salinan kartu muncul di tempat lain');
      await pick(to);
      const tab = document.querySelector('li[data-name=text]'); if (seen(tab)) { tab.click(); await W(400); }
      const f = document.querySelector('[name=text_content]'); if (!f) throw new Error('kolom teks tidak ditemukan');
      const proto = f.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(f, r.text);
      f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true }));
      await W(700); await closeAll();
      const now = snap(), bad = Object.keys(old).filter((id) => id !== to && now[id] !== old[id]);
      const t = plain(now[to] || '');
      if (bad.length || Object.keys(now).length !== Object.keys(old).length + 1 || !t.includes(key) || !t.includes(plain(r.name)) || now[rest] !== old[top] || cards()[0].dataset.id !== to) throw new Error('hasil pengisian tidak sesuai, jadi tidak di-publish');
      st.added.push(r.id);
    }
    if (st.added.length) {
      if (Object.keys(snap()).length !== Object.keys(start).length + st.added.length) throw new Error('jumlah bagian halaman berubah, jadi tidak di-publish');
      if (opt && opt.dry) { st.ok = true; st.done = true; return; }
      document.querySelector('[data-action=publish]').click();
      const b = await until(() => [...document.querySelectorAll('input,button,.button')].find((e) => seen(e) && /Publish Changes/.test(e.value || e.textContent)), 8000);
      if (!b) throw new Error('tombol Publish tidak ditemukan');
      b.click();
      const okay = await until(() => [...document.querySelectorAll('.modal.visible')].some((e) => /successfully published to akirayui\.carrd\.co/i.test(e.innerText)), 45000);
      if (!okay) throw new Error('Carrd tidak mengonfirmasi publish');
    }
    st.ok = true;
  } catch (e) { st.error = String((e && e.message) || e); }
  st.done = true;
};
