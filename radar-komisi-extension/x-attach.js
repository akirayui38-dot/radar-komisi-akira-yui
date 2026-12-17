// Jalan di x.com. Kalau dashboard baru saja membuka jendela balasan, lampirkan contoh karya
// yang sesuai ke draf balasan. Tombol Post tetap ditekan sendiri.
(function () {
  'use strict';
  const MAX_AGE = 3 * 60 * 1000;

  function toast(msg) {
    const t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483647;background:#1d9be0;color:#fff;font:600 14px system-ui;padding:10px 18px;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.25)';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 4500);
  }

  function findInput() {
    const dlg = document.querySelector('[role=dialog] input[type=file]');
    if (dlg) return dlg;
    // halaman intent kadang tampil tanpa dialog
    const all = [...document.querySelectorAll('input[type=file]')];
    return all.length ? all[all.length - 1] : null;
  }

  async function attach(job) {
    let input = null;
    for (let i = 0; i < 40 && !input; i++) { input = findInput(); if (!input) await new Promise((r) => setTimeout(r, 250)); }
    if (!input) { toast('Radar: kolom gambar X tidak ketemu, lampirkan contoh karya manual ya'); return; }
    const dt = new DataTransfer();
    for (const name of job.files) {
      const res = await fetch(chrome.runtime.getURL('img/samples/' + name));
      const blob = await res.blob();
      dt.items.add(new File([blob], name, { type: 'image/jpeg' }));
    }
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    toast(`Radar: ${job.files.length} contoh ${job.label} terpasang. Cek dulu, lalu tekan Post.`);
  }

  async function check() {
    if (!/\/(intent|compose)\/(post|tweet)/.test(location.pathname)) return;
    const o = await chrome.storage.local.get('pendingAttach');
    const job = o.pendingAttach;
    if (!job || Date.now() - job.at > MAX_AGE) return;
    const params = new URLSearchParams(location.search);
    const reply = params.get('in_reply_to');
    if (reply && job.tweetId && reply !== job.tweetId) return;
    await chrome.storage.local.remove('pendingAttach'); // dipakai sekali saja
    attach(job).catch(() => toast('Radar: gagal melampirkan contoh karya'));
  }

  check();
  // X adalah aplikasi satu halaman: pantau perpindahan alamat juga.
  let last = location.href;
  setInterval(() => { if (location.href !== last) { last = location.href; check(); } }, 500);
})();
