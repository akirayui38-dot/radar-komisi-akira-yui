// Jalan di fiverr.com. Hanya membaca data yang sudah ada di halaman, lalu mengirimnya ke radar.
// Tidak mengklik apa pun dan tidak pernah menyentuh halaman verifikasi Fiverr.
(function () {
  'use strict';
  if (window.__fvRead) return;
  window.__fvRead = true;

  function props() {
    const el = document.getElementById('perseus-initial-props');
    if (!el) return null;
    try { return JSON.parse(el.textContent); } catch (e) { return null; }
  }
  function blocked() {
    return /human touch/i.test(document.title) || !!document.querySelector('#px-captcha, [id^="px-captcha"], iframe[src*="captcha"]');
  }
  function domGig() {
    const h1 = document.querySelector('h1');
    const tags = [...document.querySelectorAll('.gig-tags-container a, [class*="tags"] a[href*="/search/gigs"]')].map((a) => a.textContent.trim()).filter(Boolean);
    const d = document.querySelector('.description-content, [class*="description-content"]');
    return { title: h1 ? h1.textContent.trim() : '', tags: [...new Set(tags)].slice(0, 5), desc: d ? d.innerText : '' };
  }

  function report(tries) {
    const path = location.pathname.split('/').filter(Boolean);
    let msg;
    if (blocked()) msg = { kind: 'blocked' };
    else if (path[0] === 'search' && path[1] === 'gigs') {
      const p = props();
      if (!p) { if (tries < 6) return setTimeout(() => report(tries + 1), 1500); msg = { kind: 'empty' }; }
      else msg = { kind: 'search', snap: FiverrCore.parseSearch(p, location.href) };
    } else if (path.length === 2 && !/^(search|categories|pro|business|resources|support|users|inbox|seller_dashboard|levels)$/.test(path[0])) {
      const p = props();
      if (!p && tries < 6) return setTimeout(() => report(tries + 1), 1500);
      msg = { kind: 'gig', seller: path[0].toLowerCase(), slug: path[1], gig: FiverrCore.parseGig(p, domGig()) };
    } else return;
    msg.type = 'fiverrPage';
    msg.url = location.href;
    try { chrome.runtime.sendMessage(msg); } catch (e) { /* ekstensi dimuat ulang */ }
  }
  report(0);
})();
