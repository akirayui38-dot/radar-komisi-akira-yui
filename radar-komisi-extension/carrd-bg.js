// Memasang review yang sudah disetujui ke Carrd lewat editor Carrd di Chrome pengguna (Carrd Pro Lite tidak bisa mengambil data dari luar).
// Pengisiannya ada di carrd-write.js. Review yang ternyata sudah ada di Carrd dilewati.
const CarrdBg = (() => {
  const EDITOR = 'https://carrd.com/dashboard/2697179783307998/build';
  const RETRY = 30 * 60000, MAX_FAIL = 5;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const load = async () => Object.assign({ done: [], note: '', failAt: 0, fails: 0 }, (await chrome.storage.local.get('carrdJob')).carrdJob);
  const save = (v) => chrome.storage.local.set({ carrdJob: v });
  const tell = (title, message) => chrome.notifications.create('rkx-carrd-' + Date.now(), { type: 'basic', iconUrl: 'icons/icon128.png', title, message });
  let busy = false, writing = false;

  async function status() { const v = await load(); return { done: v.done.slice(-200), note: v.note, busy: writing }; }

  async function write(list) {
    // Jendela sisa kalau Chrome mematikan ekstensi di tengah jalan
    const left = (await chrome.storage.local.get('carrdWin')).carrdWin;
    if (left) { try { await chrome.windows.remove(left); } catch (e) { /* sudah ditutup */ } await chrome.storage.local.remove('carrdWin'); }
    const open = await chrome.tabs.query({ url: 'https://carrd.com/dashboard/*' });
    if (open.some((t) => /\/build/.test(t.url || ''))) throw new Error('editor Carrd sedang terbuka di Chrome. Tutup dulu tabnya.');
    // Jendela biasa, bukan minimized: editor Carrd butuh halaman yang benar-benar tampil.
    const w = await chrome.windows.create({ url: EDITOR, type: 'popup', focused: false, width: 1000, height: 760 });
    const tabId = w.tabs[0].id;
    await chrome.storage.local.set({ carrdWin: w.id });
    try {
      let t = null;
      for (let i = 0; i < 40; i++) { await wait(1000); t = await chrome.tabs.get(tabId); if (t.status === 'complete') break; }
      await wait(1500); t = await chrome.tabs.get(tabId);
      if (!String(t.url || '').startsWith(EDITOR)) throw new Error('Chrome belum masuk ke Carrd. Buka carrd.com lalu login.');
      const run = (o) => chrome.scripting.executeScript(Object.assign({ target: { tabId }, world: 'MAIN' }, o));
      await run({ files: ['carrd-write.js'] });
      await run({ func: (rows) => { self.carrdWrite(rows); }, args: [list] });
      const end = Date.now() + 90000 + list.length * 20000;
      while (Date.now() < end) {
        await wait(2000);
        const [r] = await run({ func: () => self.__ayCarrd });
        const s = r && r.result;
        if (s && s.done) { if (!s.ok) throw new Error(s.error || 'gagal mengisi editor'); return s; }
      }
      throw new Error('editor Carrd terlalu lama merespons');
    } finally { try { await chrome.windows.remove(w.id); } catch (e) { /* sudah ditutup */ } await chrome.storage.local.remove('carrdWin'); }
  }

  // now: dipicu tombol, jadi tidak menunggu jeda percobaan ulang.
  async function tick(now) {
    if (busy) return;
    busy = true;
    try {
      await cloud.ready;
      if (!cloud.on()) return;
      const v = await load();
      const rows = await cloud.req('client_reviews?select=*&status=eq.approved&order=created_at.asc&limit=200');
      const todo = rows.filter((r) => !v.done.includes(r.id)).slice(0, 10);
      if (!todo.length) { if (v.note) await save(Object.assign(v, { note: '', failAt: 0, fails: 0 })); return; }
      if (!now && v.failAt && Date.now() - v.failAt < (v.fails >= MAX_FAIL ? 12 * RETRY : RETRY)) return;
      writing = true;
      try {
        const s = await write(todo.map((r) => ({ id: r.id, name: r.name, comment: r.comment, text: RadarSync.carrdReview(r) })));
        await save({ done: v.done.concat(s.added, s.had).slice(-400), note: '', failAt: 0, fails: 0 });
        if (s.added.length) tell('⭐ Review sudah tampil di Carrd', todo.filter((r) => s.added.includes(r.id)).map((r) => r.name).join(', '));
      } catch (e) {
        const note = String((e && e.message) || e), same = v.note === note;
        await save(Object.assign(v, { note, failAt: Date.now(), fails: now ? 1 : v.fails + 1 }));
        if (!same) tell('Review belum masuk Carrd', note);
      }
    } catch (e) { /* online terputus: dicoba lagi menit berikutnya */ } finally { busy = false; writing = false; }
  }
  return { tick, status };
})();
