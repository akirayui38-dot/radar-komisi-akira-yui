// Notifikasi push ke HP (Web Push, RFC 8291 dan RFC 8292) tanpa server.
// Kunci pengirim (VAPID) dibuat sekali di laptop dan hanya disimpan di chrome.storage, tidak ikut ke GitHub.
(function (root) {
  'use strict';
  const te = new TextEncoder();
  const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); };
  const cat = (...a) => { const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let o = 0; a.forEach((x) => { out.set(x, o); o += x.length; }); return out; };
  async function hmac(key, data) {
    const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
  }

  // Kunci VAPID: { pub: base64url 65 byte, jwk: kunci privat }
  async function makeKeys() {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    return { pub: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)), jwk: await crypto.subtle.exportKey('jwk', kp.privateKey) };
  }

  async function vapidHeader(endpoint, keys, subject) {
    const aud = new URL(endpoint).origin;
    const head = b64u(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
    const body = b64u(te.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 3600, sub: subject })));
    const k = await crypto.subtle.importKey('jwk', keys.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, te.encode(head + '.' + body));
    return `vapid t=${head}.${body}.${b64u(sig)}, k=${keys.pub}`;
  }

  // Enkripsi aes128gcm sesuai RFC 8291. test berisi salt dan kunci tetap, hanya untuk uji vektor RFC.
  async function encrypt(sub, payload, test) {
    const uaPub = unb64u(sub.keys.p256dh);
    const auth = unb64u(sub.keys.auth);
    const salt = test ? unb64u(test.salt) : crypto.getRandomValues(new Uint8Array(16));
    let asPriv, asPub;
    if (test) {
      const p = unb64u(test.asPub);
      asPub = p;
      asPriv = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: test.asPriv, x: b64u(p.slice(1, 33)), y: b64u(p.slice(33, 65)), ext: true }, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
    } else {
      const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
      asPriv = kp.privateKey;
      asPub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
    }
    const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asPriv, 256));
    const prkKey = await hmac(auth, ecdh);
    const ikm = await hmac(prkKey, cat(te.encode('WebPush: info\0'), uaPub, asPub, new Uint8Array([1])));
    const prk = await hmac(salt, ikm);
    const cek = (await hmac(prk, te.encode('Content-Encoding: aes128gcm\0\x01'))).slice(0, 16);
    const nonce = (await hmac(prk, te.encode('Content-Encoding: nonce\0\x01'))).slice(0, 12);
    const plain = cat(typeof payload === 'string' ? te.encode(payload) : payload, new Uint8Array([2]));
    const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, plain));
    const header = cat(salt, new Uint8Array([0, 0, 16, 0, 65]), asPub);
    return cat(header, ct);
  }

  // Kirim satu notifikasi. Hasil: status HTTP (201 = terkirim, 404 atau 410 = langganan sudah tidak berlaku).
  async function send(sub, data, keys, subject) {
    const body = await encrypt(sub, JSON.stringify(data));
    const r = await fetch(sub.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await vapidHeader(sub.endpoint, keys, subject),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '7200',
        Urgency: 'high'
      },
      body
    });
    return r.status;
  }

  root.RadarPush = { makeKeys, vapidHeader, encrypt, send, b64u, unb64u };
})(typeof self !== 'undefined' ? self : this);
