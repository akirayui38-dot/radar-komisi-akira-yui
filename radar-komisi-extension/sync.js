// Penghubung ke Supabase untuk dashboard online. Dipakai ekstensi (background.js, dashboard.js) dan halaman web.
// Tanpa library: hanya fetch ke REST API Supabase. Password tidak pernah disimpan, hanya token sesi.
(function (g) {
  'use strict';

  // store: { load: async () => obj|null, save: async (obj|null) => void }
  function create(store) {
    let s = null; // { url, key, uid, email, access, refresh, exp }
    let refreshing = null;
    const ready = (async () => { s = (await store.load()) || null; })();

    const clean = (u) => String(u || '').trim().replace(/\/+$/, '');
    const hdr = (extra) => Object.assign({ apikey: s.key, 'Content-Type': 'application/json' }, extra || {});

    async function authCall(grant, body, url, key) {
      const r = await fetch(`${url}/auth/v1/token?grant_type=${grant}`, {
        method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error_description || j.msg || j.message || ('status ' + r.status));
      return j;
    }
    function keep(j, url, key) {
      s = { url, key, uid: j.user && j.user.id, email: j.user && j.user.email, access: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
      return store.save(s);
    }

    async function login(url, key, email, password) {
      url = clean(url); key = String(key || '').trim();
      if (!/^https:\/\/.+/.test(url)) throw new Error('Project URL harus diawali https://');
      const j = await authCall('password', { email: String(email || '').trim(), password }, url, key);
      await keep(j, url, key);
      return s;
    }
    async function logout() { s = null; await store.save(null); }

    // Ganti password: cek password lama dulu, lalu simpan yang baru. Password tidak disimpan di mana pun.
    async function changePassword(oldPass, newPass) {
      await ready;
      if (!s) throw new Error('belum login');
      if (String(newPass || '').length < 6) throw new Error('Password baru minimal 6 karakter.');
      try { await keep(await authCall('password', { email: s.email, password: oldPass }, s.url, s.key), s.url, s.key); }
      catch (e) { throw new Error('Password lama salah.'); }
      const r = await fetch(`${s.url}/auth/v1/user`, {
        method: 'PUT', headers: hdr({ Authorization: 'Bearer ' + s.access }), body: JSON.stringify({ password: newPass })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        const m = j.msg || j.message || j.error_description || ('status ' + r.status);
        throw new Error(/same|different/i.test(m) ? 'Password baru sama dengan yang lama.' : /weak|short|characters/i.test(m) ? 'Password baru terlalu lemah atau pendek.' : m);
      }
      return true;
    }

    async function token() {
      await ready;
      if (!s) throw new Error('belum login');
      if (Date.now() < s.exp - 60000) return s.access;
      if (!refreshing) {
        refreshing = authCall('refresh_token', { refresh_token: s.refresh }, s.url, s.key)
          .then((j) => keep(j, s.url, s.key))
          .catch(async (e) => { if (/invalid|not found|revoked|expired/i.test(e.message)) await logout(); throw e; })
          .finally(() => { refreshing = null; });
      }
      await refreshing;
      return s.access;
    }

    // req('radar_leads?select=*', { method, body, prefer })
    async function req(path, opt) {
      opt = opt || {};
      const t = await token();
      const r = await fetch(`${s.url}/rest/v1/${path}`, {
        method: opt.method || 'GET',
        headers: hdr(Object.assign({ Authorization: 'Bearer ' + t }, opt.prefer ? { Prefer: opt.prefer } : {})),
        body: opt.body === undefined ? undefined : JSON.stringify(opt.body),
        cache: 'no-store'
      });
      const txt = await r.text();
      if (!r.ok) {
        let m = txt; try { const j = JSON.parse(txt); m = j.message || j.hint || txt; } catch (e) { /* teks biasa */ }
        if (/relation .* does not exist|Could not find the table/i.test(m)) m = 'Tabel belum dibuat. Jalankan supabase-setup.sql di SQL Editor Supabase.';
        throw new Error(m || ('status ' + r.status));
      }
      return txt ? JSON.parse(txt) : null;
    }

    return {
      ready, login, logout, changePassword, req, token,
      info: () => (s ? { url: s.url, key: s.key, uid: s.uid, email: s.email } : null),
      on: () => !!s
    };
  }

  // Lead versi ringkas untuk disimpan online.
  function packLead(l) {
    const o = Object.assign({}, l);
    ['seenAt', 'repliedAt', 'ignoredAt', 'remindedAt', 'syncedAt', 'dirty', 'sampleChoice'].forEach((k) => delete o[k]);
    return o;
  }
  const iso = (ms) => (ms ? new Date(ms).toISOString() : null);
  const ms = (s) => (s ? Date.parse(s) : undefined);

  // Project Supabase milik Akira Yui. URL dan publishable key memang boleh publik: tabel hanya bisa dibuka setelah login.
  const PROJECT = { url: 'https://pzaxbjbazcdcpkglfqkn.supabase.co', key: 'sb_publishable_-AwGX-BDtBOwg89G5fdFBQ_pxLeoOCj' };

  // Review klien: bintang dan teks siap tempel untuk kartu review di Carrd.
  const stars = (n) => '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n));
  // Tanda format Carrd ([ ] { } * dan sejenisnya) di tulisan klien diganti, supaya tidak berubah jadi link atau format.
  const calm = (s) => String(s == null ? '' : s).replace(/[[{]/g, '(').replace(/[\]}]/g, ')').replace(/[*`~=^|<>\\]+/g, ' ').replace(/_{2,}/g, '_').replace(/\s+/g, ' ').trim();
  const carrdReview = (r) => '**[' + (r.rating === 5 ? '★★★★★' : stars(r.rating) + ' ' + r.rating) + ']{#FFB400}**\n[“' + calm(r.comment) + '”]{#4B5B70}\n**[' + calm(r.name) + ']{#1E3A5F}**' + ' [· ' + calm(r.country || r.order_type) + ']{#8A99AD} **[✔ ' + (r.order_ref && r.order_ref !== 'Other' ? calm(r.order_ref) : 'Client') + ' order]{#1DBF73}**';

  // Status pemasangan satu review yang sudah disetujui, dari CarrdBg.status().
  const carrdLabel = (c, id) => (!c ? 'Menunggu laptop memasangnya di Carrd.' : c.done.includes(id) ? '✔ Sudah tampil di Carrd' : c.busy ? 'Sedang dipasang di Carrd...' : c.note ? 'Belum masuk Carrd: ' + c.note : 'Menunggu dipasang di Carrd.');

  g.RadarSync = { create, packLead, iso, ms, stars, carrdReview, carrdLabel, PROJECT };
})(typeof self !== 'undefined' ? self : this);
